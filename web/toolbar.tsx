import type { JSX } from 'preact'
import { BRUSH_SIZES, OP, PALETTE } from '../shared/protocol.ts'
import { Icon } from './icons.tsx'
import type { Connection } from './net.ts'
import { preferences } from './storage.ts'
import { color, otherColor, pickColor, size, swapColors, tool } from './tools.ts'

export function Toolbar({ connection }: { connection: Connection }): JSX.Element {
  const { keys } = preferences.value
  const hint = (label: string, key: string): string => `${label} (${key.toUpperCase()})`
  return (
    <div class="toolbar" role="toolbar" aria-label="Drawing tools">
      <button class="swatches" title={hint('Swap colours', keys.swap)} aria-label="Swap colours" onClick={swapColors}>
        <i style={{ background: PALETTE[otherColor.value] }} />
        <i style={{ background: PALETTE[color.value] }} />
      </button>
      <div class="palette">
        {PALETTE.map((hex, i) => (
          <button
            key={hex}
            class={i === color.value ? 'on' : ''}
            style={{ background: hex }}
            aria-label={`Colour ${i + 1}`}
            aria-pressed={i === color.value}
            title="Right click: second colour"
            onClick={() => pickColor(i)}
            onContextMenu={(event) => {
              event.preventDefault()
              otherColor.value = i
            }}
          />
        ))}
      </div>
      <div class="tools">
        <button class={tool.value === 'brush' ? 'on' : ''} title={hint('Brush', keys.brush)} aria-label="Brush" onClick={() => (tool.value = 'brush')}><Icon name="brush" /><kbd>{keys.brush}</kbd></button>
        <button class={tool.value === 'fill' ? 'on' : ''} title={hint('Fill', keys.fill)} aria-label="Fill" onClick={() => (tool.value = 'fill')}><Icon name="fill" /><kbd>{keys.fill}</kbd></button>
        {BRUSH_SIZES.map((s, i) => (
          <button
            key={s}
            class={tool.value === 'brush' && size.value === s ? 'on' : ''}
            aria-label={`Brush size ${i + 1}`}
            onClick={() => {
              size.value = s
              tool.value = 'brush'
            }}
          >
            <i class="dot" style={{ width: `${5 + i * 5}px`, height: `${5 + i * 5}px` }} />
          </button>
        ))}
        <button title={hint('Undo', keys.undo)} aria-label="Undo" onClick={() => connection.draw([OP.undo])}><Icon name="undo" /><kbd>{keys.undo}</kbd></button>
        <button title={hint('Clear', keys.clear)} aria-label="Clear" onClick={() => connection.draw([OP.clear])}><Icon name="clear" /><kbd>{keys.clear}</kbd></button>
      </div>
    </div>
  )
}
