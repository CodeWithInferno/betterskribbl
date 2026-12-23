/**
 * The connection to one room. It never gives up by itself: whatever happens to the network, the
 * tab or the phone, it reconnects to the same room and rebuilds the screen from the server's state.
 */
import { batch, signal } from '@preact/signals'
import {
  applyOp, OP, type Action, type ChatLine, type ClientMessage, type JoinRefusal, type Op,
  type ServerMessage, type View, wordText,
} from '../shared/protocol.ts'
import { GAME_SERVER } from './route.ts'
import { forgetSeat, keepDrawings, preferences, readDrawings, readSeat, roomLeft, saveSeat } from './storage.ts'

const PONG_WAIT_MS = 2500
/** Just under what the server allows, see `chats` in server/index.ts. */
const CHAT_BURST = 5
const CHAT_PACE_MS = 1100
const FLUSH_MS = 30
const QUIET_CHECK_MS = 10_000

export type Ending = JoinRefusal | 'kicked' | 'replaced' | null

export type Drawing = { turn: number; word: string; artist: string; actions: Action[] }
const DRAWINGS_KEPT = 60

export type CanvasListener = {
  /** Start over from this list of actions. */
  reset(actions: Action[]): void
  /** An op was added; `actions` already includes it. */
  apply(op: Op): void
}

export class Connection {
  readonly view = signal<View | null>(null)
  readonly chat = signal<ChatLine[]>([])
  readonly online = signal(false)
  readonly ending = signal<Ending>(null)
  /** When the current phase ends, on this device's own clock. */
  readonly deadline = signal(0)
  readonly actions: Action[] = []
  /** Every finished drawing this tab has seen, for the gallery. */
  readonly drawings = signal<Drawing[]>([])
  private undone: Action[] = []
  canvas: CanvasListener | null = null

  private readonly code: string
  private socket: WebSocket | null = null
  private attempts = 0
  private knocks = 0
  private retryTimer = 0
  private pongTimer = 0
  private flushTimer = 0
  private lastHeard = 0
  private stopped = false
  private queue: Op[] = []
  /** Every batch drawn this turn, kept so none is lost if the connection drops mid-stroke. */
  private sent: { n: number; ops: Op[] }[] = []
  private drawSeq = 0
  private turn = -1
  private unsentChat: { id: number; turn: number; text: string }[] = []
  private lastChatId = 0
  /** The newest line sent over this connection, and the timer for those still waiting. */
  private lastChatSent = 0
  private chatTimer = 0
  private readonly quietTimer: number

  constructor(code: string) {
    this.code = code
    this.drawings.value = readDrawings(code)
    document.addEventListener('visibilitychange', this.wake)
    window.addEventListener('pageshow', this.wake)
    window.addEventListener('focus', this.wake)
    window.addEventListener('online', this.wake)
    this.quietTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - this.lastHeard > QUIET_CHECK_MS) this.check()
    }, QUIET_CHECK_MS)
    this.open()
  }

  leave(): void {
    this.send({ t: 'leave' })
    roomLeft.value = this.code
    forgetSeat(this.code)
    this.stop()
  }

  stop(): void {
    this.stopped = true
    document.removeEventListener('visibilitychange', this.wake)
    window.removeEventListener('pageshow', this.wake)
    window.removeEventListener('focus', this.wake)
    window.removeEventListener('online', this.wake)
    clearInterval(this.quietTimer)
    clearTimeout(this.retryTimer)
    clearTimeout(this.pongTimer)
    clearTimeout(this.flushTimer)
    clearTimeout(this.chatTimer)
    this.socket?.close()
  }

  /** After "you opened this room in another tab": take the seat back here. */
  resume(): void {
    this.ending.value = null
    this.attempts = 0
    this.open()
  }

  send(message: ClientMessage): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify(message))
    return true
  }

  /** Safe to call offline: it is sent as soon as the connection is back. */
  say(text: string): void {
    this.lastChatId = Math.max(this.lastChatId + 1, Date.now())
    const line = { id: this.lastChatId, turn: this.view.value?.turn ?? 0, text }
    this.unsentChat.push(line)
    // Behind what was typed offline, if some of that is still waiting.
    if (this.online.value && !this.chatTimer) this.sendChat(1)
  }

  /** The server takes a short burst and then one line a second, so many lines typed offline go in turns. */
  private sendChat(atOnce: number): void {
    clearTimeout(this.chatTimer)
    this.chatTimer = 0
    // Guesses at a word that is over are of no use to anyone.
    if (this.view.value?.phase === 'drawing') this.unsentChat = this.unsentChat.filter((line) => line.turn === this.view.value!.turn)
    const waiting = this.unsentChat.filter((line) => line.id > this.lastChatSent)
    for (const line of waiting.slice(0, atOnce)) {
      this.send({ t: 'chat', ...line })
      this.lastChatSent = line.id
    }
    if (waiting.length > atOnce) this.chatTimer = window.setTimeout(() => this.sendChat(1), CHAT_PACE_MS)
  }

  /** Something was drawn this turn, even if it is gone again: enough not to be skipped as idle. */
  get hasDrawn(): boolean {
    return this.drawSeq > 0 || this.queue.length > 0
  }

  undo(): void {
    const last = this.actions.at(-1)
    if (!last) return
    this.push([OP.undo])
    this.undone.push(last)
  }

  /** Draws the undone thing again; to everyone else it is a new stroke. */
  redo(): void {
    const action = this.undone.pop()
    if (!action) return
    if (action.k === 'clear') return this.push([OP.clear])
    if (action.k === 'fill') return this.push([OP.fill, action.color, action.x, action.y])
    const { points, widths, color, size } = action
    this.push([OP.begin, color, size, points[0]!, points[1]!])
    for (let i = 1; i < points.length / 2; i += 300) {
      const part: number[] = []
      for (let p = i; p < Math.min(i + 300, points.length / 2); p++) {
        part.push(points[p * 2]!, points[p * 2 + 1]!)
        if (widths) part.push(widths[p]!)
      }
      this.push([widths ? OP.pressed : OP.points, ...part])
      this.flush()
    }
    this.push([OP.end])
  }

  /** Shows on this screen at once; travels in small batches. */
  draw(op: Op): void {
    this.undone = []
    this.push(op)
  }

  private push(op: Op): void {
    applyOp(this.actions, op)
    this.canvas?.apply(op)
    const last = this.queue.at(-1)
    // Points of one stroke travel together.
    const isMore = op[0] === OP.points || op[0] === OP.pressed
    if (isMore && last?.[0] === op[0] && last.length < 1000) last.push(...op.slice(1))
    else this.queue.push([...op])
    this.flushTimer ||= window.setTimeout(this.flush, FLUSH_MS)
  }

  private readonly flush = (): void => {
    clearTimeout(this.flushTimer)
    this.flushTimer = 0
    if (this.queue.length === 0) return
    const entry = { n: ++this.drawSeq, ops: this.queue }
    this.queue = []
    this.sent.push(entry)
    if (this.online.value) this.send({ t: 'draw', turn: this.turn, ...entry })
  }

  /** The tab is back, or the network is: find out now, not at the next timeout. */
  private readonly wake = (): void => {
    if (this.stopped || this.ending.value || document.visibilityState === 'hidden') return
    if (this.socket?.readyState === WebSocket.OPEN) this.check()
    else if (this.socket?.readyState !== WebSocket.CONNECTING) {
      this.attempts = 0
      this.open()
    }
  }

  private check(): void {
    if (this.pongTimer || !this.send({ t: 'ping' })) return
    this.pongTimer = window.setTimeout(() => {
      this.pongTimer = 0
      this.open()
    }, PONG_WAIT_MS)
  }

  private open(): void {
    clearTimeout(this.retryTimer)
    clearTimeout(this.pongTimer)
    this.pongTimer = 0
    clearTimeout(this.chatTimer)
    this.chatTimer = 0
    this.online.value = false
    const old = this.socket
    this.socket = null
    old?.close()
    if (this.stopped || this.ending.value) return

    const socket = new WebSocket(`${GAME_SERVER.replace(/^http/, 'ws')}/ws`)
    this.socket = socket
    const giveUp = window.setTimeout(() => socket.readyState === WebSocket.CONNECTING && this.open(), 6000)
    socket.onopen = () => {
      clearTimeout(giveUp)
      const { name, avatar } = preferences.value
      this.send({ t: 'join', code: this.code, knocks: this.knocks, ...readSeat(this.code), name, avatar })
    }
    socket.onmessage = (event) => {
      if (socket !== this.socket) return
      this.lastHeard = Date.now()
      clearTimeout(this.pongTimer)
      this.pongTimer = 0
      batch(() => this.receive(JSON.parse(event.data) as ServerMessage))
    }
    socket.onclose = () => {
      clearTimeout(giveUp)
      if (socket !== this.socket) return
      this.socket = null
      clearTimeout(this.chatTimer)
      this.chatTimer = 0
      this.online.value = false
      if (!this.stopped && !this.ending.value) this.retry()
    }
  }

  private retry(): void {
    clearTimeout(this.retryTimer)
    const first = this.knocks > 0 ? 60 : 250
    const wait = Math.min(2500, first * 2 ** this.attempts++) * (0.6 + Math.random() * 0.8)
    this.retryTimer = window.setTimeout(() => this.open(), wait)
  }

  private receive(message: ServerMessage): void {
    switch (message.t) {
      case 'state':
        saveSeat(this.code, message.seat)
        this.attempts = this.knocks = 0
        this.restore(message)
        return
      case 'view':
        this.setView(message.view)
        this.keepDrawing(message.view)
        return
      case 'draw':
        if (message.turn !== this.turn) return
        for (const op of message.ops) {
          applyOp(this.actions, op)
          this.canvas?.apply(op)
        }
        return
      case 'chat':
        this.chat.value = [...this.chat.value.slice(-150), message.line]
        return
      case 'ack':
        this.unsentChat = this.unsentChat.filter((line) => line.id !== message.id)
        return
      case 'retry':
        // The room is moving between servers. Closing makes `onclose` ask again shortly.
        if (message.soon) {
          this.knocks++
          this.attempts = 0
        }
        this.socket?.close()
        return
      case 'refused':
        if (message.reason === 'gone') forgetSeat(this.code)
        this.end(message.reason)
        return
      case 'kicked':
        forgetSeat(this.code)
        roomLeft.value = this.code
        this.end('kicked')
        return
      case 'replaced':
        this.end('replaced')
        return
      case 'pong':
    }
  }

  private end(why: Ending): void {
    this.ending.value = why
    this.socket?.close()
  }

  private setView(view: View): void {
    if (view.turn !== this.turn || (this.actions.length > 0 && view.phase !== 'drawing' && view.phase !== 'reveal')) {
      this.turn = view.turn
      this.drawSeq = 0
      this.sent = []
      this.queue = []
      this.undone = []
      this.actions.length = 0
      this.canvas?.reset(this.actions)
    }
    this.deadline.value = performance.now() + view.remainMs
    this.view.value = view
  }

  private keepDrawing(view: View): void {
    const { turn, word } = view
    if (view.phase !== 'reveal' || !word || this.actions.length === 0) return
    if (this.drawings.value.some((d) => d.turn === turn)) return
    const artist = view.players.find((p) => p.id === view.drawerId)?.name ?? ''
    this.drawings.value = [...this.drawings.value, { turn, word: wordText(word, view.settings.mode), artist, actions: this.actions.slice() }].slice(-DRAWINGS_KEPT)
    keepDrawings(this.code, this.drawings.value)
  }

  private restore(message: Extract<ServerMessage, { t: 'state' }>): void {
    this.setView(message.view)
    this.chat.value = message.chat
    this.actions.length = 0
    this.actions.push(...message.actions)

    const mine = message.view.drawerId === message.view.me && message.view.phase === 'drawing'
    if (mine) {
      // Strokes the server never received: put them back on top and send them again.
      this.flush()
      const missing = this.sent.filter((entry) => entry.n > message.drawSeq)
      for (const { ops } of missing) for (const op of ops) applyOp(this.actions, op)
      this.drawSeq = Math.max(this.drawSeq, message.drawSeq)
      for (let i = 0; i < missing.length; i += 40) {
        const part = missing.slice(i, i + 40)
        this.send({ t: 'draw', turn: this.turn, n: part.at(-1)!.n, ops: part.flatMap((entry) => entry.ops) })
      }
    }
    this.online.value = true
    this.keepDrawing(message.view)
    this.canvas?.reset(this.actions)
    this.lastChatSent = 0
    this.sendChat(CHAT_BURST)
  }
}
