import type { ComponentChildren, JSX } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { PlayerView, ReportReason, View } from '../shared/protocol.ts'
import { AvatarFace } from './avatar.tsx'
import { Icon } from './icons.tsx'
import type { Connection } from './net.ts'
import { play } from './sound.ts'
import { shown } from './swears.ts'
import { InviteButton } from './invite.tsx'
import { DEFAULT_KEYS, KEY_ACTIONS, preferences, setPreferences, type KeyAction } from './storage.ts'

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => dialog.current!.showModal(), [])
  return (
    <dialog ref={dialog} onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current!.close()}>
      <header>
        <h2>{title}</h2>
        <button class="plain" aria-label="Close" onClick={() => dialog.current!.close()}><Icon name="close" /></button>
      </header>
      {children}
    </dialog>
  )
}

export function SettingsDialog({ connection, view, onClose }: { connection: Connection; view: View; onClose: () => void }): JSX.Element {
  const [waiting, setWaiting] = useState<KeyAction | null>(null)
  const { volume, keys, pressure, guessBoxAt, chatOverDrawing, hideSwears } = preferences.value

  useEffect(() => {
    if (!waiting) return
    const onKey = (event: KeyboardEvent): void => {
      event.preventDefault()
      event.stopPropagation()
      const key = event.key.toLowerCase()
      if (key.length === 1 && key !== ' ') {
        // One key does one thing: whoever had it takes over the old key.
        const previous = (Object.keys(keys) as KeyAction[]).find((a) => keys[a] === key)
        setPreferences({ keys: { ...keys, ...(previous && { [previous]: keys[waiting] }), [waiting]: key } })
      } else if (key !== 'escape') return
      setWaiting(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [waiting, keys])

  return (
    <Dialog title="Settings" onClose={onClose}>
      <label class="volume">
        Sound
        <input type="range" min={0} max={100} value={volume} onInput={(e) => setPreferences({ volume: Number(e.currentTarget.value) })} onChange={() => play('other')} />
        <output>{volume}%</output>
      </label>
      <InviteButton code={view.code} />
      {view.hostId === view.me && view.phase !== 'lobby' && view.phase !== 'podium' && (
        <div class="host-actions">
          <button disabled={view.phase !== 'drawing' && view.phase !== 'choosing'} onClick={() => { connection.send({ t: 'skip' }); onClose() }}>Skip this turn</button>
          <button onClick={() => { connection.send({ t: 'stop' }); onClose() }}>End the game</button>
        </div>
      )}
      <label class="option"><span>Hide swear words</span><input type="checkbox" checked={hideSwears} onChange={(e) => setPreferences({ hideSwears: e.currentTarget.checked })} /></label>
      <h3>On phones and tablets</h3>
      <label class="option">
        Guess box
        <select value={guessBoxAt} onChange={(e) => setPreferences({ guessBoxAt: e.currentTarget.value as 'top' | 'bottom' })}>
          <option value="bottom">Below the drawing</option>
          <option value="top">Above the drawing</option>
        </select>
      </label>
      <label class="option"><span>Messages over the drawing while typing</span><input type="checkbox" checked={chatOverDrawing} onChange={(e) => setPreferences({ chatOverDrawing: e.currentTarget.checked })} /></label>
      <label class="option"><span>Press a pen harder for a thicker line</span><input type="checkbox" checked={pressure} onChange={(e) => setPreferences({ pressure: e.currentTarget.checked })} /></label>
      <div class="with-keyboard">
      <h3>Keys while drawing <button class="small" onClick={() => setPreferences({ keys: DEFAULT_KEYS })}>Reset</button></h3>
      <ul class="keys">
        {(Object.keys(KEY_ACTIONS) as KeyAction[]).map((action) => (
          <li key={action}>
            {KEY_ACTIONS[action]}
            <button class={waiting === action ? 'key waiting' : 'key'} onClick={() => setWaiting(action)}>
              {waiting === action ? 'Press a key' : keys[action].toUpperCase()}
            </button>
          </li>
        ))}
      </ul>
      <p class="note">Ctrl or ⌘ + Z also undoes, with Shift it redoes. Hold Shift for a straight line. When guessing, just start typing.</p>
      </div>
    </Dialog>
  )
}

const REASONS: Record<ReportReason, string> = {
  chat: 'Offensive chat', spam: 'Spam', drawing: 'Offensive drawing', name: 'Offensive name', cheating: 'Writing the word or cheating',
}

export function PlayerDialog({ connection, view, player, isMuted, onMute, onClose }: {
  connection: Connection
  view: View
  player: PlayerView
  isMuted: boolean
  onMute: () => void
  onClose: () => void
}): JSX.Element {
  const [isReporting, setReporting] = useState(false)
  const isHost = view.hostId === view.me
  const canVote = view.votes[player.id] ? 'You voted to kick' : view.players.filter((p) => p.online).length < 3 ? 'Kick votes need three players' : true
  const kick = (ban: boolean): void => {
    connection.send({ t: 'kick', id: player.id, ban })
    onClose()
  }
  return (
    <Dialog title={shown(player.name)} onClose={onClose}>
      <div class="player-actions">
        <AvatarFace avatar={player.avatar} />
        {isReporting ? (
          (Object.keys(REASONS) as ReportReason[]).map((reason) => (
            <button
              key={reason}
              onClick={() => {
                connection.send({ t: 'report', id: player.id, reason })
                onClose()
              }}
            >
              {REASONS[reason]}
            </button>
          ))
        ) : (
          <>
            <button onClick={onMute}>{isMuted ? 'Unmute' : 'Mute'}</button>
            {isHost && player.online && <button onClick={() => { connection.send({ t: 'host', id: player.id }); onClose() }}>Make host</button>}
            {isHost && <button onClick={() => kick(false)}>Kick</button>}
            {isHost && <button onClick={() => kick(true)}>Ban from this room</button>}
            {!isHost && (
              <button disabled={canVote !== true} onClick={() => kick(false)}>{canVote === true ? 'Vote to kick' : canVote}</button>
            )}
            <button onClick={() => setReporting(true)}>Report</button>
          </>
        )}
      </div>
    </Dialog>
  )
}
