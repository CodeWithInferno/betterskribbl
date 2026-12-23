/** Everything the browser and the server must agree on. */

export const WIDTH = 1600
export const HEIGHT = 1200
export const BRUSH_SIZES = [8, 20, 40, 64, 96] as const

/** A pixel is an index into this list. Append only: saved drawings refer to positions. */
export const PALETTE = [
  '#ffffff', '#c1c1c1', '#ef130b', '#ff7100', '#ffe400', '#00cc00', '#00ff91',
  '#00b2ff', '#231fd3', '#a300ba', '#df69a7', '#ffac8e', '#a0522d', '#f6d2b0',
  '#000000', '#505050', '#740b07', '#c23800', '#e8a200', '#004619', '#00785d',
  '#00569e', '#0e0865', '#550069', '#873554', '#cc774d', '#63300d', '#8d5b3a',
] as const
export const BLACK = 14
export const COLOR_NAMES = [
  'White', 'Light grey', 'Red', 'Orange', 'Yellow', 'Green', 'Mint',
  'Sky blue', 'Blue', 'Purple', 'Pink', 'Peach', 'Brown', 'Cream',
  'Black', 'Dark grey', 'Dark red', 'Burnt orange', 'Gold', 'Dark green', 'Teal',
  'Dark blue', 'Navy', 'Dark purple', 'Plum', 'Tan', 'Dark brown', 'Light brown',
] as const

export type Avatar = [color: number, eyes: number, mouth: number, hat: number]
/** How many of each `web/avatar.tsx` can draw. Only ever goes up: saved looks refer to positions. */
export const AVATAR_PARTS: Avatar = [54, 90, 91, 72]

export const LANGUAGES = {
  en: 'English', bg: 'Български', cs: 'Čeština', da: 'Dansk', de: 'Deutsch', el: 'Ελληνικά',
  es: 'Español', et: 'Eesti', fi: 'Suomi', fr: 'Français', he: 'עברית', hi: 'हिन्दी', hu: 'Magyar',
  it: 'Italiano', ja: '日本語', ko: '한국어', lv: 'Latviešu', mk: 'Македонски', nl: 'Nederlands',
  no: 'Norsk', pl: 'Polski', pt: 'Português', ro: 'Română', ru: 'Русский', sk: 'Slovenčina',
  sr: 'Српски', sv: 'Svenska', tl: 'Tagalog', tr: 'Türkçe',
} as const
export type Language = keyof typeof LANGUAGES

export const MODES = {
  normal: 'Normal',
  hidden: 'Hidden: no letter count, no hints',
  combination: 'Combination: two words at once',
} as const
export type Mode = keyof typeof MODES

export type Settings = {
  language: Language
  mode: Mode
  maxPlayers: number
  drawSeconds: number
  rounds: number
  wordCount: number
  hints: number
  customWords: string
  customOnly: boolean
  /** Only the hard words; there is a list of those for English. */
  hardOnly: boolean
}

export const SETTING_CHOICES = {
  maxPlayers: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  drawSeconds: [15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 150, 180, 210, 240],
  rounds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  wordCount: [1, 2, 3, 4, 5],
  hints: [0, 1, 2, 3, 4, 5],
} as const
export const MAX_CUSTOM_WORDS_LENGTH = 20_000
export const MIN_CUSTOM_ONLY_WORDS = 10
export const MAX_WORD_LENGTH = 32
/** Public rooms: a drawer who has drawn nothing by now is skipped. */
export const DRAWER_IDLE_MS = 25_000

export const DEFAULT_SETTINGS: Settings = {
  language: 'en', mode: 'normal', maxPlayers: 8, drawSeconds: 80, rounds: 3,
  wordCount: 3, hints: 2, customWords: '', customOnly: false, hardOnly: false,
}

export function parseCustomWords(text: string): string[] {
  const words = text.split(/[,\n]/).map((w) => w.trim().replace(/\s+/g, ' '))
  // Guessing ignores case and most punctuation, so "Cat" and "cat" are one word and "???" is none.
  const usable = words.filter((w) => w.length <= MAX_WORD_LENGTH && /[^\s'’.!?\-_]/.test(w))
  return [...new Map(usable.reverse().map((w) => [w.toLowerCase(), w])).values()].reverse()
}

/** Combination mode joins its two words with a plus. Elsewhere a plus belongs to the word, as in "C++". */
export function wordText(word: string, mode: Mode): string {
  return mode === 'combination' ? word.replace('+', ' + ') : word
}

export type Phase = 'lobby' | 'choosing' | 'drawing' | 'reveal' | 'paused' | 'podium'
export type TurnEnd = 'time' | 'all' | 'left' | 'idle' | 'skipped'

export type PlayerView = {
  id: string
  name: string
  avatar: Avatar
  score: number
  gained: number
  guessed: boolean
  online: boolean
}

/** How a game ended. Kept apart from the players, who may leave while it is on show. */
export type Result = Pick<PlayerView, 'id' | 'name' | 'avatar' | 'score'>

export type ChatLine = {
  id: number
  kind: 'text' | 'drawing' | 'word' | 'guessed' | 'close' | 'join' | 'leave' | 'info' | 'like' | 'dislike'
  /** Set for `text`: who said it. */
  from: string | null
  name: string
  text: string
  /** True when only people who already know the word can see it. */
  inside: boolean
  /** A vote to kick this player is open: others can join it from the message. */
  vote?: string
}

export type View = {
  code: string
  isPublic: boolean
  phase: Phase
  settings: Settings
  me: string
  hostId: string | null
  round: number
  turn: number
  drawerId: string | null
  remainMs: number
  totalMs: number
  /** The word, for those allowed to see it. */
  word: string | null
  /** One entry per character: the letter when shown, '_' when not. Null in hidden mode. */
  hint: string[] | null
  choices: string[] | null
  turnEnd: TurnEnd | null
  reacted: boolean
  /** Players with an open vote to kick them, and whether I have voted already. */
  votes: Record<string, boolean>
  players: PlayerView[]
  /** Best first, only while the podium is shown. */
  results: Result[] | null
}

export type ReportReason = 'chat' | 'spam' | 'drawing' | 'name' | 'cheating'

export type ClientMessage =
  /** `firm` = this tab already owned the seat, so take it back even if it still looks connected. */
  | { t: 'join'; code: string; seat: string | null; firm: boolean; name: string; avatar: Avatar; knocks: number }
  | { t: 'leave' }
  | { t: 'ping' }
  | { t: 'settings'; patch: Partial<Settings> }
  | { t: 'start' }
  /** Host only, during a game. */
  | { t: 'skip' }
  | { t: 'stop' }
  | { t: 'host'; id: string }
  | { t: 'choose'; index: number }
  | { t: 'draw'; turn: number; n: number; ops: Op[] }
  | { t: 'chat'; id: number; turn: number; text: string }
  | { t: 'react'; like: boolean }
  | { t: 'kick'; id: string; ban: boolean }
  | { t: 'report'; id: string; reason: ReportReason }

export type JoinRefusal = 'gone' | 'full' | 'banned'

export type ServerMessage =
  /** Everything needed to rebuild the screen from nothing. Sent on every (re)connect. */
  | { t: 'state'; seat: string; view: View; actions: Action[]; drawSeq: number; chat: ChatLine[] }
  | { t: 'view'; view: View }
  | { t: 'draw'; turn: number; ops: Op[] }
  | { t: 'chat'; line: ChatLine }
  | { t: 'ack'; id: number }
  | { t: 'pong' }
  | { t: 'refused'; reason: JoinRefusal }
  | { t: 'kicked' }
  | { t: 'replaced' }
  /** The room is safe but this server cannot serve it this second. Ask again shortly.
   * `soon` = another server has it, and the next connection may well reach that one: knock at once. */
  | { t: 'retry'; soon: boolean }

const segmenter = new Intl.Segmenter()
/** Characters as people count them: "é" and "कि" are one each. Blanks and hints use these. */
export function charactersOf(text: string): string[] {
  return Array.from(segmenter.segment(text), (part) => part.segment)
}

/** Drawing on the wire. First number is the kind, see OP. */
export type Op = number[]
/** `pressed` is `points` from a pen: x, y and line width for each. */
export const OP = { begin: 0, points: 1, end: 2, fill: 3, undo: 4, clear: 5, pressed: 6 } as const

export type Stroke = { k: 'stroke'; color: number; size: number; points: number[]; widths?: number[]; done: boolean }
export type Action = Stroke | { k: 'fill'; color: number; x: number; y: number } | { k: 'clear' }

/** The one place that says what an op does to the list of actions. Server and browsers share it. */
export function applyOp(actions: Action[], op: Op): void {
  const last = actions.at(-1)
  if (op[0] === OP.points) {
    if (last?.k === 'stroke' && !last.done) for (let i = 1; i < op.length; i++) last.points.push(op[i]!)
    return
  }
  if (op[0] === OP.pressed) {
    if (last?.k !== 'stroke' || last.done) return
    last.widths ??= last.points.filter((_, i) => i % 2 === 0).map(() => op[3]!)
    for (let i = 1; i < op.length; i += 3) {
      last.points.push(op[i]!, op[i + 1]!)
      last.widths.push(op[i + 2]!)
    }
    return
  }
  if (last?.k === 'stroke') last.done = true
  if (op[0] === OP.begin) {
    actions.push({ k: 'stroke', color: op[1]!, size: op[2]!, points: [op[3]!, op[4]!], done: false })
  } else if (op[0] === OP.fill) {
    actions.push({ k: 'fill', color: op[1]!, x: op[2]!, y: op[3]! })
  } else if (op[0] === OP.undo) {
    actions.pop()
  } else if (op[0] === OP.clear && last && last.k !== 'clear') {
    actions.push({ k: 'clear' })
  }
}
