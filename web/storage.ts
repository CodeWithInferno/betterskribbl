import { signal } from '@preact/signals'
import type { Drawing } from './net.ts'
import { AVATAR_PARTS, type Avatar, type Language, type Settings } from '../shared/protocol.ts'

export const KEY_ACTIONS = {
  brush: 'Brush', fill: 'Fill', undo: 'Undo', redo: 'Redo', clear: 'Clear', swap: 'Swap last two colours',
  smaller: 'Smaller brush', bigger: 'Bigger brush', chat: 'Jump to chat',
} as const
export type KeyAction = keyof typeof KEY_ACTIONS

export type Preferences = {
  name: string
  avatar: Avatar
  language: Language
  volume: number
  keys: Record<KeyAction, string>
  /** Pens that report pressure draw thicker when pressed harder. */
  pressure: boolean
  guessBoxAt: 'bottom' | 'top'
  /** On phones: show new messages over the drawing while typing. */
  chatOverDrawing: boolean
  hideSwears: boolean
  /** What the last private room was set to, own words included: the next one starts with it. */
  lobby: Partial<Settings>
}

export const DEFAULT_KEYS: Record<KeyAction, string> = {
  brush: 'b', fill: 'f', undo: 'u', redo: 'y', clear: 'c', swap: 's', smaller: '[', bigger: ']', chat: 't',
}

const defaults: Preferences = {
  name: '',
  avatar: AVATAR_PARTS.map((n) => Math.floor(Math.random() * n)) as Avatar,
  language: 'en',
  volume: 60,
  keys: DEFAULT_KEYS,
  pressure: true,
  guessBoxAt: 'bottom',
  chatOverDrawing: true,
  hideSwears: true,
  lobby: {},
}

/** Private browsing may refuse storage; the game must still work. */
function read(store: () => Storage, key: string): string | null {
  try {
    return store().getItem(key)
  } catch {
    return null
  }
}
function write(store: () => Storage, key: string, value: string): void {
  try {
    store().setItem(key, value)
  } catch {
    // Not remembered, still playable.
  }
}

function load(): Preferences {
  try {
    const saved = JSON.parse(read(() => localStorage, 'preferences') ?? '{}') as Record<string, unknown>
    // Only what still has the right shape: an older page, or a curious player, may have written anything.
    const good = Object.fromEntries(Object.entries(saved).filter(([key, value]) => value !== null && typeof value === typeof defaults[key as keyof Preferences])) as Partial<Preferences>
    const looks = Array.isArray(good.avatar) ? good.avatar : []
    return {
      ...defaults,
      ...good,
      avatar: AVATAR_PARTS.map((count, i) => (Number.isInteger(looks[i]) && looks[i]! >= 0 && looks[i]! < count ? looks[i] : defaults.avatar[i])) as Avatar,
      keys: { ...defaults.keys, ...Object.fromEntries(Object.entries(good.keys ?? {}).filter(([key, value]) => key in defaults.keys && typeof value === 'string')) },
    }
  } catch {
    return defaults
  }
}

export const preferences = signal<Preferences>(load())

export function setPreferences(patch: Partial<Preferences>): void {
  preferences.value = { ...preferences.value, ...patch }
  write(() => localStorage, 'preferences', JSON.stringify(preferences.value))
}
if (!read(() => localStorage, 'preferences')) setPreferences({})

/**
 * The seat token gives a player their place back. This tab's own copy is certain ("firm"). The
 * copy shared by the whole browser covers a closed tab, and is only used if nobody sits there.
 */
export function readSeat(code: string): { seat: string | null; firm: boolean } {
  const own = read(() => sessionStorage, `seat:${code}`)
  return own ? { seat: own, firm: true } : { seat: read(() => localStorage, `seat:${code}`), firm: false }
}

export function saveSeat(code: string, seat: string): void {
  write(() => sessionStorage, `seat:${code}`, seat)
  write(() => localStorage, `seat:${code}`, seat)
  // Keep only the last few rooms.
  try {
    const recent = [code, ...JSON.parse(read(() => localStorage, 'rooms') ?? '[]').filter((c: string) => c !== code)]
    for (const old of recent.slice(10)) localStorage.removeItem(`seat:${old}`)
    localStorage.setItem('rooms', JSON.stringify(recent.slice(0, 10)))
  } catch {
    // Nothing to tidy.
  }
}

// The browser remembers one seat per room, the latest. When the tab that had it leaves, a tab still
// sitting in the room puts its own back, so closing that one is safe again.
window.addEventListener('storage', ({ key, newValue }) => {
  const own = key?.startsWith('seat:') && newValue === null ? read(() => sessionStorage, key) : null
  if (own) write(() => localStorage, key!, own)
})

/** The gallery survives a refresh. Storage is small: when it is full, the oldest drawings go first. */
export function keepDrawings(code: string, drawings: readonly Drawing[]): void {
  for (let list = drawings; list.length > 0; list = list.slice(Math.ceil(list.length / 4))) {
    try {
      sessionStorage.setItem('drawings', JSON.stringify({ code, list }))
      return
    } catch {
      // Too big, or no storage at all.
    }
  }
}

export function readDrawings(code: string): Drawing[] {
  try {
    const saved = JSON.parse(read(() => sessionStorage, 'drawings') ?? '{}') as { code?: string; list?: Drawing[] }
    return saved.code === code && saved.list ? saved.list : []
  } catch {
    return []
  }
}

/** The room this tab came out of last, so "Play" does not lead straight back into it. */
export const roomLeft = signal<string | null>(null)

export function forgetSeat(code: string): void {
  try {
    // Another tab may have a seat of its own in this room, and its token must stay.
    const own = sessionStorage.getItem(`seat:${code}`)
    if (!own || own === localStorage.getItem(`seat:${code}`)) localStorage.removeItem(`seat:${code}`)
    sessionStorage.removeItem(`seat:${code}`)
  } catch {
    // Nothing stored.
  }
}
