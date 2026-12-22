import type { JSX } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { View } from '../shared/protocol.ts'
import { AvatarFace } from './avatar.tsx'
import { Doodle, Icon } from './icons.tsx'
import type { Connection } from './net.ts'
import { preferences } from './storage.ts'
import { mask } from './swears.ts'

const BUBBLE_MS = 3500

export function Players({ connection, view, muted, onPick }: {
  connection: Connection
  view: View
  muted: ReadonlySet<string>
  onPick: (id: string) => void
}): JSX.Element {
  const [bubble, setBubble] = useState<{ from: string; text: string } | null>(null)
  const last = connection.chat.value.at(-1)
  useEffect(() => {
    if (!last?.from || muted.has(last.from)) return
    setBubble({ from: last.from, text: last.text })
  }, [last?.id])
  // On its own: a line without a bubble ("Ana joined") must not stop the clock of the one showing.
  useEffect(() => {
    if (!bubble) return
    const timer = setTimeout(() => setBubble(null), BUBBLE_MS)
    return () => clearTimeout(timer)
  }, [bubble])

  const ranked = [...view.players].sort((a, b) => b.score - a.score)
  const show = preferences.value.hideSwears ? mask : (text: string) => text
  const isPlaying = view.phase !== 'lobby'
  return (
    <ul class="players">
      {(isPlaying ? ranked : view.players).map((player) => {
        const isMe = player.id === view.me
        const state = [player.guessed && 'guessed', !player.online && 'away', isMe && 'me', player.id === view.drawerId && 'drawer'].filter(Boolean).join(' ')
        const isLeading = isPlaying && player.score > 0 && player.score === ranked[0]!.score
        const place = ranked.findIndex((p) => p.score === player.score) + 1
        return (
          <li key={player.id} class={state}>
            <button disabled={isMe} onClick={() => onPick(player.id)} aria-label={`${player.name}, options`}>
              {isPlaying && <span class="place">#{place}</span>}
              <span class="who">
                <b>{show(player.name)}{isMe && <span class="you"> (you)</span>}</b>
                <small>
                  {!player.online ? 'away' : isPlaying ? <>{player.score}<span class="unit"> points</span></> : player.id === view.hostId ? 'host' : 'ready'}
                </small>
              </span>
              {muted.has(player.id) && <span class="muted" title="Muted"><Icon name="mute" /></span>}
              <span class="face">
                <AvatarFace avatar={player.avatar} />
                {isLeading && <Doodle name="crown" />}
                {player.id === view.drawerId && <Doodle name="pencil" />}
              </span>
            </button>
            {bubble?.from === player.id && <span class="bubble">{show(bubble.text)}</span>}
          </li>
        )
      })}
    </ul>
  )
}
