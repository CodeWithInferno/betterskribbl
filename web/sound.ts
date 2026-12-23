import { preferences } from './storage.ts'

/** Hz, start and length in seconds, and the Hz it slides to: up for a pop, down for a sigh. */
type Note = [frequency: number, start: number, length: number, slideTo?: number]
const TUNES = {
  /** Drawing begins. */
  start: [[523, 0, 0.12], [784, 0.09, 0.12], [1047, 0.18, 0.28]],
  myTurn: [[659, 0, 0.12], [659, 0.13, 0.12], [988, 0.26, 0.3]],
  correct: [[784, 0, 0.12], [988, 0.07, 0.12], [1319, 0.14, 0.35]],
  /** Somebody else got it. */
  other: [[880, 0, 0.1], [1175, 0.06, 0.2]],
  /** The turn is over: somebody got it, or nobody. */
  endGood: [[659, 0, 0.13], [523, 0.1, 0.13], [659, 0.2, 0.13], [784, 0.3, 0.32]],
  endBad: [[392, 0, 0.22, 370], [349, 0.2, 0.22, 330], [311, 0.4, 0.5, 247]],
  win: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.14], [1047, 0.36, 0.2], [784, 0.5, 0.12], [1047, 0.6, 0.5]],
  join: [[330, 0, 0.12, 880]],
  leave: [[660, 0, 0.16, 220]],
  tick: [[1500, 0, 0.045]],
  tock: [[1100, 0, 0.045]],
} as const satisfies Record<string, readonly Note[]>

let context: AudioContext | null = null
/** Browsers only allow sound after the first touch or key. */
export function unlockSound(): void {
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
  } catch {
    context = null
  }
}

export function play(tune: keyof typeof TUNES): void {
  const volume = preferences.value.volume / 100
  if (!context || context.state !== 'running' || volume === 0 || document.hidden) return
  for (const [frequency, start, length, slideTo] of TUNES[tune] as readonly Note[]) {
    const at = context.currentTime + start
    // Like a wooden toy: a round tone, and a short bright knock on top.
    knock('triangle', frequency, slideTo, at, length, volume * 0.26)
    knock('sine', frequency * 3.9, slideTo && slideTo * 3.9, at, Math.min(0.06, length), volume * 0.09)
  }

  function knock(type: OscillatorType, from: number, to: number | undefined, at: number, length: number, loud: number): void {
    const tone = context!.createOscillator()
    const gain = context!.createGain()
    tone.type = type
    tone.frequency.setValueAtTime(from, at)
    if (to) tone.frequency.exponentialRampToValueAtTime(to, at + length * 0.8)
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(loud, at + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    tone.connect(gain).connect(context!.destination)
    tone.start(at)
    tone.stop(at + length + 0.02)
  }
}
