/** All rooms this server is running, and their link to the database. */
import { randomInt } from 'node:crypto'
import type { Avatar, Language } from '../shared/protocol.ts'
import { Database } from './db.ts'
import { hashSecret, newRoomState, Room, type RoomEffects, type RoomState } from './room.ts'
import { STARTER_WORDS } from './words/index.ts'

// No 0/O, 1/I/L or vowels: easy to read out loud, and no accidental words.
const CODE_LETTERS = '23456789BCDFGHJKMNPQRSTVWXZ'
const CODE_LENGTH = 6
const TICK_MS = 250
const SAVE_MS = 3000
const LEASE_MS = 3000
const WORDS_MS = 10 * 60 * 1000
const MAX_ROOMS = 5000
const SAVE_BATCH = 50

export const isCode = (code: unknown): code is string =>
  typeof code === 'string' && code.length === CODE_LENGTH && [...code].every((c) => CODE_LETTERS.includes(c))

export class Registry {
  isClosing = false
  /** On Vercel this process sleeps when nobody is connected, and the next player may reach another
   * one. So there a room with nobody in it is put back in the database at once, for anyone to take. */
  private readonly putsBack: boolean
  private readonly puttingBack = new Map<string, Promise<void>>()
  private readonly db: Database | null
  private readonly rooms = new Map<string, Room>()
  private readonly loading = new Map<string, Promise<Room | 'busy' | 'gone'>>()
  private readonly unsaved = new Set<string>()
  private readonly deleted = new Set<string>()
  private readonly timers: NodeJS.Timeout[]
  private words: Record<string, string[]> = STARTER_WORDS
  private saving: Promise<void> = Promise.resolve()

  constructor(db: Database | null, putsBack = false) {
    this.db = db
    this.putsBack = putsBack && db !== null
    this.timers = [
      setInterval(() => this.tick(), TICK_MS),
      setInterval(() => void this.save(), SAVE_MS),
      setInterval(() => void this.attempt('renew leases', () => this.renewLeases()), LEASE_MS),
      setInterval(() => void this.refresh(), WORDS_MS),
    ]
    void this.refresh()
  }

  get counts(): { rooms: number; players: number } {
    let players = 0
    for (const room of this.rooms.values()) players += room.onlineCount
    return { rooms: this.rooms.size, players }
  }

  /** The room with exactly this code, from memory or from the database. Never a different one. */
  async find(code: string, force = false): Promise<Room | 'busy' | 'gone'> {
    await this.puttingBack.get(code)
    const here = this.rooms.get(code)
    if (here) return here
    if (this.isClosing) return 'busy'
    if (!this.db || this.deleted.has(code)) return 'gone'
    let loading = this.loading.get(code)
    if (!loading) {
      loading = this.load(code, this.db, force && this.putsBack).finally(() => this.loading.delete(code))
      this.loading.set(code, loading)
    }
    return loading
  }

  async createPrivate(name: string, avatar: Avatar, language: Language, ip: string): Promise<{ code: string; seat: string } | null> {
    const room = this.create(false, language)
    if (!room) return null
    const seat = room.reserveCreator(name, avatar, ip, Date.now())
    await this.putBack(room)
    return { code: room.state.code, seat }
  }

  /** Call when someone left: an empty room must not wait here for a player who arrives elsewhere. */
  async putBack(room: Room): Promise<void> {
    const { code } = room.state
    if (!this.putsBack || !this.db || this.isClosing || room.onlineCount > 0 || this.rooms.get(code) !== room) return
    this.rooms.delete(code)
    this.unsaved.delete(code)
    const work = this.saving.then(async () => {
      const isSaved = await this.attempt('put room back', () => this.db!.saveRooms([room.snapshot(Date.now(), true)], true))
      if (!isSaved) this.rooms.set(code, room)
      this.puttingBack.delete(code)
    })
    this.puttingBack.set(code, work)
    return work
  }

  /** Never `not`: whoever just left a room does not want it back.
   * The fullest public room with space, so people meet instead of each waiting alone. */
  async matchPublic(language: Language, ip: string, not: unknown): Promise<string | null> {
    let best: Room | null = null
    for (const room of this.rooms.values()) {
      if (!room.state.isPublic || room.state.settings.language !== language) continue
      if (room.state.code === not || !room.hasFreeSeat() || room.isBanned(null, hashSecret(ip), Date.now())) continue
      if (!best || room.onlineCount > best.onlineCount) best = room
    }
    if (best) return best.state.code
    if (this.putsBack) {
      const now = Date.now()
      const isBanned = (bans: RoomState['bans']): boolean => bans.some((b) => b.ipHash === hashSecret(ip) && (b.until === null || b.until > now))
      let elsewhere: string | undefined
      await this.attempt('find public room', async () => {
        const open = await this.db!.openPublicRooms(language)
        elsewhere = open.find((x) => x.code !== not && !isBanned(x.bans))?.code
      })
      if (elsewhere) return elsewhere
    }
    const room = this.create(true, language)
    if (room) await this.putBack(room)
    return room?.state.code ?? null
  }

  /** Hands every room over, drawing included, so the next server continues where this one stopped. */
  async close(): Promise<void> {
    this.isClosing = true
    for (const timer of this.timers) clearInterval(timer)
    await this.saving
    for (const code of this.rooms.keys()) this.unsaved.add(code)
    await this.save(true)
    if (this.unsaved.size > 0) await this.save(true)
  }

  private create(isPublic: boolean, language: Language): Room | null {
    if (this.isClosing || this.rooms.size >= MAX_ROOMS) return null
    let code: string
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
    while (this.rooms.has(code))
    const now = Date.now()
    const room = new Room(newRoomState(code, isPublic, { language }, now), this.effectsFor(code), now)
    this.rooms.set(code, room)
    this.unsaved.add(code)
    return room
  }

  /** Never during a save: a room that is just being saved for the first time would look lost. */
  private renewLeases(): Promise<void> {
    const work = this.saving.then(async () => {
      const mine = [...this.rooms.keys()].filter((code) => !this.unsaved.has(code))
      if (!this.db || this.rooms.size === 0) return
      const kept = await this.db.renewLeases([...this.rooms.keys()])
      for (const code of mine) if (!kept.has(code)) this.letGo(code)
    })
    this.saving = work.catch(() => {})
    return work
  }

  private letGo(code: string): void {
    console.error('room', code, 'is owned by another server, letting it go')
    const room = this.rooms.get(code)
    this.rooms.delete(code)
    this.unsaved.delete(code)
    room?.letGo()
  }

  private async load(code: string, db: Database, force: boolean): Promise<Room | 'busy' | 'gone'> {
    try {
      const state = await db.claimRoom(code, force)
      if (typeof state === 'string') return state
      if (this.isClosing) return 'busy'
      const room = new Room(state, this.effectsFor(code), Date.now())
      this.rooms.set(code, room)
      return room
    } catch (error) {
      // Not knowing is not the same as gone: the browser keeps asking.
      console.error('load room failed:', messageOf(error))
      return 'busy'
    }
  }

  private effectsFor(code: string): RoomEffects {
    return {
      words: (language) => this.words[language] ?? STARTER_WORDS[language],
      matchFinished: (match) => void this.attempt('save match', () => this.db?.saveMatch(match)),
      reported: (report) => void this.attempt('save report', () => this.db?.saveReport(report)),
      // While closing, every room is handed over once; after that it is no longer ours to save.
      changed: () => {
        if (!this.isClosing) this.unsaved.add(code)
      },
    }
  }

  private tick(): void {
    const now = Date.now()
    for (const [code, room] of this.rooms) {
      try {
        room.tick(now)
        if (!room.isAbandoned(now)) continue
      } catch (error) {
        // One broken room must not stop the others.
        console.error('tick failed in', code, error)
        continue
      }
      this.rooms.delete(code)
      this.unsaved.delete(code)
      this.deleted.add(code)
    }
  }

  private save(release = false): Promise<void> {
    this.saving = this.saving.then(() => this.saveNow(release))
    return this.saving
  }

  private async saveNow(release: boolean): Promise<void> {
    const db = this.db
    if (!db) {
      this.unsaved.clear()
      this.deleted.clear()
      return
    }
    const codes = [...this.unsaved]
    for (let i = 0; i < codes.length; i += SAVE_BATCH) {
      const batch = codes.slice(i, i + SAVE_BATCH)
      const now = Date.now()
      for (const code of batch) this.unsaved.delete(code)
      const states = batch.flatMap((code) => this.rooms.get(code)?.snapshot(now, release) ?? [])
      const done = await this.attempt('save rooms', async () => {
        if (states.length === 0) return
        for (const code of await db.saveRooms(states, release)) this.letGo(code)
      })
      if (!done) for (const code of batch) this.unsaved.add(code)
    }
    if (this.deleted.size > 0) {
      const gone = [...this.deleted]
      if (await this.attempt('delete rooms', () => db.deleteRooms(gone))) for (const c of gone) this.deleted.delete(c)
    }
  }

  private async refresh(): Promise<void> {
    if (!this.db) return
    await this.attempt('clean up', () => this.db?.deleteAbandonedRooms())
    await this.attempt('load words', async () => {
      const words: Record<string, string[]> = {}
      for (const row of await this.db!.loadWords()) (words[row.language] ??= []).push(row.word)
      // Too few to play with means a mistake in the table, not a wish.
      this.words = Object.fromEntries(Object.entries(words).filter(([, list]) => list.length >= 20))
    })
  }

  /** The game goes on when the database does not. */
  private async attempt(what: string, work: () => Promise<unknown> | undefined): Promise<boolean> {
    try {
      await work()
      return true
    } catch (error) {
      console.error(what, 'failed:', messageOf(error))
      return false
    }
  }
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error))
