import type { JSX } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import {
  LANGUAGES, MAX_CUSTOM_WORDS_LENGTH, MIN_CUSTOM_ONLY_WORDS, MODES, parseCustomWords, SETTING_CHOICES,
  type Settings, type View,
} from '../shared/protocol.ts'
import { AvatarFace } from './avatar.tsx'
import { Wiggle } from './boil.tsx'
import { GalleryButton } from './gallery.tsx'
import { Doodle } from './icons.tsx'
import { InviteButton } from './invite.tsx'
import type { Connection } from './net.ts'
import { newRoom } from './route.ts'
import { preferences, setPreferences } from './storage.ts'

type Props = { connection: Connection; view: View }

/** What lies over the paper when nobody is drawing on it. */
export function Overlay({ connection, view }: Props): JSX.Element | null {
  switch (view.phase) {
    case 'lobby':
      return view.isPublic ? <Waiting view={view} /> : <Lobby connection={connection} view={view} />
    case 'choosing':
      return <Choosing connection={connection} view={view} />
    case 'reveal':
      return <Reveal connection={connection} view={view} />
    case 'podium':
      return <Podium connection={connection} view={view} />
    case 'paused':
      return (
        <div class="overlay">
          <h2><Wiggle>Paused</Wiggle></h2>
          <p>Everyone else lost their connection. The game goes on as soon as someone is back.</p>
          <InviteButton code={view.code} />
        </div>
      )
    case 'drawing':
      return null
  }
}

function Waiting({ view }: { view: View }): JSX.Element {
  return (
    <div class="overlay">
      <h2><Wiggle>Looking for players</Wiggle></h2>
      <p>The game starts as soon as one more person joins. Friends can come too.</p>
      <InviteButton code={view.code} />
    </div>
  )
}

const LABELS = { maxPlayers: 'Players', drawSeconds: 'Draw time', rounds: 'Rounds', wordCount: 'Words to pick from', hints: 'Hints' } as const

function Lobby({ connection, view }: Props): JSX.Element {
  const { settings } = view
  const isHost = view.hostId === view.me
  const timer = useRef(0)
  const [saved] = useState(() => (newRoom.value === view.code ? preferences.value.lobby : null))
  useEffect(() => {
    if (saved) connection.send({ t: 'settings', patch: saved })
    newRoom.value = null
  }, [])
  function change(patch: Partial<Settings>): void {
    connection.send({ t: 'settings', patch })
    // The language is chosen on the first page, so it is not remembered here.
    const { language, ...rest } = patch
    setPreferences({ lobby: { ...preferences.value.lobby, ...rest } })
  }
  const online = view.players.filter((p) => p.online).length
  const customCount = parseCustomWords(settings.customWords).length
  const host = view.players.find((p) => p.id === view.hostId)
  return (
    <div class="overlay lobby">
      <fieldset disabled={!isHost}>
        <label>
          Language
          <select value={settings.language} onChange={(e) => change({ language: e.currentTarget.value as Settings['language'] })}>
            {Object.entries(LANGUAGES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((key) => (
          <label key={key}>
            {LABELS[key]}
            <select value={settings[key]} disabled={key === 'hints' && settings.mode === 'hidden'} onChange={(e) => change({ [key]: Number(e.currentTarget.value) })}>
              {SETTING_CHOICES[key].map((n) => <option key={n} value={n}>{key === 'drawSeconds' ? `${n} s` : n}</option>)}
            </select>
          </label>
        ))}
        <label class="wide">
          Mode
          <select value={settings.mode} onChange={(e) => change({ mode: e.currentTarget.value as Settings['mode'] })}>
            {Object.entries(MODES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {isHost && (
          <label class="wide stacked">
            <span>Your own words, separated by commas{customCount > 0 && ` (${customCount})`}</span>
            <textarea
              rows={2}
              maxLength={MAX_CUSTOM_WORDS_LENGTH}
              defaultValue={saved?.customWords ?? settings.customWords}
              placeholder="inside joke, our cat, Dave's car"
              onInput={({ currentTarget }) => {
                clearTimeout(timer.current)
                timer.current = window.setTimeout(() => change({ customWords: currentTarget.value }), 400)
              }}
            />
          </label>
        )}
        {isHost && (
          <label class="wide check">
            <input type="checkbox" checked={settings.customOnly} disabled={customCount < MIN_CUSTOM_ONLY_WORDS} onChange={(e) => change({ customOnly: e.currentTarget.checked })} />
            Use only my words (at least {MIN_CUSTOM_ONLY_WORDS})
          </label>
        )}
      </fieldset>
      <div class="lobby-buttons">
        <InviteButton code={view.code} />
        <GalleryButton connection={connection} />
        {isHost ? (
          <button class="primary" disabled={online < 2} onClick={() => connection.send({ t: 'start' })}>
            <Wiggle>{online < 2 ? 'Waiting for a friend' : 'Start!'}</Wiggle>
          </button>
        ) : (
          <p>Waiting for {host?.name ?? 'the host'} to start</p>
        )}
      </div>
    </div>
  )
}

function Choosing({ connection, view }: Props): JSX.Element {
  const drawer = view.players.find((p) => p.id === view.drawerId)
  return (
    <div class="overlay">
      <p class="round">Round {view.round} of {view.settings.rounds}</p>
      {view.choices ? (
        <>
          <h2><Wiggle>Your turn! Choose a word</Wiggle></h2>
          <div class="choices">
            {view.choices.map((word, index) => (
              <button key={word} onClick={() => connection.send({ t: 'choose', index })}>
                <kbd>{index + 1}</kbd>{word.replace('+', ' + ')}
              </button>
            ))}
          </div>
        </>
      ) : (
        drawer && (
          <>
            <AvatarFace avatar={drawer.avatar} />
            <h2><Wiggle>{`${drawer.name} is choosing a word!`}</Wiggle></h2>
          </>
        )
      )}
    </div>
  )
}

function Reveal({ connection, view }: Props): JSX.Element {
  const why = { time: "Time's up", all: 'Everyone got it', left: 'The drawer left', idle: 'Nothing was drawn', skipped: 'The host skipped this turn' }[view.turnEnd ?? 'time']
  return (
    <div class="overlay">
      <p>{why}. The word was</p>
      <h2 class="answer"><Wiggle>{view.word?.replace('+', ' + ') ?? ''}</Wiggle></h2>
      <ol class="gains">
        {[...view.players].sort((a, b) => b.gained - a.gained).map((p) => (
          <li key={p.id} class={p.gained > 0 ? 'some' : ''}><span>{p.name}</span><b>+{p.gained}</b></li>
        ))}
      </ol>
      <GalleryButton connection={connection} />
    </div>
  )
}

function Podium({ connection, view }: Props): JSX.Element {
  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  const me = ranked.findIndex((p) => p.id === view.me)
  return (
    <div class="overlay">
      <h2><Wiggle>{`${ranked[0]?.name} wins!`}</Wiggle></h2>
      <ol class="podium">
        {ranked.slice(0, 3).map((p, i) => (
          <li key={p.id} class={`place-${i + 1}`}>
            {i === 0 && <Doodle name="crown" />}
            <AvatarFace avatar={p.avatar} />
            <b>{p.name}</b>
            <span>{p.score}</span>
          </li>
        ))}
      </ol>
      {me > 2 && <p>You came #{ranked.findIndex((p) => p.score === ranked[me]!.score) + 1} with {ranked[me]!.score} points</p>}
      <GalleryButton connection={connection} />
    </div>
  )
}
