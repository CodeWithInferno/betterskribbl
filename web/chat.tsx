import type { JSX } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { View } from '../shared/protocol.ts'
import { Icon } from './icons.tsx'
import type { Connection } from './net.ts'
import { preferences } from './storage.ts'
import { mask } from './swears.ts'
import { draft } from './tools.ts'

export function ChatLog({ connection, muted }: { connection: Connection; muted: ReadonlySet<string> }): JSX.Element {
  const list = useRef<HTMLDivElement>(null)
  const isAtEnd = useRef(true)
  const lastTop = useRef(0)
  const lines = connection.chat.value.filter((line) => !line.from || !muted.has(line.from))
  const newest = lines.at(-1)?.id
  const view = connection.view.value
  const show = preferences.value.hideSwears ? mask : (text: string) => text
  // Only the newest message about a vote carries the button.
  const openVotes = new Map(lines.flatMap((line) => (line.vote ? [[line.vote, line.id] as const] : [])))
  // Follow new messages, unless the player scrolled up to read.
  const follow = (): void => {
    // The size watcher may still report once after leaving the room.
    if (isAtEnd.current && list.current) list.current.scrollTop = list.current.scrollHeight
  }
  useLayoutEffect(follow, [newest])
  useEffect(() => {
    const observer = new ResizeObserver(follow)
    observer.observe(list.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <div
      class="chat-log"
      ref={list}
      role="log"
      onScroll={({ currentTarget: el }) => {
        // Only a scroll upwards is the player's; a new line also moves the end away.
        if (el.scrollHeight - el.scrollTop - el.clientHeight < 40) isAtEnd.current = true
        else if (el.scrollTop < lastTop.current) isAtEnd.current = false
        lastTop.current = el.scrollTop
      }}
    >
      {lines.map((line) => (
        <p key={line.id} class={`${line.kind}${line.inside ? ' inside' : ''}`}>
          {line.from && <b>{show(line.name)}</b>} {show(line.text)}
          {line.vote && line.vote !== view?.me && line.id === openVotes.get(line.vote) && view?.players.some((p) => p.id === line.vote) && (
            <button class="vote" onClick={() => connection.send({ t: 'kick', id: line.vote!, ban: false })}>Vote too</button>
          )}
        </p>
      ))}
    </div>
  )
}

/**
 * The one place to type. Enter sends and the box stays focused, so a guess is: type, Enter, type,
 * Enter. On a phone the keyboard stays open for the same reason.
 */
export function GuessBox({ connection, view }: { connection: Connection; view: View }): JSX.Element {
  const input = useRef<HTMLInputElement>(null)
  const history = useRef<string[]>([])
  const [at, setAt] = useState(-1)
  const me = view.players.find((p) => p.id === view.me)
  const isGuessing = view.phase === 'drawing' && view.drawerId !== view.me && !me?.guessed

  function set(text: string): void {
    input.current!.value = text
    draft.value = text
  }
  function submit(event: Event): void {
    event.preventDefault()
    const text = input.current!.value.trim()
    set('')
    setAt(-1)
    input.current!.focus({ preventScroll: true })
    if (!text) return
    history.current = [text, ...history.current.filter((x) => x !== text)].slice(0, 20)
    connection.say(text)
  }
  function onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (input.current!.value) set('')
      else input.current!.blur()
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    const next = Math.max(-1, Math.min(history.current.length - 1, at + (event.key === 'ArrowUp' ? 1 : -1)))
    setAt(next)
    set(history.current[next] ?? '')
  }
  return (
    <form class={isGuessing ? 'guess-box guessing' : 'guess-box'} onSubmit={submit}>
      <input
        id="guess"
        ref={input}
        type="text"
        placeholder={isGuessing ? 'Type your guess' : 'Say something'}
        aria-label={isGuessing ? 'Your guess' : 'Chat message'}
        maxLength={100}
        enterkeyhint="send"
        autocomplete="off"
        autocorrect="off"
        autocapitalize="none"
        spellcheck={false}
        onInput={({ currentTarget }) => (draft.value = currentTarget.value)}
        onKeyDown={onKeyDown}
      />
      <button type="submit" aria-label="Send"><Icon name="send" /></button>
    </form>
  )
}
