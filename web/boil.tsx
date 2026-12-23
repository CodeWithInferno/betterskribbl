import { cloneElement, isValidElement, type ComponentChildren, type JSX } from 'preact'

/**
 * Every drawing looks sketched: its outline wavers and is thicker here and thinner there. It also
 * exists twice, a little different each time, and one shared beat swaps the two, as if somebody
 * kept redrawing it. Only `d` changes, so it is sharp at any size. Text and buttons stand still.
 */
const BEAT_MS = 200
type Frame = 0 | 1
type Point = [x: number, y: number]

export function startBeat(): void {
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  setInterval(() => {
    if (!document.hidden) document.documentElement.classList.toggle('beat', !calm.matches && !document.documentElement.classList.contains('beat'))
  }, BEAT_MS)
}

/** From -1 to 1, always the same for the same place. */
function random(x: number, y: number, salt: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + salt * 37.719) * 43758.5453
  return (n - Math.floor(n)) * 2 - 1
}

/** From -1 to 1, changing smoothly from place to place, so lines that meet in a point still meet. */
function drift(x: number, y: number, salt: number): number {
  const [left, top] = [Math.floor(x), Math.floor(y)]
  const ease = (t: number): number => t * t * (3 - 2 * t)
  const [u, v] = [ease(x - left), ease(y - top)]
  const row = (at: number): number => random(left, at, salt) * (1 - u) + random(left + 1, at, salt) * u
  return row(top) * (1 - v) + row(top + 1) * v
}

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Z: 0 }

/** A path as lists of points no more than `step` apart. Knows the commands in `ARGS`: draw without arcs. */
function trace(d: string, step: number): { points: Point[]; isClosed: boolean }[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)/g) ?? []
  const lines: { points: Point[]; isClosed: boolean }[] = []
  let command = ''
  let [x, y] = [0, 0]
  let handle: Point = [0, 0]
  const lineTo = (toX: number, toY: number): void => {
    const count = Math.max(1, Math.round(Math.hypot(toX - x, toY - y) / step))
    for (let i = 1; i <= count; i++) lines.at(-1)!.points.push([x + ((toX - x) * i) / count, y + ((toY - y) * i) / count])
    ;[x, y] = [toX, toY]
  }
  for (let i = 0; i < tokens.length;) {
    if (/[a-zA-Z]/.test(tokens[i]!)) command = tokens[i++]!
    const upper = command.toUpperCase()
    if (upper === 'Z') {
      const line = lines.at(-1)!
      const [startX, startY] = line.points[0]!
      lineTo(startX, startY)
      line.points.pop()
      line.isClosed = true
      continue
    }
    const args = tokens.slice(i, (i += ARGS[upper]!)).map(Number)
    const [baseX, baseY] = command === upper ? [0, 0] : [x, y]
    const at = (k: number): Point => [baseX + args[k]!, baseY + args[k + 1]!]
    if (upper === 'M') {
      ;[x, y] = at(0)
      lines.push({ points: [[x, y]], isClosed: false })
      // More pairs after a move are lines.
      command = command === 'm' ? 'l' : 'L'
    } else {
      // After "z" a line goes on from where the closed one began.
      if (lines.at(-1)!.isClosed) lines.push({ points: [[x, y]], isClosed: false })
      if (upper === 'H') lineTo(baseX + args[0]!, y)
      else if (upper === 'V') lineTo(x, baseY + args[0]!)
      else if (upper === 'L') lineTo(...at(0))
      else {
        const from: Point = [x, y]
        const a: Point = upper === 'C' ? at(0) : [2 * x - handle[0], 2 * y - handle[1]]
        const [b, to] = upper === 'C' ? [at(2), at(4)] : [at(0), at(2)]
        const length = Math.hypot(a[0] - x, a[1] - y) + Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(to[0] - b[0], to[1] - b[1])
        const count = Math.max(2, Math.round(length / step))
        for (let k = 1; k <= count; k++) {
          const t = k / count
          const mix = (n: 0 | 1): number => (1 - t) ** 3 * from[n] + 3 * (1 - t) ** 2 * t * a[n] + 3 * (1 - t) * t ** 2 * b[n] + t ** 3 * to[n]
          lines.at(-1)!.points.push([mix(0), mix(1)])
        }
        ;[x, y] = to
        handle = b
        continue
      }
    }
    handle = [x, y]
  }
  return lines
}

/**
 * The same path drawn by an unsteady hand, off by about `amp`. With `isInk` the line goes over
 * itself a second time, not quite in the same place: that makes it uneven.
 */
export function sketch(d: string, frame: Frame, amp: number, isInk: boolean): string {
  const [wide, fine] = [amp * 9, amp * 3]
  const lines = trace(d, amp * 2.6)
  const draw = (over: 0 | 1): string => lines.map(({ points, isClosed }) => {
    const moved = points.map(([x, y]) => [0, 10].map((axis) => {
      const steady = drift(x / wide, y / wide, axis + 1) * 0.9 + drift(x / fine, y / fine, axis + 2) * 0.55
      const shaking = drift(x / wide, y / wide, axis + 3 + frame) * 0.8 + drift(x / fine, y / fine, axis + 5 + frame) * 0.35
      const again = over * drift(x / (fine * 1.6), y / (fine * 1.6), axis + 7 + frame) * 0.95
      return ((axis ? y : x) + (steady + shaking + again) * amp).toFixed(2)
    }).join(' '))
    return `M${moved.join('L')}${isClosed ? 'Z' : ''}`
  }).join('')
  return isInk ? draw(0) + draw(1) : draw(0)
}

function redraw(node: ComponentChildren, frame: Frame, amp: number): ComponentChildren {
  if (Array.isArray(node)) return node.map((child) => redraw(child, frame, amp))
  if (!isValidElement(node)) return node
  const { d, children, stroke, fill, 'stroke-dasharray': dashes } = node.props as { d?: string; children?: ComponentChildren; stroke?: string; fill?: string; 'stroke-dasharray'?: string }
  // Without a stroke of its own it may inherit one: icons and the logo do.
  const isInk = !dashes && stroke !== 'none' && (stroke !== undefined || fill === undefined)
  return cloneElement(node, d ? { d: sketch(d, frame, amp, isInk) } : {}, redraw(children, frame, amp))
}

/** Drawings never change, so each is redrawn once however many players wear it. */
const done = new WeakMap<object, [ComponentChildren, ComponentChildren]>()

/** Draws its paths twice, in turns. Inside an svg. `amp` is in the svg's own units. `still` sketches without moving. */
export function Boil({ amp, still, children }: { amp: number; still?: boolean; children: JSX.Element }): JSX.Element {
  let frames = done.get(children)
  if (!frames) done.set(children, (frames = [redraw(children, 0, amp), still ? null : redraw(children, 1, amp)]))
  return still ? <g>{frames[0]}</g> : <><g class="beat-a">{frames[0]}</g><g class="beat-b">{frames[1]}</g></>
}
