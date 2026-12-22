import type { JSX } from 'preact'
import { useRef, useState } from 'preact/hooks'
import { BRUSH_SIZES, COLOR_NAMES, OP, PALETTE } from '../shared/protocol.ts'
import { Icon } from './icons.tsx'
import type { Connection } from './net.ts'
import { preferences } from './storage.ts'
import { color, otherColor, pickColor, size, swapColors, tool } from './tools.ts'

/**
 * Colours are small on a phone, so the finger does not have to be exact: press anywhere on the
 * palette and slide. The colour under the finger shows in a big drop above it.
 */
function Palette(): JSX.Element {
  const [drop, setDrop] = useState<{ x: number; color: number } | null>(null)
  const before = useRef(color.value)
  function pick(event: PointerEvent): void {
    const box = event.currentTarget as HTMLElement
    const { left, top, right, bottom } = box.getBoundingClientRect()
    const x = Math.max(left + 4, Math.min(right - 4, event.clientX))
    const y = Math.max(top + 4, Math.min(bottom - 4, event.clientY))
    const index = Array.from(box.querySelectorAll('button')).findIndex((button) => {
      const cell = button.getBoundingClientRect()
      return x >= cell.left && x < cell.right && y >= cell.top && y < cell.bottom
    })
    if (index < 0) return
    if (event.buttons === 2) otherColor.value = index
    else {
      // However many colours the slide passes, the second colour is the one in use before it.
      color.value = index
      if (index !== before.current) otherColor.value = before.current
    }
    if (event.pointerType === 'touch') setDrop({ x: x - left, color: index })
  }
  return (
    <div
      class="palette-area"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        before.current = color.value
        pick(event)
      }}
      onPointerMove={(event) => event.buttons > 0 && pick(event)}
      onPointerUp={() => setDrop(null)}
      onPointerCancel={() => setDrop(null)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div class="palette">
        {PALETTE.map((hex, i) => (
          <button
            key={hex}
            class={i === color.value ? 'on' : ''}
            style={{ background: hex }}
            aria-label={COLOR_NAMES[i]}
            aria-pressed={i === color.value}
            title={`${COLOR_NAMES[i]}. Right click: second colour`}
            onClick={() => pickColor(i)}
          />
        ))}
      </div>
      {drop && <i class="drop" style={{ left: `${drop.x}px`, background: PALETTE[drop.color] }} />}
    </div>
  )
}

export function Toolbar({ connection }: { connection: Connection }): JSX.Element {
  const { keys } = preferences.value
  const hint = (label: string, key: string): string => `${label} (${key.toUpperCase()})`
  return (
    <div class="toolbar" role="toolbar" aria-label="Drawing tools">
      <button class="swatches" title={hint('Swap colours', keys.swap)} aria-label="Swap colours" onClick={swapColors}>
        <i style={{ background: PALETTE[otherColor.value] }} />
        <i style={{ background: PALETTE[color.value] }} />
      </button>
      <Palette />
      <div class="tools">
        <button class={tool.value === 'brush' ? 'on' : ''} title={hint('Brush', keys.brush)} aria-label="Brush" onClick={() => (tool.value = 'brush')}><Icon name="brush" /><kbd>{keys.brush}</kbd></button>
        <button class={tool.value === 'fill' ? 'on' : ''} title={hint('Fill', keys.fill)} aria-label="Fill" onClick={() => (tool.value = 'fill')}><Icon name="fill" /><kbd>{keys.fill}</kbd></button>
        {BRUSH_SIZES.map((s, i) => (
          <button
            key={s}
            class={`size-${i + 1}${tool.value === 'brush' && size.value === s ? ' on' : ''}`}
            title={`Brush size ${i + 1}`}
            aria-label={`Brush size ${i + 1}`}
            onClick={() => {
              size.value = s
              tool.value = 'brush'
            }}
          >
            <i class="dot" style={{ width: `${5 + i * 5}px`, height: `${5 + i * 5}px` }} />
          </button>
        ))}
        <button title={hint('Undo', keys.undo)} aria-label="Undo" onClick={() => connection.undo()}><Icon name="undo" /><kbd>{keys.undo}</kbd></button>
        <button class="redo" title={hint('Redo', keys.redo)} aria-label="Redo" onClick={() => connection.redo()}><Icon name="redo" /><kbd>{keys.redo}</kbd></button>
        <button title={hint('Clear', keys.clear)} aria-label="Clear" onClick={() => connection.draw([OP.clear])}><Icon name="clear" /><kbd>{keys.clear}</kbd></button>
      </div>
    </div>
  )
}
