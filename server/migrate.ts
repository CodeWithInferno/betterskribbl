/** Applies new files in migrations/ once each, then adds any missing starter words. */
import { readdirSync, readFileSync } from 'node:fs'
import { createPool } from './db.ts'
import { STARTER_WORDS } from './words/index.ts'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is not set')
const pool = createPool(url)
const client = await pool.connect()
const folder = new URL('../migrations/', import.meta.url)

try {
  await client.query('begin')
  await client.query('select pg_advisory_xact_lock(727274)')
  await client.query('create table if not exists migrations (name text primary key, applied_at timestamptz not null default now())')
  await client.query('alter table migrations enable row level security')
  const applied = new Set((await client.query('select name from migrations')).rows.map((r) => r.name))
  for (const name of readdirSync(folder).filter((f) => f.endsWith('.sql')).sort()) {
    if (applied.has(name)) continue
    await client.query(readFileSync(new URL(name, folder), 'utf8'))
    await client.query('insert into migrations (name) values ($1)', [name])
    console.log('applied', name)
  }
  for (const [language, words] of Object.entries(STARTER_WORDS)) {
    const added = await client.query(
      'insert into words (language, word) select $1, unnest($2::text[]) on conflict do nothing',
      [language, words],
    )
    console.log(language, words.length, 'words,', added.rowCount, 'new')
  }
  await client.query('commit')
} catch (error) {
  await client.query('rollback')
  throw error
} finally {
  client.release()
  await pool.end()
}
