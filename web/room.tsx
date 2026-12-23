import type { JSX } from 'preact'
import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { charactersOf, DRAWER_IDLE_MS, OP, wordText, type View } from '../shared/protocol.ts'
import { Board } from './board.tsx'
import { ChatLog, GuessBox } from './chat.tsx'
import { Dialog, PlayerDialog, SettingsDialog } from './dialog.tsx'
import { Gallery } from './gallery.tsx'
import { findGame } from './home.tsx'
import { Boil } from './boil.tsx'
import { Icon, Logo, Thumb } from './icons.tsx'
import { Connection, type Ending } from './net.ts'
import { Overlay } from './overlay.tsx'
import { Players } from './players.tsx'
import { go, path } from './route.ts'
import { play } from './sound.ts'
import { preferences } from './storage.ts'
import { shown } from './swears.ts'
import { draft, stepSize, swapColors, tool } from './tools.ts'
import { Toolbar } from './toolbar.tsx'

const BLANK_AFTER_MS = 6000

export function RoomPage({ code }: { code: string }): JSX.Element {
  const connection = useMemo(() => new Connection(code), [code])
  useEffect(() => () => connection.stop(), [connection])
  const view = connection.view.value
  const ending = connection.ending.value
  if (ending) return <Ended ending={ending} connection={connection} code={code} />
  if (!view) return <main class="notice"><p>Opening room <code>{code}</code></p></main>
  return <Game connection={connection} view={view} />
}

function Game({ connection, view }: { connection: Connection; view: View }): JSX.Element {
  const [dialog, setDialog] = useState<'settings' | 'leave' | { player: string } | null>(null)
  const [muted, setMuted] = useState<ReadonlySet<string>>(new Set())
  const { guessBoxAt, chatOverDrawing } = preferences.value
  const isDrawer = view.drawerId === view.me
  const canDraw = isDrawer && view.phase === 'drawing'
  useSounds(view)
  useAttention(view)
  useKeys(connection, view, canDraw, dialog !== null)

  // Ready to type the moment a turn starts; ready for shortcuts when it is mine.
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches) {
      if (isDrawer) guessBox()?.blur()
      return
    }
    if (isDrawer) guessBox()?.blur()
    else if (view.phase === 'drawing') guessBox()?.focus({ preventScroll: true })
  }, [view.turn, view.phase === 'drawing', isDrawer])

  // Unsent letters belong to the old word.
  useEffect(() => {
    draft.value = guessBox()?.value ?? ''
  }, [view.turn])

  const picked = typeof dialog === 'object' && dialog ? view.players.find((p) => p.id === dialog.player) : undefined
  // They left while their dialog was open: it is gone, so the keys must work again.
  useEffect(() => {
    if (typeof dialog === 'object' && dialog && !picked) setDialog(null)
  }, [dialog, picked])
  return (
    <main
      class={`room phase-${view.phase}${canDraw ? ' can-draw' : ''} box-${guessBoxAt}${chatOverDrawing ? '' : ' no-chat-over'}`}
      // Pressing a button must not take the cursor out of the guess box (or close a phone's keyboard).
      onMouseDown={(event) => {
        if (!(event.target as Element).closest('input, textarea, select, label, dialog, .chat-log')) event.preventDefault()
      }}
    >
      <div class="masthead"><Logo /></div>
      <header class="top">
        <Clock connection={connection} view={view} />
        <Word view={view} />
        <div class="top-buttons">
          {view.phase === 'drawing' && !isDrawer && (
            <>
              <button disabled={view.reacted} aria-label="Like the drawing" title="Like the drawing" onClick={() => connection.send({ t: 'react', like: true })}><Thumb up /></button>
              <button disabled={view.reacted} aria-label="Dislike the drawing" title="Dislike the drawing" onClick={() => connection.send({ t: 'react', like: false })}><Thumb up={false} /></button>
            </>
          )}
          <button aria-label="Settings" title="Settings" onClick={() => setDialog('settings')}><Icon name="settings" /></button>
          <button
            aria-label="Leave room"
            title="Leave room"
            onClick={() => setDialog('leave')}
          >
            <Icon name="exit" />
          </button>
        </div>
      </header>

      <Players connection={connection} view={view} muted={muted} onPick={(player) => setDialog({ player })} />

      <section class="stage" onClick={() => view.phase === 'drawing' && !isDrawer && guessBox()?.focus({ preventScroll: true })}>
        <div class="paper">
          <Board connection={connection} canDraw={canDraw} />
          <Overlay connection={connection} view={view} />
          {canDraw && view.isPublic && <IdleWarning connection={connection} view={view} />}
          {view.phase === 'drawing' && !isDrawer && <BlankPaper key={view.turn} connection={connection} view={view} />}
          {!connection.online.value && <p class="reconnecting" role="status">Reconnecting. Your seat is safe</p>}
        </div>
      </section>
      {canDraw && <Toolbar connection={connection} />}

      <section class="chat">
        <ChatLog connection={connection} muted={muted} />
        <GuessBox connection={connection} view={view} />
      </section>

      <Gallery connection={connection} />
      {dialog === 'settings' && <SettingsDialog connection={connection} view={view} onClose={() => setDialog(null)} />}
      {dialog === 'leave' && (
        <Dialog title="Leave this room?" onClose={() => setDialog(null)}>
          <p>{view.phase === 'lobby' ? 'You give up your seat.' : 'You lose your seat and your score.'} Just switching apps? Stay: your place is kept.</p>
          <div class="leave-buttons">
            <button class="primary" autofocus onClick={() => setDialog(null)}>Stay</button>
            <button onClick={() => { connection.leave(); go('/') }}>Leave</button>
          </div>
        </Dialog>
      )}
      {picked && (
        <PlayerDialog
          connection={connection}
          view={view}
          player={picked}
          isMuted={muted.has(picked.id)}
          onMute={() => {
            const next = new Set(muted)
            if (!next.delete(picked.id)) next.add(picked.id)
            setMuted(next)
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </main>
  )
}

const guessBox = (): HTMLInputElement | null => document.querySelector<HTMLInputElement>('#guess')

const CLOCK = (
  <g>
    <path d="M14 57l6-7M50 57l-6-7M32 11V6M27 5h11" fill="none" stroke="#111" stroke-width="4.500" stroke-linecap="round" />
    <path d="M6 19C3 10 13 3 21 8zM58 19C61 10 51 3 43 8z" fill="#9aa0ab" stroke="#111" stroke-width="3.500" stroke-linejoin="round" />
    <path d="M32 11c14 0 23 9 23 22S46 55 31 55 9 46 9 33s9-22 23-22z" fill="#fff" stroke="#111" stroke-width="4" />
  </g>
)

function Clock({ connection, view }: { connection: Connection; view: View }): JSX.Element {
  const [seconds, setSeconds] = useState(0)
  const heard = useRef('')
  const deadline = connection.deadline.value
  useEffect(() => {
    if (view.phase === 'lobby') return setSeconds(0)
    // The last seconds can be heard, each of them once: ten for drawing, four for choosing a word.
    const ticksFrom = view.phase === 'drawing' ? 10 : view.phase === 'choosing' ? 4 : 0
    const update = (): void => {
      const left = Math.max(0, Math.ceil((deadline - performance.now()) / 1000))
      setSeconds(left)
      if (left === 0 || left > ticksFrom || heard.current === `${view.turn} ${view.phase} ${left}`) return
      heard.current = `${view.turn} ${view.phase} ${left}`
      play(left % 2 ? 'tock' : 'tick')
    }
    update()
    const timer = setInterval(update, 200)
    return () => clearInterval(timer)
  }, [deadline, view.phase, view.turn])
  const isLate = view.phase === 'drawing' && seconds <= 10
  if (view.phase === 'lobby') return <div class="clock-area" />
  return (
    <div class="clock-area">
      <div class={isLate ? 'clock late' : 'clock'}>
        <svg viewBox="0 0 64 64" aria-hidden="true"><Boil amp={0.8}>{CLOCK}</Boil></svg>
        <span>{seconds}</span>
      </div>
      {view.round > 0 && <b>Round {view.round}<span> of {view.settings.rounds}</span></b>}
    </div>
  )
}

/** Strangers do not wait for a drawer who is not there, but nobody loses a turn without being told. */
function IdleWarning({ connection, view }: { connection: Connection; view: View }): JSX.Element | null {
  const [left, setLeft] = useState(Infinity)
  useEffect(() => {
    const timer = setInterval(() => {
      const passed = view.totalMs - (connection.deadline.value - performance.now())
      const limit = Math.min(DRAWER_IDLE_MS, view.totalMs / 2)
      setLeft(connection.hasDrawn ? Infinity : Math.max(1, Math.ceil((limit - passed) / 1000)))
    }, 250)
    return () => clearInterval(timer)
  }, [connection, view.turn, view.totalMs])
  return left > 15 ? null : <p class="idle-warning" role="alert">Draw something! Your turn is skipped in {left} s</p>
}

/** An empty paper looks like a broken game, so it says who everyone is waiting for. */
function BlankPaper({ connection, view }: { connection: Connection; view: View }): JSX.Element | null {
  const [isBlank, setBlank] = useState(false)
  useEffect(() => {
    const timer = setInterval(() => {
      const passed = view.totalMs - (connection.deadline.value - performance.now())
      setBlank(passed > BLANK_AFTER_MS && connection.actions.length === 0)
    }, 250)
    return () => clearInterval(timer)
  }, [connection, view.totalMs])
  const drawer = view.players.find((p) => p.id === view.drawerId)
  return isBlank && drawer ? <p class="blank-paper">{drawer.online ? `${shown(drawer.name)} hasn't drawn anything yet` : `${shown(drawer.name)} lost connection`}</p> : null
}

function Word({ view }: { view: View }): JSX.Element {
  if (view.phase === 'reveal' && view.word) return <div class="word"><small>The word was</small><b>{wordText(view.word, view.settings.mode)}</b></div>
  if (view.phase !== 'drawing') return <div class="word idle">{view.phase === 'choosing' ? 'Get ready' : `Room ${view.code}`}</div>
  if (view.word) {
    return <div class="word"><small>{view.drawerId === view.me ? 'Draw this' : 'You got it'}</small><b>{wordText(view.word, view.settings.mode)}</b></div>
  }
  if (!view.hint) return <div class="word"><small>Guess the hidden word</small><b>{draft.value || '? ? ?'}</b></div>
  const typed = charactersOf(draft.value)
  const groups: { char: string; at: number }[][] = [[]]
  const isCombination = view.settings.mode === 'combination'
  view.hint.forEach((char, at) => {
    if (char === ' ' || (isCombination && char === '+')) groups.push([])
    else groups.at(-1)!.push({ char, at })
  })
  const lengths = groups.map((g) => g.length).join(isCombination ? ' + ' : ' ')
  return (
    <div class="word blanks" aria-label={`Word with ${lengths} letters`} style={{ '--letters': view.hint.length }}>
      <small class="title">Guess this</small>
      {groups.map((group, i) => (
        <span key={i}>
          {group.map(({ char, at }) => (
            <i key={at} class={char === '_' ? 'blank' : 'shown'}>{char === '_' ? typed[at] ?? '' : char}</i>
          ))}
        </span>
      ))}
      <small class="count">{lengths}</small>
    </div>
  )
}

function useSounds(view: View): void {
  const before = useRef({ phase: view.phase, turn: view.turn, players: view.players.length, guessed: 0 })
  const guessed = view.players.filter((p) => p.guessed).length
  const iGuessed = view.players.some((p) => p.id === view.me && p.guessed)
  useEffect(() => {
    const old = before.current
    before.current = { phase: view.phase, turn: view.turn, players: view.players.length, guessed }
    if (view.phase === 'choosing' && old.turn !== view.turn) {
      if (view.drawerId === view.me) play('myTurn')
    } else if (view.phase === 'drawing' && old.phase === 'choosing') play('start')
    else if (view.phase === 'podium' && old.phase !== 'podium') play('win')
    else if (view.phase === 'reveal' && old.phase !== 'reveal') play(view.players.some((p) => p.gained > 0) ? 'endGood' : 'endBad')
    else if (view.phase === 'drawing' && guessed > old.guessed && !iGuessed) play('other')
    else if (view.players.length > old.players) play('join')
    else if (view.players.length < old.players) play('leave')
  }, [view.phase, view.turn, guessed, view.players.length])
  useEffect(() => {
    if (!iGuessed || view.phase !== 'drawing') return
    play('correct')
    navigator.vibrate?.(40)
  }, [iGuessed])
}

/** For someone looking elsewhere: the tab says when it is their turn, and a phone stays awake. */
function useAttention(view: View): void {
  const isMyTurn = view.drawerId === view.me && (view.phase === 'choosing' || view.phase === 'drawing')
  useEffect(() => {
    const before = document.title
    if (isMyTurn) document.title = '✏️ Your turn to draw!'
    return () => {
      document.title = before
    }
  }, [isMyTurn])
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let isOver = false
    const keepAwake = async (): Promise<void> => {
      if (document.hidden || !navigator.wakeLock) return
      // Refused when the battery is low. The game works without it.
      const next = await navigator.wakeLock.request('screen').catch(() => undefined)
      if (isOver) void next?.release()
      else lock = next
    }
    void keepAwake()
    document.addEventListener('visibilitychange', keepAwake)
    return () => {
      isOver = true
      document.removeEventListener('visibilitychange', keepAwake)
      void lock?.release()
    }
  }, [])
}

/** One listener for the whole room. Anywhere on the page: start typing and you are guessing. */
function useKeys(connection: Connection, view: View, canDraw: boolean, isDialogOpen: boolean): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (isDialogOpen || event.isComposing) return
      const target = event.target as HTMLElement
      if (target.closest('input, textarea, select')) return
      const key = event.key.toLowerCase()
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z' && canDraw) {
          event.preventDefault()
          if (event.shiftKey) connection.redo()
          else connection.undo()
        } else if (key === 'y' && canDraw) {
          event.preventDefault()
          connection.redo()
        }
        return
      }
      if (event.altKey) return
      if (view.choices && view.choices[Number(key) - 1]) {
        connection.send({ t: 'choose', index: Number(key) - 1 })
        return
      }
      const { keys } = preferences.value
      const run = canDraw && !event.repeat && {
        [keys.brush]: () => (tool.value = 'brush'),
        [keys.fill]: () => (tool.value = 'fill'),
        [keys.undo]: () => connection.undo(),
        [keys.redo]: () => connection.redo(),
        [keys.clear]: () => connection.draw([OP.clear]),
        [keys.swap]: swapColors,
        [keys.smaller]: () => stepSize(-1),
        [keys.bigger]: () => stepSize(1),
      }[key]
      if (run) {
        event.preventDefault()
        run()
        return
      }
      const isOnButton = target.closest('button') && (key === 'enter' || key === ' ')
      if (isOnButton) return
      if (key === 'enter' || (canDraw && key === keys.chat)) {
        event.preventDefault()
        guessBox()?.focus({ preventScroll: true })
      } else if (!canDraw && !view.choices && event.key.length === 1) {
        // Focus moves before the browser inserts the letter, so the letter lands in the box.
        guessBox()?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [connection, view, canDraw, isDialogOpen])
}

const ENDINGS: Record<NonNullable<Ending>, [title: string, text: string]> = {
  gone: ['No such room', 'It has ended, or the code has a typing mistake. Ask for the link again, or start your own room.'],
  full: ['This room is full', 'Everyone has a seat already. Try again when someone leaves.'],
  banned: ["You can't join this room", 'You were removed from it.'],
  kicked: ['You were kicked', 'The players or the host removed you from this room.'],
  replaced: ['Open in another tab', 'You are playing this room in another tab or window.'],
}

function Ended({ ending, connection, code }: { ending: NonNullable<Ending>; connection: Connection; code: string }): JSX.Element {
  const [title, text] = ENDINGS[ending]
  async function find(): Promise<void> {
    const before = path.value
    await findGame().catch(() => go('/'))
    // A seat came free in this very room: the address stays the same, so nothing else would open it.
    if (path.value === before) connection.resume()
  }
  return (
    <main class="notice">
      <h1>{title}</h1>
      <p>{text} <code>{code}</code></p>
      {(ending === 'replaced' || ending === 'full') && (
        <button class="primary big" onClick={() => connection.resume()}>{ending === 'full' ? 'Try again' : 'Play here instead'}</button>
      )}
      {ending !== 'replaced' && <button class="second big" onClick={() => void find()}>Find a public game</button>}
      <button class="second big" onClick={() => go('/')}>Home</button>
    </main>
  )
}
