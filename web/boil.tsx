import { cloneElement, isValidElement, type ComponentChildren, type JSX } from 'preact'

/**
 * Everything drawn fidgets, as if somebody kept redrawing it: each drawing exists twice, with its
 * points in slightly different places, and one shared beat swaps the two. Only `d` changes, so it
 * is sharp at any size, and there is one timer for the whole page.
 */
const BEAT_MS = 200
type Frame = 0 | 1

export function startBeat(): void {
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  setInterval(() => {
    if (!document.hidden) document.documentElement.classList.toggle('beat', !calm.matches && !document.documentElement.classList.contains('beat'))
  }, BEAT_MS)
}

/** From -1 to 1. Depends only on the place, so lines that meet in a point still meet. */
function nudge(x: number, y: number, salt: number): number {
  const n = Math.sin(Math.round(x * 10) * 12.9898 + Math.round(y * 10) * 78.233 + salt * 37.719) * 43758.5453
  return (n - Math.floor(n)) * 2 - 1
}

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }

/** The same path with every point moved by at most `amp`. */
export function jitter(d: string, frame: Frame, amp: number): string {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g) ?? []
  const move = (x: number, y: number): string =>
    `${(x + nudge(x, y, frame * 2 + 1) * amp).toFixed(2)} ${(y + nudge(x, y, frame * 2 + 2) * amp).toFixed(2)}`
  let out = ''
  let command = ''
  let [x, y, startX, startY] = [0, 0, 0, 0]
  for (let i = 0; i < tokens.length;) {
    if (/[a-zA-Z]/.test(tokens[i]!)) command = tokens[i++]!
    const upper = command.toUpperCase()
    const isRelative = command !== upper
    if (upper === 'Z') {
      out += 'Z'
      ;[x, y] = [startX, startY]
      continue
    }
    const args = tokens.slice(i, (i += ARGS[upper]!)).map(Number)
    const [baseX, baseY] = isRelative ? [x, y] : [0, 0]
    if (upper === 'H') x = baseX + args[0]!
    else if (upper === 'V') y = baseY + args[0]!
    else {
      x = baseX + args.at(-2)!
      y = baseY + args.at(-1)!
    }
    if (upper === 'H' || upper === 'V') out += `L${move(x, y)}`
    else if (upper === 'A') out += `A${args.slice(0, 5).join(' ')} ${move(x, y)}`
    else {
      out += upper
      for (let k = 0; k < args.length; k += 2) out += `${move(baseX + args[k]!, baseY + args[k + 1]!)} `
    }
    if (upper === 'M') {
      ;[startX, startY] = [x, y]
      // More pairs after a move are lines.
      command = isRelative ? 'l' : 'L'
    }
  }
  return out
}

function redraw(node: ComponentChildren, frame: Frame, amp: number): ComponentChildren {
  if (Array.isArray(node)) return node.map((child) => redraw(child, frame, amp))
  if (!isValidElement(node)) return node
  const { d, children } = node.props as { d?: string; children?: ComponentChildren }
  return cloneElement(node, d ? { d: jitter(d, frame, amp) } : {}, redraw(children, frame, amp))
}

/** Parts never change, so each is redrawn once however many players wear it. */
const done = new WeakMap<object, [ComponentChildren, ComponentChildren]>()

/** Draws its paths twice, in turns. Inside an svg. `amp` is in the svg's own units. */
export function Boil({ amp, children }: { amp: number; children: JSX.Element }): JSX.Element {
  let frames = done.get(children)
  if (!frames) done.set(children, (frames = [redraw(children, 0, amp), redraw(children, 1, amp)]))
  return <><g class="beat-a">{frames[0]}</g><g class="beat-b">{frames[1]}</g></>
}

/**
 * Text whose letters do not stand still. Only plain Latin text is taken apart. In other scripts
 * letters join, lines break inside words or run from right to left, so there the text stays whole.
 */
export function Wiggle({ children }: { children: string }): JSX.Element {
  if (!/^[\x20-\x7e]*$/.test(children)) return <span class="wiggle-whole">{children}</span>
  return (
    <span class="wiggle">
      <span class="unseen">{children}</span>
      <span aria-hidden="true">
        {children.split(' ').map((word, w) => (
          <>{w > 0 && ' '}<span class="wiggle-word">{[...word].map((letter, i) => <i key={i} class={`w${(i + w) % 3}`}>{letter}</i>)}</span></>
        ))}
      </span>
    </span>
  )
}
