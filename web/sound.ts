import { preferences } from './storage.ts'

/** [frequency, start, length] in Hz and seconds. */
const TUNES = {
  correct: [[660, 0, 0.09], [880, 0.08, 0.16]],
  other: [[520, 0, 0.08]],
  turn: [[392, 0, 0.09], [523, 0.09, 0.14]],
  myTurn: [[523, 0, 0.09], [659, 0.09, 0.09], [784, 0.18, 0.2]],
  end: [[440, 0, 0.1], [330, 0.1, 0.18]],
  win: [[523, 0, 0.12], [659, 0.12, 0.12], [784, 0.24, 0.12], [1047, 0.36, 0.35]],
  join: [[587, 0, 0.06], [740, 0.06, 0.08]],
  leave: [[392, 0, 0.06], [294, 0.06, 0.1]],
  tick: [[1200, 0, 0.03]],
} as const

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
  for (const [frequency, start, length] of TUNES[tune]) {
    const at = context.currentTime + start
    const tone = context.createOscillator()
    const gain = context.createGain()
    tone.type = 'triangle'
    tone.frequency.value = frequency
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(volume * 0.25, at + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    tone.connect(gain).connect(context.destination)
    tone.start(at)
    tone.stop(at + length + 0.02)
  }
}
