import { signal } from '@preact/signals'
import { BLACK, BRUSH_SIZES } from '../shared/protocol.ts'

export const tool = signal<'brush' | 'fill'>('brush')
export const color = signal(BLACK)
export const otherColor = signal(0)
export const size = signal<number>(BRUSH_SIZES[1])

export function pickColor(next: number): void {
  if (next === color.value) return
  otherColor.value = color.value
  color.value = next
}

export function swapColors(): void {
  const current = color.value
  color.value = otherColor.value
  otherColor.value = current
}

export function stepSize(by: 1 | -1): void {
  const at = BRUSH_SIZES.indexOf(size.value as (typeof BRUSH_SIZES)[number])
  size.value = BRUSH_SIZES[Math.max(0, Math.min(BRUSH_SIZES.length - 1, at + by))]!
}

/** What the player is typing, shown faintly in the blanks above the drawing. */
export const draft = signal('')
