import type { JSX } from 'preact'
import { Boil } from './boil.tsx'

/** Everything here is drawn as marker strokes. `boil.tsx` makes the hand unsteady. No arcs: it does not know them. */
const PATHS = {
  brush: 'M4 20c3 1 7 0 7-4 0-2-3-4-5-2s0 4-2 6zM10 14C13 9 17 5 20 3c1 1 1 2 0 3-2 3-5 6-9 9',
  fill: 'M5 11l8-8 8 9-9 8zM5 11c5 1 10 0 15 1M13 3c-3-3-5 0-3 3M4 15c-2 3-2 5 0 5s2-2 0-5z',
  undo: 'M9 4L4 9l6 5M4 9c8-1 15 0 15 6 0 4-4 5-8 5',
  redo: 'M15 4l5 5-6 5M20 9c-8-1-15 0-15 6 0 4 4 5 8 5',
  mute: 'M4 9h4l5-5v16l-5-5H4zM17 9l5 6M22 9l-5 6',
  save: 'M12 3c1 4 0 8 0 12M7 11l5 5 5-5M4 17c0 4 1 4 8 4s8 0 8-4',
  picture: 'M3 5c6-1 12-1 18 0 1 5 1 9 0 14-6 1-12 1-18 0-1-5-1-9 0-14zM4 17l5-6 4 4 3-3 4 5M16 8.500v.01',
  clear: 'M4 7c5-1 11-1 16 0M9 6c0-4 6-4 6 0M6 8l1 12c3 1 7 1 10 0l1-12M10 11v6M14 11v6',
  settings: 'M12 8.4c2 0 3.600 1.600 3.600 3.600S14 15.600 12 15.600 8.400 14 8.400 12 10 8.400 12 8.400zM10.500 2.500h3l.5 3 2.500 1 2.500-1.500 2 2.500-2 2.500.5 2.500 2.500 1-1 3-3-.3-2 2 .3 3-3.300.8-1.500-2.500h-2L7.500 21l-2.700-1.500.7-3L4 14.500l-3-.7.3-3 3-.8 1-2.300L4 5l2.500-1.800 2.500 1.600z',
  exit: 'M11 4C8 3 5 3 4 4c-1 5-1 11 0 16 2 1 5 1 7 0M15 7l5 5-5 5M20 12H9',
  send: 'M3 12l18-9-6 18-4-7zM11 14l10-11',
  link: 'M9 15l6-6M10 7c3-4 6-5 9-2 2 3 1 5-3 8M14 17c-3 4-6 5-9 2-2-3-1-5 3-8',
  dice: 'M12 2l9 5-1 10-8 5-8-5L3 7zM3 7l9 5 9-5M12 12v10M12 6.500v.01M7 13v.01M8 17v.01M17 14v.01',
  question: 'M6 8c0-7 12-7 12 0 0 4-6 4-6 8M12 20.500v.01',
  news: 'M4 5c4-1 8-1 12 0v13c0 2 4 2 4 0V9h-4M4 5v13c0 1 1 2 2 2h12M7 9h6M7 13h6M7 16h4',
  info: 'M12 3c5 0 9 4 9 9s-4 9-9 9-9-4-9-9 4-9 9-9zM12 11v6M12 7v.01',
  close: 'M5 5c5 5 9 9 14 14M19 5C14 10 10 14 5 19',
} as const

const ICONS = Object.fromEntries(Object.entries(PATHS).map(([name, d]) => [name, <path d={d} />])) as Record<keyof typeof PATHS, JSX.Element>

/** The others belong to controls that stand still. */
const FIDGETS: ReadonlySet<string> = new Set(['brush', 'fill', 'undo', 'redo', 'clear', 'mute', 'settings', 'dice', 'question', 'news', 'info'])

export function Icon({ name }: { name: keyof typeof PATHS }): JSX.Element {
  return (
    <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <Boil amp={0.3} still={!FIDGETS.has(name)}>{ICONS[name]}</Boil>
    </svg>
  )
}

const ink = { stroke: '#111', 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const

const CROWN = <path d="M6 32L3 9l11 8L24 3l9 14 12-9-4 24c-11 2-24 2-35 0z" fill="#ffc531" {...ink} />
const PENCIL = (
  <g>
    <path d="M4 44l4-13L34 5c4-2 9 3 8 7L17 39z" fill="#ff8b1f" {...ink} />
    <path d="M34 5c4-2 9 3 8 7l-4 4-8-7z" fill="#ff9fd0" {...ink} />
    <path d="M4 44l4-13 9 8z" fill="#ffd9a3" {...ink} />
    <path d="M4 44l2-5 3 3z" fill="#111" />
  </g>
)

export function Doodle({ name }: { name: 'crown' | 'pencil' }): JSX.Element {
  return name === 'crown'
    ? <svg class="doodle crown" viewBox="0 0 48 36" aria-label="In the lead"><Boil amp={0.8}>{CROWN}</Boil></svg>
    : <svg class="doodle pencil" viewBox="0 0 48 48" aria-label="Drawing"><Boil amp={0.8}>{PENCIL}</Boil></svg>
}

/** A mitten of a hand with a cuff. The other one is the same drawing upside down. */
const thumb = (color: string, cuff: string): JSX.Element => (
  <g>
    <path d="M15 23c5-2 8-7 9-13 1-6 8-6 9 0 0 4-1 7-2 10 5-1 10-1 13 1 3 3 0 6-1 7 2 3 1 6-1 7 1 3 0 5-3 6 0 3-2 4-5 4-8 1-14 0-19-3z" fill={color} {...ink} />
    <path d="M4 22c4-1 7-1 11 0 1 7 1 13 0 20-4 1-7 1-11 0-1-7-1-13 0-20z" fill={cuff} {...ink} />
    <path d="M36 28h7M36 35h6" fill="none" {...ink} stroke-width="3" />
  </g>
)
const LIKE = thumb('#5fd03b', '#fff')
const DISLIKE = <g transform="matrix(1 0 0 -1 0 50)">{thumb('#e23b34', '#fff')}</g>

export function Thumb({ up }: { up: boolean }): JSX.Element {
  return <svg class="thumb" viewBox="0 0 50 50" aria-hidden="true"><Boil amp={0.8}>{up ? LIKE : DISLIKE}</Boil></svg>
}

const ARROW = <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M25 7C19 13 14 17 9 20c5 4 11 8 16 14" stroke="#111" stroke-width="13" /><path d="M25 7C19 13 14 17 9 20c5 4 11 8 16 14" stroke="#fff" stroke-width="5.500" /></g>
const ARROW_NEXT = <g transform="matrix(-1 0 0 1 34 0)">{ARROW}</g>

export function Arrow({ next }: { next: boolean }): JSX.Element {
  return <svg class="arrow" viewBox="0 0 34 41" aria-hidden="true"><Boil amp={0.8}>{next ? ARROW_NEXT : ARROW}</Boil></svg>
}

const LETTERS: Record<string, [path: string, width: number]> = {
  b: ['M7 13C8 38 7 60 8 78M8 57C15 40 37 41 36 60 35 81 13 85 8 72', 43],
  e: ['M7 62c11 0 24-1 26-8C32 41 10 40 8 60c-1 20 18 23 27 11', 41],
  t: ['M18 21c-1 22-2 44 1 52 3 7 11 6 15 1M5 43c9-2 20-1 29-3', 38],
  r: ['M8 44c2 12 1 24 1 35M9 57c4-13 14-17 23-11', 35],
  s: ['M32 47C22 37 7 42 9 52c3 11 23 6 22 18-2 13-19 12-26 4', 39],
  k: ['M8 13C9 39 8 60 9 79M32 41C25 50 17 56 10 60c9 4 17 12 24 19', 39],
  i: ['M9 45c1 11 0 23 1 34M9 25l1 1', 19],
  l: ['M9 13c1 27 0 49 1 66', 19],
}
const LOGO = [...'betterskribbl']
const LOGO_COLORS = ['#fff', '#fff', '#fff', '#fff', '#fff', '#fff', '#ff3b3b', '#ff8b1f', '#ffe11f', '#58e02f', '#1fe5ff', '#5c7cff', '#c04bff']

/** Points down, 26 wide and 100 long: a chewed eraser, a metal band, three sides of paint, bare wood and a blunt tip. */
const LOGO_PENCIL = (
  <g>
    <path d="M-9 14L-13 68 1 99 14 68 11 14c0-19-20-19-20 0z" fill="#000" opacity=".25" stroke="#000" stroke-width="9" stroke-linejoin="round" transform="translate(5 2)" />
    <path d="M-11 15c-2-20 24-20 22 0z" fill="#ff8fc7" {...ink} stroke-width="5.500" />
    <path d="M-6 7c1-3 3-4 6-4" fill="none" stroke="#ffd3ea" stroke-width="3" stroke-linecap="round" />
    <path d="M-12 25h24l1 42c-3 4-6 4-8 0-3 5-7 5-10 0-2 4-5 4-8 0z" fill="#ff8b1f" />
    <path d="M-12 25h8l0 41c-3 4-6 5-9 1z" fill="#ffb04d" />
    <path d="M5 25h7l1 42c-3 4-6 4-8 0z" fill="#dd6410" />
    <path d="M-13 67c3 4 6 4 8 0 3 5 7 5 10 0 2 4 5 4 8 0L5 87c-3 2-7 2-10 0z" fill="#ffdcab" />
    <path d="M-5 87c3 2 7 2 10 0L0 98z" fill="#111" {...ink} />
    <path d="M-4 28v37M5 28v37" fill="none" {...ink} stroke-width="2.500" />
    <path d="M-13 67c3 4 6 4 8 0 3 5 7 5 10 0 2 4 5 4 8 0" fill="none" {...ink} stroke-width="3" />
    <path d="M-12 25L-13 67 0 98 13 67 12 25" fill="none" {...ink} stroke-width="5.500" />
    <path d="M-13 14c8 2 18 2 26 0v11c-8 2-18 2-26 0z" fill="#c9ceda" {...ink} stroke-width="5" />
    <path d="M-6 18v5M0 18.500v5M6 18v5" fill="none" stroke="#7d8496" stroke-width="2.500" stroke-linecap="round" />
  </g>
)

function drawLogo(): { width: number; drawing: JSX.Element } {
  let x = 6
  const letters = LOGO.map((letter, i) => {
    const [d, width] = LETTERS[letter]!
    const at = `translate(${x} ${i % 2 ? 3 : 0}) rotate(${(i % 3) - 1} 20 50)`
    x += width
    return { d, at, color: LOGO_COLORS[i] }
  })
  const line = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const
  const drawing = (
    <g>
      <g {...line} stroke="#000" stroke-width="18" opacity=".25" transform="translate(4 4)">{letters.map((l, i) => <path key={i} d={l.d} transform={l.at} />)}</g>
      <g {...line} stroke="#111" stroke-width="18">{letters.map((l, i) => <path key={i} d={l.d} transform={l.at} />)}</g>
      <g {...line} stroke-width="9">{letters.map((l, i) => <path key={i} d={l.d} transform={l.at} stroke={l.color} />)}</g>
      <g transform={`translate(${x + 48} -3) rotate(24)`}>{LOGO_PENCIL}</g>
    </g>
  )
  return { width: x + 72, drawing }
}
const LOGO_DRAWING = drawLogo()

export function Logo(): JSX.Element {
  return <svg class="logo" viewBox={`0 0 ${LOGO_DRAWING.width} 92`} role="img" aria-label="betterskribbl"><Boil amp={0.95}>{LOGO_DRAWING.drawing}</Boil></svg>
}
