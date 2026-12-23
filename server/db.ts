import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import pg from 'pg'
import type { Action, Language, ReportReason } from '../shared/protocol.ts'
import type { RoomState } from './room.ts'

/** This running server. A room row names the server that owns it. Give it a fixed uuid where only one
 * runs at a time: after a crash it then takes its own rooms back at once, without waiting for the lease. */
export const SERVER_ID = process.env.SERVER_ID ?? randomUUID()
const LEASE = `interval '10 seconds'`

export type MatchResult = {
  roomCode: string
  isPublic: boolean
  language: Language
  mode: string
  rounds: number
  drawSeconds: number
  startedAt: number
  players: { name: string; score: number }[]
}

export type Report = {
  roomCode: string
  reported: string
  reporter: string
  reason: ReportReason
  chat: { name: string; text: string }[]
  drawing: Action[] | null
}

export function createPool(url: string): pg.Pool {
  const host = new URL(url).hostname
  const isSupabase = host.endsWith('.supabase.com') || host.endsWith('.supabase.co')
  const pool = new pg.Pool({
    connectionString: url,
    max: 5,
    connectionTimeoutMillis: 8000,
    query_timeout: 10_000,
    ...(isSupabase && {
      ssl: { ca: readFileSync(new URL('../certs/supabase-ca.crt', import.meta.url), 'utf8') },
    }),
  })
  // Without a listener an idle connection dropped by the database would crash the server.
  pool.on('error', (error) => console.error('db connection dropped:', error.message))
  return pool
}

export class Database {
  private readonly pool: pg.Pool
  constructor(url: string) {
    this.pool = createPool(url)
  }

  /** Takes a saved room over. `busy` = another server still owns it, ask again shortly.
   * With `force` it is taken anyway; the other server notices at its next save or lease renewal. */
  async claimRoom(code: string, force = false): Promise<RoomState | 'busy' | 'gone'> {
    const claimed = await this.pool.query(
      `update rooms set owner = $2, lease_until = now() + ${LEASE}
       where code = $1 and (owner is null or owner = $2 or lease_until < now() or $3)
       returning state`,
      [code, SERVER_ID, force],
    )
    if (claimed.rows[0]) return claimed.rows[0].state as RoomState
    const exists = await this.pool.query('select 1 from rooms where code = $1', [code])
    return exists.rowCount ? 'busy' : 'gone'
  }

  /** Saves rooms. Returns the codes that were NOT saved because another server owns them now. */
  async saveRooms(states: RoomState[], release: boolean): Promise<string[]> {
    const rows = states.map((s) => ({
      code: s.code, is_public: s.isPublic, phase: s.phase, players: s.seats.length, state: s,
    }))
    const saved = await this.pool.query(
      `insert into rooms (code, is_public, phase, players, state, owner, lease_until)
       select code, is_public, phase, players, state, case when $3 then null else $2::uuid end, now() + ${LEASE}
       from jsonb_to_recordset($1::jsonb)
         as x(code text, is_public boolean, phase text, players integer, state jsonb)
       on conflict (code) do update set
         phase = excluded.phase, players = excluded.players, state = excluded.state,
         owner = excluded.owner, lease_until = excluded.lease_until, updated_at = now()
       where rooms.owner = $2::uuid
       returning code`,
      [JSON.stringify(rows), SERVER_ID, release],
    )
    const ok = new Set(saved.rows.map((r) => r.code as string))
    return states.filter((s) => !ok.has(s.code)).map((s) => s.code)
  }

  /** Returns which of these rooms this server still owns. */
  async renewLeases(codes: string[]): Promise<Set<string>> {
    const kept = await this.pool.query(`update rooms set lease_until = now() + ${LEASE} where owner = $1 and code = any($2) returning code`, [SERVER_ID, codes])
    return new Set(kept.rows.map((r) => r.code as string))
  }

  /** Public rooms with people and space on any server, the fullest first. */
  async openPublicRooms(language: Language): Promise<{ code: string; bans: RoomState['bans'] }[]> {
    const found = await this.pool.query(
      `select code, state->'bans' as bans from rooms
       where is_public and owner is not null and lease_until > now() and state->'settings'->>'language' = $1
         and players between 1 and (state->'settings'->>'maxPlayers')::int - 1
       order by players desc limit 10`,
      [language],
    )
    return found.rows
  }

  async deleteRooms(codes: string[]): Promise<void> {
    await this.pool.query('delete from rooms where code = any($1) and owner = $2', [codes, SERVER_ID])
  }

  /** Rooms nobody came back to after a restart. */
  async deleteAbandonedRooms(): Promise<void> {
    await this.pool.query(
      `delete from rooms where lease_until < now() - interval '1 minute' and updated_at < now() - interval '1 hour'`,
    )
  }

  async saveMatch(match: MatchResult): Promise<void> {
    await this.pool.query(
      `with m as (
         insert into matches (room_code, is_public, language, mode, rounds, draw_seconds, started_at)
         values ($1, $2, $3, $4, $5, $6, $7) returning id)
       insert into match_players (match_id, place, name, score)
       select m.id, p.place, p.name, p.score
       from m, unnest($8::text[], $9::int[]) with ordinality as p(name, score, place)`,
      [
        match.roomCode, match.isPublic, match.language, match.mode, match.rounds, match.drawSeconds,
        new Date(match.startedAt), match.players.map((p) => p.name), match.players.map((p) => p.score),
      ],
    )
  }

  async saveReport(report: Report): Promise<void> {
    await this.pool.query(
      `insert into reports (room_code, reported_name, reporter_name, reason, chat, drawing)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        report.roomCode, report.reported, report.reporter, report.reason,
        JSON.stringify(report.chat), report.drawing && JSON.stringify(report.drawing),
      ],
    )
  }

  async loadWords(): Promise<{ language: string; word: string }[]> {
    return (await this.pool.query('select language, word from words where enabled')).rows
  }

  async close(): Promise<void> {
    await this.pool.end()
  }
}
