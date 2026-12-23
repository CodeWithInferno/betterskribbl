/**
 * One room: who is in it, whose turn it is, what is drawn, who sees what.
 *
 * The room lives here and not in anyone's browser. A player who loses their connection keeps
 * their seat; the seat only goes away when they leave, are kicked, or stay away too long.
 * `state` is plain data, so a room can be saved and carried on by another server.
 */
import { createHash, randomBytes, randomInt } from 'node:crypto'
import {
  applyOp, AVATAR_PARTS, charactersOf, DEFAULT_SETTINGS, DRAWER_IDLE_MS, LANGUAGES, MAX_CUSTOM_WORDS_LENGTH,
  MIN_CUSTOM_ONLY_WORDS, MODES, OP, parseCustomWords, SETTING_CHOICES, wordText,
} from '../shared/protocol.ts'
import type {
  Action, Avatar, ChatLine, ClientMessage, Op, Phase, Result, ServerMessage, Settings, TurnEnd, View,
} from '../shared/protocol.ts'
import type { MatchResult, Report } from './db.ts'
import { isValidOp } from './ops.ts'
import { clean, cut, isLetter, matchGuess, normalize, withoutSymbols } from './text.ts'
import { everydayWords, HARD_WORDS } from './words/index.ts'

const SECOND = 1000
const CHOOSE_MS = 20 * SECOND
const REVEAL_MS = 6 * SECOND
const PODIUM_MS = 12 * SECOND
const PAUSE_MS = 120 * SECOND
/** How long a chosen drawer may be offline before the turn moves on. */
const DRAWER_AWAY_MS = 20 * SECOND
/** A guesser offline longer than this no longer holds up "everyone guessed it". */
const GUESSER_AWAY_MS = 10 * SECOND
const VOTE_MS = 90 * SECOND
/** An address can be a whole school, so strangers' votes do not shut it out for long. */
const VOTED_OUT_MS = 15 * 60 * SECOND
const USED_WORDS_KEPT = 1500
const HOST_AWAY_MS = 60 * SECOND
const SEAT_KEPT_MS = { public: 2 * 60 * SECOND, private: 30 * 60 * SECOND }
const EMPTY_ROOM_KEPT_MS = { public: 2 * 60 * SECOND, private: 30 * 60 * SECOND }
const MAX_DRAWING_NUMBERS = 150_000
const MAX_ACTIONS = 3000
const CHAT_KEPT = 60
const LONGEST_TIMER_MS = 240 * SECOND

export type Seat = {
  id: string
  tokenHash: string
  ipHash: string
  name: string
  avatar: Avatar
  score: number
  gained: number
  guessed: boolean
  /** Combination mode: which of the two words this player already has. */
  found: number[]
  reacted: boolean
  /** When the connection was lost. Null while connected. */
  awaySince: number | null
  lastChatId: number
}

type StoredLine = ChatLine & { to: 'all' | 'inside' | string; turn: number }

export type RoomState = {
  code: string
  isPublic: boolean
  settings: Settings
  creatorId: string | null
  hostId: string | null
  seats: Seat[]
  bans: { tokenHash: string; ipHash: string; until: number | null }[]
  votes: Record<string, { from: string; at: number }[]>
  phase: Phase
  deadline: number
  phaseMs: number
  round: number
  turn: number
  drawn: string[]
  drawerId: string | null
  choices: string[]
  word: string
  revealed: number[]
  turnEnd: TurnEnd | null
  usedWords: string[]
  actions: Action[]
  drawSeq: number
  chat: StoredLine[]
  lineId: number
  matchStartedAt: number
  /** The podium, best first. Missing in rooms saved before it existed. */
  results?: Result[] | null
  emptySince: number
  savedAt: number
}

export type Player = {
  send(message: ServerMessage): void
  close(): void
  /** Asks the browser for a sign of life: a connection can be dead long before anyone is told. */
  isThere(): Promise<boolean>
}

export type RoomEffects = {
  words(language: Settings['language']): readonly string[]
  matchFinished(match: MatchResult): void
  reported(report: Report): void
  /** Something worth saving changed. */
  changed(): void
}

export const hashSecret = (value: string): string =>
  createHash('sha256').update(value).digest('base64url').slice(0, 24)

export function newRoomState(code: string, isPublic: boolean, settings: Partial<Settings>, now: number): RoomState {
  return {
    code, isPublic, settings: { ...DEFAULT_SETTINGS, ...settings }, creatorId: null, hostId: null,
    seats: [], bans: [], votes: {}, phase: 'lobby', deadline: 0, phaseMs: 0, round: 0, turn: 0,
    drawn: [], drawerId: null, choices: [], word: '', revealed: [], turnEnd: null, usedWords: [],
    actions: [], drawSeq: 0, chat: [], lineId: 0, matchStartedAt: 0, emptySince: now, savedAt: now,
  }
}

export class Room {
  readonly state: RoomState
  private readonly effects: RoomEffects
  private readonly players = new Map<string, Player>()
  private viewQueued = false
  private drawnNumbers = 0
  private reports = 0

  constructor(state: RoomState, effects: RoomEffects, now: number) {
    // Restored from a save: nobody is connected yet, and the clock did not run meanwhile.
    const gap = now - state.savedAt
    state.deadline += gap
    state.emptySince = now
    for (const seat of state.seats) seat.awaySince = now
    this.state = state
    this.effects = effects
  }

  /** A copy for the database. The drawing is only worth its size when the server is shutting down;
   * otherwise the drawer's browser re-sends its strokes after a crash. */
  snapshot(now: number, withDrawing: boolean): RoomState {
    return { ...this.state, savedAt: now, ...(!withDrawing && { actions: [], drawSeq: 0 }) }
  }

  // ---------------------------------------------------------------- seats

  get onlineCount(): number {
    return this.players.size
  }

  hasFreeSeat(): boolean {
    return this.state.seats.length < this.state.settings.maxPlayers || this.longestAway(0) !== undefined
  }

  isBanned(tokenHash: string | null, ipHash: string, now: number): boolean {
    return this.state.bans.some((b) => (b.until === null || b.until > now) && (b.ipHash === ipHash || b.tokenHash === tokenHash))
  }

  /** Creates the room creator's seat before their browser has even connected. */
  reserveCreator(name: string, avatar: Avatar, ip: string, now: number): string {
    const { seat, token } = this.addSeat(name, avatar, ip, now)
    this.state.creatorId = this.state.hostId = seat.id
    return token
  }

  /**
   * Seats a connection. A known token gets its own seat back, with score and turn intact.
   * Without `firm`, a seat that is still connected is left alone and a new one is made: that is
   * a second tab in the same browser, not a reconnect.
   */
  join(
    request: { seat: string | null; firm: boolean; name: string; avatar: Avatar; ip: string },
    player: Player,
    now: number,
  ): string | 'full' | 'banned' {
    const s = this.state
    const tokenHash = request.seat ? hashSecret(request.seat) : null
    let token = request.seat ?? ''
    let seat = s.seats.find((x) => x.tokenHash === tokenHash)
    if (seat && !request.firm && this.players.has(seat.id)) seat = undefined

    if (!seat) {
      if (this.isBanned(tokenHash, hashSecret(request.ip), now)) return 'banned'
      if (s.seats.length >= s.settings.maxPlayers) {
        const away = this.longestAway(now - 60 * SECOND)
        if (!away) return 'full'
        this.removeSeat(away, 'left')
      }
      const added = this.addSeat(request.name, request.avatar, request.ip, now)
      seat = added.seat
      token = added.token
      this.say('join', `${seat.name} joined`)
    }

    const previous = this.players.get(seat.id)
    this.players.set(seat.id, player)
    if (previous && previous !== player) {
      previous.send({ t: 'replaced' })
      previous.close()
    }
    seat.awaySince = null
    if (!s.hostId || seat.id === s.creatorId) this.setHost(seat.id)

    player.send({
      t: 'state', seat: token, view: this.viewFor(seat, now), actions: s.actions, drawSeq: s.drawSeq,
      chat: s.chat.filter((line) => this.canSee(seat, line)).map(publicLine),
    })
    this.touch()
    this.continueIfPossible(now)
    return seat.id
  }

  /** Who sits in the seat of this token right now, if anyone is connected there. */
  sittingAt(token: string): Player | undefined {
    const tokenHash = hashSecret(token)
    const seat = this.state.seats.find((x) => x.tokenHash === tokenHash)
    return seat && this.players.get(seat.id)
  }

  /** The connection dropped. The seat stays. */
  disconnected(seatId: string, player: Player, now: number): void {
    if (this.players.get(seatId) !== player) return
    this.players.delete(seatId)
    const seat = this.seat(seatId)
    if (seat) seat.awaySince = now
    if (this.players.size === 0) this.state.emptySince = now
    this.touch()
  }

  /** Another server runs this room now: send everyone there. */
  letGo(): void {
    for (const player of this.players.values()) player.close()
  }

  /** True once nobody has been here for long enough that the room can go. */
  isAbandoned(now: number): boolean {
    const { isPublic, seats, emptySince } = this.state
    const isLeftForGood = isPublic && seats.length === 0
    const kept = isLeftForGood ? 15 * SECOND : EMPTY_ROOM_KEPT_MS[isPublic ? 'public' : 'private']
    return this.players.size === 0 && now - emptySince > kept
  }

  private seat(id: string | null): Seat | undefined {
    return this.state.seats.find((s) => s.id === id)
  }

  private longestAway(awayBefore: number): Seat | undefined {
    const limit = awayBefore || Date.now() - 60 * SECOND
    return this.state.seats
      .filter((s) => s.awaySince !== null && s.awaySince < limit)
      .sort((a, b) => a.awaySince! - b.awaySince!)[0]
  }

  private addSeat(name: string, avatar: Avatar, ip: string, now: number): { seat: Seat; token: string } {
    const token = randomBytes(18).toString('base64url')
    const seat: Seat = {
      id: randomBytes(6).toString('base64url'), tokenHash: hashSecret(token), ipHash: hashSecret(ip),
      name: this.freeName(clean(name, 20) || this.randomName()), avatar: cleanAvatar(avatar),
      score: 0, gained: 0, guessed: false, found: [], reacted: false, awaySince: now, lastChatId: 0,
    }
    this.state.seats.push(seat)
    return { seat, token }
  }

  /** Two players called Sam are "Sam" and "Sam 2", so nobody can pass for someone else. */
  private freeName(name: string): string {
    const taken = new Set(this.state.seats.map((x) => normalize(x.name)))
    for (let n = 1; ; n++) {
      const end = n === 1 ? '' : ` ${n}`
      const free = cut(name, 20 - end.length).trimEnd() + end
      if (!taken.has(normalize(free))) return free
    }
  }

  /** Like "guinea pig": a word from the game itself. */
  private randomName(): string {
    const words = everydayWords(this.effects.words(this.state.settings.language))
    return cut(words[randomInt(words.length)]!, 20)
  }

  private removeSeat(seat: Seat, how: 'left' | 'kicked'): void {
    const s = this.state
    s.seats = s.seats.filter((x) => x !== seat)
    delete s.votes[seat.id]
    this.players.delete(seat.id)
    if (this.players.size === 0) s.emptySince = Date.now()
    this.say('leave', how === 'left' ? `${seat.name} left` : `${seat.name} was kicked`)
    if (s.hostId === seat.id) this.passHost()
    this.touch()
  }

  private setHost(id: string | null): void {
    if (this.state.isPublic || this.state.hostId === id) return
    this.state.hostId = id
    const host = this.seat(id)
    if (host && this.state.seats.length > 1) this.say('info', `${host.name} is now the host`)
  }

  private passHost(): void {
    this.setHost(this.state.seats.find((x) => this.players.has(x.id))?.id ?? null)
  }

  // ---------------------------------------------------------------- messages from players

  handle(seatId: string, message: ClientMessage, now: number): void {
    const s = this.state
    const seat = this.seat(seatId)
    if (!seat) return
    const isHost = !s.isPublic && s.hostId === seatId
    const isDrawer = s.drawerId === seatId
    switch (message.t) {
      case 'leave':
        this.removeSeat(seat, 'left')
        if (isDrawer && (s.phase === 'drawing' || s.phase === 'choosing')) this.drawerGone(now)
        return
      case 'settings':
        if (isHost && s.phase === 'lobby') this.changeSettings(message.patch)
        return
      case 'start':
        if (isHost && s.phase === 'lobby' && this.players.size >= 2) this.startMatch(now)
        return
      case 'skip':
        if (isHost && s.phase === 'drawing') this.endTurn('skipped', now)
        else if (isHost && s.phase === 'choosing') this.nextTurn(now)
        return
      case 'stop':
        if (isHost && s.phase !== 'lobby' && s.phase !== 'podium') {
          this.say('info', `${seat.name} ended the game`)
          this.finishMatch(now)
        }
        return
      case 'host':
        if (!isHost || !this.players.has(String(message.id))) return
        // The room now belongs to the new host, also after they reconnect.
        s.creatorId = String(message.id)
        this.setHost(String(message.id))
        this.touch()
        return
      case 'choose':
        // A whole number only: "length" is a property of the list too.
        if (isDrawer && s.phase === 'choosing' && Number.isInteger(message.index) && s.choices[message.index]) this.startDrawing(message.index, now)
        return
      case 'draw':
        if (isDrawer && s.phase === 'drawing' && message.turn === s.turn) this.draw(seatId, message.n, message.ops)
        return
      case 'chat':
        this.players.get(seatId)?.send({ t: 'ack', id: Number(message.id) || 0 })
        if (!Number.isSafeInteger(message.id) || message.id <= seat.lastChatId) return
        seat.lastChatId = message.id
        this.chat(seat, message, now)
        return
      case 'react':
        if (s.phase !== 'drawing' || isDrawer || seat.reacted) return
        seat.reacted = true
        this.say(message.like ? 'like' : 'dislike', `${seat.name} ${message.like ? 'likes' : "doesn't like"} the drawing`)
        this.touch()
        return
      case 'kick':
        this.kick(seat, String(message.id), message.ban === true, isHost, now)
        return
      case 'report':
        this.report(seat, message)
        return
      default:
        return
    }
  }

  private changeSettings(patch: Partial<Settings>): void {
    if (typeof patch !== 'object' || patch === null) return
    const settings = this.state.settings
    if (typeof patch.language === 'string' && Object.hasOwn(LANGUAGES, patch.language)) settings.language = patch.language
    if (typeof patch.mode === 'string' && Object.hasOwn(MODES, patch.mode)) settings.mode = patch.mode
    if (typeof patch.customOnly === 'boolean') settings.customOnly = patch.customOnly
    if (typeof patch.hardOnly === 'boolean') settings.hardOnly = patch.hardOnly
    if (typeof patch.customWords === 'string') {
      settings.customWords = patch.customWords.slice(0, MAX_CUSTOM_WORDS_LENGTH)
        .replace(/[\u0000-\u0009\u000b-\u001f]/g, ' ').toWellFormed()
    }
    for (const key of ['maxPlayers', 'drawSeconds', 'rounds', 'wordCount', 'hints'] as const) {
      const value = patch[key]
      if ((SETTING_CHOICES[key] as readonly unknown[]).includes(value)) settings[key] = value as number
    }
    settings.maxPlayers = Math.max(settings.maxPlayers, this.state.seats.length)
    this.touch()
  }

  private draw(seatId: string, n: number, ops: Op[]): void {
    const s = this.state
    // A batch re-sent after a reconnect may already have arrived.
    if (!Number.isSafeInteger(n) || n <= s.drawSeq || !Array.isArray(ops) || ops.length > 200) return
    s.drawSeq = n
    const accepted: Op[] = []
    for (const op of ops) {
      if (!isValidOp(op)) continue
      const adds = op[0] !== OP.undo && op[0] !== OP.clear
      if (adds && (this.drawnNumbers > MAX_DRAWING_NUMBERS || s.actions.length > MAX_ACTIONS)) continue
      this.drawnNumbers += op.length
      applyOp(s.actions, op)
      accepted.push(op)
    }
    if (accepted.length > 0) this.broadcast({ t: 'draw', turn: s.turn, ops: accepted }, seatId)
  }

  private chat(seat: Seat, message: { turn: number; text: string }, now: number): void {
    const s = this.state
    const text = clean(message.text, 100)
    if (!text) return
    const canGuess = s.phase === 'drawing' && seat.id !== s.drawerId && !seat.guessed
    // Typed for the previous word, arrived late: showing it now would only confuse people.
    if (message.turn !== s.turn && s.phase === 'drawing') return
    if (canGuess && this.guess(seat, text, now)) return
    // Whoever is choosing already knows what the word may be.
    if (s.phase === 'choosing' && seat.id === s.drawerId) {
      this.keepQuiet(seat, text)
      return
    }
    const inside = s.phase === 'drawing' && !canGuess
    this.addLine({ kind: 'text', from: seat.id, name: seat.name, text, inside }, inside ? 'inside' : 'all')
  }

  /** True when the text was right or nearly right, so it must not be shown to the others. */
  private guess(seat: Seat, text: string, now: number): boolean {
    const s = this.state
    const guess = normalize(text)
    const parts = this.wordParts()
    if (parts.length > 1) {
      const before = seat.found.length
      const results = parts.map((part) => matchGuess(guess, part))
      // Both words in one message are at most the other word plus "and" too long.
      const isBoth = withoutSymbols(guess).split(' ').filter((x) => x !== 'and').join('') === withoutSymbols(parts.join(' ')).replaceAll(' ', '')
      results.forEach((result, i) => {
        if (!seat.found.includes(i) && (result === 'right' || isBoth)) seat.found.push(i)
      })
      if (seat.found.length < parts.length) {
        if (seat.found.length > before) {
          this.tell(seat, 'close', `"${text}" is one of the two words!`)
          // Their blanks now show it.
          this.touch()
          return true
        }
        if (results.includes('leak') || results.includes('right')) return this.keepQuiet(seat, text)
        if (results.some((result, i) => !seat.found.includes(i) && result === 'close')) {
          this.tell(seat, 'close', `"${text}" is close!`)
          return true
        }
        return false
      }
    } else {
      const result = matchGuess(guess, parts[0]!)
      if (result === 'wrong') return false
      if (result === 'leak') return this.keepQuiet(seat, text)
      if (result === 'close') {
        this.tell(seat, 'close', `"${text}" is close!`)
        return true
      }
    }
    const order = s.seats.filter((x) => x.guessed).length
    const timeLeft = Math.max(0, s.deadline - now) / s.phaseMs
    seat.guessed = true
    seat.gained = 50 + Math.round(timeLeft * 40) * 10 + Math.max(0, 50 - order * 25)
    this.say('guessed', `${seat.name} guessed the word!`)
    this.touch()
    this.endIfEveryoneGuessed(now)
    return true
  }

  /** Only the writer sees it: the others would read the word in it. */
  private keepQuiet(seat: Seat, text: string): true {
    this.addLine({ kind: 'text', from: seat.id, name: seat.name, text, inside: false }, seat.id)
    return true
  }

  private openVotes(targetId: string, now: number): { from: string; at: number }[] {
    return (this.state.votes[targetId] ?? []).filter((v) => now - v.at < VOTE_MS && this.players.has(v.from))
  }

  private kick(from: Seat, targetId: string, ban: boolean, isHost: boolean, now: number): void {
    const s = this.state
    const target = this.seat(targetId)
    if (!target || target === from) return
    if (!isHost) {
      if (this.players.size < 3) return this.tell(from, 'info', 'A vote needs at least three players. You can mute them instead')
      const votes = this.openVotes(targetId, now)
      if (votes.some((v) => v.from === from.id)) return
      votes.push({ from: from.id, at: now })
      s.votes[targetId] = votes
      const count = votes.length
      const voters = s.seats.filter((x) => x !== target && this.players.has(x.id)).length
      const needed = Math.max(2, Math.floor(voters / 2) + 1)
      const text = `${from.name} votes to kick ${target.name} (${count}/${needed})`
      this.addLine({ kind: 'info', from: null, name: '', text, inside: false, ...(count < needed && { vote: targetId }) }, 'all')
      this.touch()
      if (count < needed) return
    }
    if (ban || !isHost) s.bans.push({ tokenHash: target.tokenHash, ipHash: target.ipHash, until: isHost ? null : now + VOTED_OUT_MS })
    const player = this.players.get(targetId)
    const wasDrawing = s.drawerId === targetId && (s.phase === 'drawing' || s.phase === 'choosing')
    this.removeSeat(target, 'kicked')
    player?.send({ t: 'kicked' })
    player?.close()
    if (wasDrawing) this.drawerGone(now)
  }

  private report(from: Seat, message: { id: string; reason: Report['reason'] }): void {
    const target = this.seat(String(message.id))
    if (!target || target === from || ++this.reports > 30) return
    if (!['chat', 'spam', 'drawing', 'name', 'cheating'].includes(message.reason)) return
    this.effects.reported({
      roomCode: this.state.code, reported: target.name, reporter: from.name, reason: message.reason,
      chat: this.state.chat.filter((l) => l.kind === 'text').map(({ name, text }) => ({ name, text })),
      drawing: message.reason === 'drawing' ? this.state.actions : null,
    })
    this.tell(from, 'info', `Thanks, your report about ${target.name} was sent`)
  }

  // ---------------------------------------------------------------- the game

  /** Called a few times a second for every room. */
  tick(now: number): void {
    const s = this.state
    const kept = SEAT_KEPT_MS[s.isPublic ? 'public' : 'private']
    for (const seat of [...s.seats]) {
      if (seat.awaySince !== null && now - seat.awaySince > kept) this.removeSeat(seat, 'left')
    }
    const host = this.seat(s.hostId)
    if (host && host.awaySince !== null && now - host.awaySince > HOST_AWAY_MS && this.players.size > 0) this.passHost()

    // An empty room stands still, so a turn is not lost while everyone is reconnecting.
    if (this.players.size === 0) {
      s.deadline += now - (this.lastTick || now)
      this.lastTick = now
      return
    }
    this.lastTick = now

    // The browsers show who can be voted out, so they hear when a vote is over.
    for (const [id, votes] of Object.entries(s.votes)) {
      if (votes.some((v) => now - v.at < VOTE_MS)) continue
      delete s.votes[id]
      this.touch()
    }

    // Everyone else left for good, so there is nobody to wait for.
    if (s.seats.length < 2 && s.phase !== 'lobby' && s.phase !== 'podium') {
      this.say('info', 'Everyone else left')
      return this.backToLobby(now)
    }
    if (s.phase === 'choosing' || s.phase === 'drawing') {
      const drawer = this.seat(s.drawerId)
      if (!drawer || (drawer.awaySince !== null && now - drawer.awaySince > DRAWER_AWAY_MS)) return this.drawerGone(now)
    }
    if (s.phase === 'drawing') {
      this.revealHints(now)
      this.endIfEveryoneGuessed(now)
      const isIdle = s.isPublic && s.drawSeq === 0 && s.phaseMs - (s.deadline - now) > Math.min(DRAWER_IDLE_MS, s.phaseMs / 2)
      if (s.phase === 'drawing' && isIdle) return this.endTurn('idle', now)
    }
    if (s.phase === 'lobby' || now < s.deadline) return
    if (s.phase === 'choosing') this.startDrawing(randomInt(s.choices.length), now)
    else if (s.phase === 'drawing') this.endTurn('time', now)
    else if (s.phase === 'reveal') this.nextTurn(now)
    else if (s.phase === 'paused') this.finishMatch(now)
    else if (s.phase === 'podium') this.backToLobby(now)
  }
  private lastTick = 0

  private enter(phase: Phase, ms: number, now: number): void {
    this.state.phase = phase
    this.state.phaseMs = ms
    this.state.deadline = now + ms
    this.touch()
  }

  private startMatch(now: number): void {
    const s = this.state
    for (const seat of s.seats) seat.score = seat.gained = 0
    s.round = 1
    s.drawn = []
    s.matchStartedAt = now
    this.nextTurn(now)
  }

  /** Someone is back or new: a paused game goes on, a waiting public room starts. */
  private continueIfPossible(now: number): void {
    if (this.players.size < 2) return
    if (this.state.phase === 'paused') this.nextTurn(now)
    else if (this.state.phase === 'lobby' && this.state.isPublic) this.startMatch(now)
  }

  private nextTurn(now: number): void {
    const s = this.state
    s.turnEnd = null
    this.clearTurn()
    if (this.players.size < 2) return this.enter('paused', PAUSE_MS, now)
    // Everyone present draws once per round. People who arrive or come back late still get their turn.
    let drawer = s.seats.find((x) => this.players.has(x.id) && !s.drawn.includes(x.id))
    if (!drawer) {
      if (s.round >= s.settings.rounds) return this.finishMatch(now)
      s.round++
      s.drawn = []
      drawer = s.seats.find((x) => this.players.has(x.id))!
    }
    s.turn++
    s.drawn.push(drawer.id)
    s.drawerId = drawer.id
    s.choices = this.pickWords()
    this.enter('choosing', CHOOSE_MS, now)
  }

  private clearTurn(): void {
    const s = this.state
    for (const seat of s.seats) {
      seat.guessed = seat.reacted = false
      seat.gained = 0
      seat.found = []
    }
    s.word = ''
    s.choices = []
    s.revealed = []
    s.actions = []
    s.drawSeq = 0
    s.drawerId = null
    this.drawnNumbers = 0
  }

  private pickWords(): string[] {
    const s = this.state
    // Combination mode joins two words with a plus, so there no word may have its own.
    const custom = parseCustomWords(s.settings.customWords).filter((w) => s.settings.mode !== 'combination' || !w.includes('+'))
    const only = s.settings.customOnly && custom.length >= MIN_CUSTOM_ONLY_WORDS
    const listed = this.effects.words(s.settings.language)
    const isEnglish = s.settings.language === 'en'
    const hard = s.settings.hardOnly && isEnglish ? listed.filter((w) => HARD_WORDS.has(w)) : []
    const level = hard.length > 0 ? hard : isEnglish ? everydayWords(listed) : listed
    const all = only ? custom : [...new Set([...custom, ...level])]
    const perChoice = s.settings.mode === 'combination' ? 2 : 1
    const needed = s.settings.wordCount * perChoice
    let pool = all.filter((w) => !s.usedWords.includes(w))
    if (pool.length < needed) {
      s.usedWords = []
      pool = all
    }
    const picked: string[] = []
    for (let i = 0; i < needed && pool.length > 0; i++) picked.push(...pool.splice(randomInt(pool.length), 1))
    // Kept from game to game: a second game with friends brings new words.
    s.usedWords = [...s.usedWords, ...picked].slice(-USED_WORDS_KEPT)
    if (perChoice === 1) return picked
    return Array.from({ length: s.settings.wordCount }, (_, i) => `${picked[i * 2]}+${picked[i * 2 + 1]}`)
  }

  private wordParts(): string[] {
    const { word, settings } = this.state
    return (settings.mode === 'combination' ? word.split('+') : [word]).map(normalize)
  }

  private startDrawing(choice: number, now: number): void {
    const s = this.state
    s.word = s.choices[choice]!
    s.choices = []
    this.say('drawing', `${this.seat(s.drawerId)?.name ?? ''} is drawing now!`)
    this.enter('drawing', s.settings.drawSeconds * SECOND, now)
  }

  /** Hints are spread evenly over the turn. At least one letter always stays hidden. */
  private revealHints(now: number): void {
    const s = this.state
    if (s.settings.mode === 'hidden') return
    const letters = charactersOf(s.word).flatMap((c, i) => (isLetter(c) ? [i] : []))
    const total = Math.min(s.settings.hints, letters.length - 1)
    const passed = 1 - (s.deadline - now) / s.phaseMs
    const due = Math.min(total, Math.floor(passed * (total + 1)))
    if (s.revealed.length >= due) return
    const hidden = letters.filter((i) => !s.revealed.includes(i))
    s.revealed.push(hidden[randomInt(hidden.length)]!)
    this.touch()
  }

  private endIfEveryoneGuessed(now: number): void {
    const s = this.state
    if (s.phase !== 'drawing') return
    const guessers = s.seats.filter((x) => x.id !== s.drawerId)
    const waiting = guessers.some((x) => !x.guessed && (x.awaySince === null || now - x.awaySince < GUESSER_AWAY_MS))
    if (!waiting && guessers.some((x) => x.guessed)) this.endTurn('all', now)
  }

  private drawerGone(now: number): void {
    if (this.state.phase === 'drawing') this.endTurn('left', now)
    else this.nextTurn(now)
  }

  private endTurn(why: TurnEnd, now: number): void {
    const s = this.state
    const guessers = s.seats.filter((x) => x.id !== s.drawerId && (x.guessed || x.awaySince === null))
    const drawer = this.seat(s.drawerId)
    if (drawer && guessers.length > 0) {
      const total = guessers.reduce((sum, x) => sum + x.gained, 0)
      drawer.gained = Math.round((total / guessers.length) * 0.08) * 10
    }
    for (const seat of s.seats) seat.score += seat.gained
    s.turnEnd = why
    if (why === 'idle') this.say('info', `${drawer?.name ?? ''} drew nothing, so the turn was skipped`)
    if (why === 'skipped') this.say('info', 'The host skipped this turn')
    this.say('word', `The word was '${wordText(s.word, s.settings.mode)}'`)
    this.enter('reveal', REVEAL_MS, now)
  }

  private finishMatch(now: number): void {
    const s = this.state
    this.clearTurn()
    s.turnEnd = null
    const ranked = [...s.seats].sort((a, b) => b.score - a.score)
    if (ranked.some((x) => x.score > 0)) {
      this.effects.matchFinished({
        roomCode: s.code, isPublic: s.isPublic, language: s.settings.language, mode: s.settings.mode,
        rounds: s.settings.rounds, drawSeconds: s.settings.drawSeconds, startedAt: s.matchStartedAt,
        players: ranked.map(({ name, score }) => ({ name, score })),
      })
      this.enter('podium', PODIUM_MS, now)
      s.results = ranked.map(({ id, name, avatar, score }) => ({ id, name, avatar, score }))
    } else this.backToLobby(now)
  }

  private backToLobby(now: number): void {
    const s = this.state
    this.clearTurn()
    s.phase = 'lobby'
    s.results = null
    s.round = 0
    s.phaseMs = 0
    for (const seat of s.seats) seat.score = 0
    this.touch()
    this.continueIfPossible(now)
  }

  // ---------------------------------------------------------------- what each player sees

  /** Everything changes through here: tells the players and marks the room for saving. */
  private touch(): void {
    this.effects.changed()
    if (this.viewQueued) return
    this.viewQueued = true
    queueMicrotask(() => {
      this.viewQueued = false
      const now = Date.now()
      for (const seat of this.state.seats) {
        this.players.get(seat.id)?.send({ t: 'view', view: this.viewFor(seat, now) })
      }
    })
  }

  private broadcast(message: ServerMessage, exceptId?: string): void {
    for (const [id, player] of this.players) if (id !== exceptId) player.send(message)
  }

  private knowsWord(seat: Seat): boolean {
    return seat.id === this.state.drawerId || seat.guessed || this.state.phase === 'reveal'
  }

  private viewFor(seat: Seat, now: number): View {
    const s = this.state
    const knows = s.word !== '' && this.knowsWord(seat)
    // Combination mode: the word this player already has is shown in its blanks.
    const plus = s.settings.mode === 'combination' ? charactersOf(s.word).indexOf('+') : -1
    const isFound = (i: number): boolean => plus > 0 && seat.found.includes(i < plus ? 0 : 1)
    const hint = charactersOf(s.word).map((c, i) => (!isLetter(c) || s.revealed.includes(i) || isFound(i) ? c : '_'))
    return {
      code: s.code, isPublic: s.isPublic, phase: s.phase, me: seat.id, hostId: s.hostId,
      settings: seat.id === s.hostId || !s.settings.customWords ? s.settings : { ...s.settings, customWords: '' },
      round: s.round, turn: s.turn, drawerId: s.drawerId,
      remainMs: s.phase === 'lobby' ? 0 : Math.min(LONGEST_TIMER_MS, Math.max(0, s.deadline - now)),
      totalMs: s.phaseMs,
      word: knows ? s.word : null,
      hint: s.word && s.settings.mode !== 'hidden' ? hint : null,
      choices: s.phase === 'choosing' && seat.id === s.drawerId ? s.choices : null,
      turnEnd: s.turnEnd, reacted: seat.reacted,
      votes: Object.fromEntries(s.seats.flatMap((x) => {
        const votes = this.openVotes(x.id, now)
        return votes.length > 0 ? [[x.id, votes.some((v) => v.from === seat.id)]] : []
      })),
      players: s.seats.map((x) => ({
        id: x.id, name: x.name, avatar: x.avatar, score: x.score, gained: x.gained,
        guessed: x.guessed, online: this.players.has(x.id),
      })),
      results: s.phase === 'podium' ? s.results ?? null : null,
    }
  }

  private canSee(seat: Seat, line: StoredLine): boolean {
    if (line.to === 'all' || line.to === seat.id) return true
    return line.to === 'inside' && (line.turn < this.state.turn || this.knowsWord(seat))
  }

  private addLine(line: Omit<ChatLine, 'id'>, to: StoredLine['to']): void {
    const s = this.state
    const stored: StoredLine = { ...line, id: ++s.lineId, to, turn: s.turn }
    s.chat.push(stored)
    if (s.chat.length > CHAT_KEPT) s.chat.shift()
    this.effects.changed()
    for (const seat of s.seats) {
      if (this.canSee(seat, stored)) this.players.get(seat.id)?.send({ t: 'chat', line: publicLine(stored) })
    }
  }

  private say(kind: ChatLine['kind'], text: string): void {
    this.addLine({ kind, from: null, name: '', text, inside: false }, 'all')
  }

  private tell(seat: Seat, kind: ChatLine['kind'], text: string): void {
    this.addLine({ kind, from: null, name: '', text, inside: false }, seat.id)
  }
}

function publicLine({ to, turn, ...line }: StoredLine): ChatLine {
  return line
}

function cleanAvatar(avatar: unknown): Avatar {
  return AVATAR_PARTS.map((count, i) => {
    const part = Array.isArray(avatar) ? avatar[i] : 0
    return Number.isInteger(part) && part >= 0 && part < count ? part : 0
  }) as Avatar
}

