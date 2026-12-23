import type { JSX } from 'preact'
import { useState } from 'preact/hooks'
import { AVATAR_PARTS, LANGUAGES, type Avatar, type Language } from '../shared/protocol.ts'
import { AvatarFace } from './avatar.tsx'
import { Arrow, Icon, Logo } from './icons.tsx'
import { GAME_SERVER, go, newRoom } from './route.ts'
import { preferences, roomLeft, saveSeat, setPreferences } from './storage.ts'

const ANSWER_WAIT_MS = 6000
/** Top to bottom, so each pair of arrows sits beside what it changes. `part` is its place in `Avatar`. */
const ARROWS = [{ label: 'Hat', part: 3 }, { label: 'Eyes', part: 1 }, { label: 'Mouth', part: 2 }, { label: 'Colour', part: 0 }]

/**
 * The page never writes into this field while someone types: phone keyboards, Samsung's above all,
 * then lose their place and put the next letter in front. Prediction is off for the same reason.
 */
function NameInput(): JSX.Element {
  const [first] = useState(() => preferences.peek().name)
  return (
    <input
      class="name"
      type="text"
      defaultValue={first}
      maxLength={20}
      placeholder="Enter your name"
      aria-label="Your name"
      autocomplete="off"
      autocorrect="off"
      spellcheck={false}
      onInput={(e) => setPreferences({ name: e.currentTarget.value })}
    />
  )
}

export function ProfileEditor(): JSX.Element {
  const { avatar, language } = preferences.value
  const step = (part: number, by: number): void => {
    const next = [...avatar] as Avatar
    next[part] = (next[part]! + by + AVATAR_PARTS[part]!) % AVATAR_PARTS[part]!
    setPreferences({ avatar: next })
  }
  return (
    <>
      <div class="name-row">
        <NameInput />
        <select aria-label="Language of the words" value={language} onChange={(e) => setPreferences({ language: e.currentTarget.value as Language })}>
          {Object.entries(LANGUAGES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      <div class="avatar-editor">
        <div class="arrows">
          {ARROWS.map(({ label, part }) => <button key={label} type="button" aria-label={`Previous ${label}`} onClick={() => step(part, -1)}><Arrow next={false} /></button>)}
        </div>
        <AvatarFace avatar={avatar} />
        <div class="arrows">
          {ARROWS.map(({ label, part }) => <button key={label} type="button" aria-label={`Next ${label}`} onClick={() => step(part, 1)}><Arrow next /></button>)}
        </div>
        <button class="dice" type="button" aria-label="Random look" onClick={() => setPreferences({ avatar: AVATAR_PARTS.map((n) => Math.floor(Math.random() * n)) as Avatar })}>
          <Icon name="dice" />
        </button>
      </div>
    </>
  )
}

/** Asks for a public game. Also used when the one we were sent to has just filled up. */
export async function findGame(): Promise<void> {
  const { code } = await post('/api/play', { language: preferences.value.language, not: roomLeft.value })
  go(`/r/${code}`, true)
}

/** Asks twice before giving up: a request can get lost on the way, and nobody should watch a grey button for it. */
async function post(path: string, body: unknown): Promise<{ code: string; seat: string }> {
  const ask = (): Promise<Response> => fetch(GAME_SERVER + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ANSWER_WAIT_MS),
  })
  const response = await ask().catch(ask)
  if (!response.ok) throw new Error(response.status === 429 ? 'Too many rooms at once. Wait a minute.' : 'The server is busy. Try again.')
  return response.json()
}

export function Home(): JSX.Element {
  const [busy, setBusy] = useState<'play' | 'create' | null>(null)
  const [problem, setProblem] = useState('')
  const [code, setCode] = useState('')
  const { name, avatar, language } = preferences.value

  async function run(what: 'play' | 'create', work: () => Promise<void>): Promise<void> {
    setBusy(what)
    setProblem('')
    try {
      await work()
    } catch (error) {
      setProblem(error instanceof TypeError || error instanceof DOMException ? 'No answer. Check your internet and try again.' : (error as Error).message)
      setBusy(null)
    }
  }
  const create = async (): Promise<void> => {
    const room = await post('/api/rooms', { name, avatar, language })
    saveSeat(room.code, room.seat)
    newRoom.value = room.code
    go(`/r/${room.code}`, true)
  }
  return (
    <main class="home">
      <Logo />
      <Lineup />
      <form class="card" onSubmit={(e) => { e.preventDefault(); void run('play', findGame) }}>
        <ProfileEditor />
        <button class="primary big" type="submit" disabled={busy !== null}>{busy === 'play' ? 'Finding a game…' : 'Play!'}</button>
        <button class="second big" type="button" disabled={busy !== null} onClick={() => void run('create', create)}>{busy === 'create' ? 'Opening your room…' : 'Create Private Room'}</button>
        {problem && <p class="problem" role="alert">{problem}</p>}
      </form>
      <form class="join-code" onSubmit={(e) => { e.preventDefault(); if (code.trim()) go(`/r/${code.trim().toUpperCase()}`) }}>
        <input type="text" maxLength={6} placeholder="Room code" aria-label="Room code" autocomplete="off" autocapitalize="characters" spellcheck={false} onInput={(e) => setCode(e.currentTarget.value)} />
        <button type="submit">Join</button>
      </form>
      <About />
    </main>
  )
}

const LINEUP: Avatar[] = [0, 1, 2, 3, 5, 6, 7, 8].map((skin) => [skin, ...AVATAR_PARTS.slice(1).map((n) => Math.floor(Math.random() * n))] as Avatar)

function Lineup(): JSX.Element {
  return <div class="lineup" aria-hidden="true">{LINEUP.map((avatar) => <AvatarFace key={avatar[0]} avatar={avatar} />)}</div>
}

function About(): JSX.Element {
  return (
    <div class="about">
      <section>
        <h2>How to play</h2>
        <svg class="demo" viewBox="0 0 280 110" aria-hidden="true">
          <path pathLength="1" d="M14 98C50 90 78 20 102 14c22 14 34 62 60 78 18-8 24-34 40-40 22 4 30 34 62 44" />
        </svg>
        <ol>
          <li>When it's your turn, pick a word and draw it. No letters!</li>
          <li>When it isn't, type what you think it is. Faster is worth more.</li>
          <li>Everyone draws once a round. Most points at the end wins.</li>
        </ol>
      </section>
      <section>
        <h2>About</h2>
        <p>A free drawing and guessing game for friends and strangers. Your place in a room is safe: switch apps, lose signal or refresh, and you come straight back with your score.</p>
        <p>Make a private room to choose the players, rounds, time, hints, mode and your own words.</p>
        <p>It's open source. <a href="https://github.com/CodeWithInferno/betterskribbl">See the code, report a bug or add words</a>.</p>
        <p class="fine">Not affiliated with skribbl.io. Drawings, names and messages are made by players.</p>
      </section>
    </div>
  )
}
