import type { JSX } from 'preact'
import { useId } from 'preact/hooks'
import { AVATAR_PARTS, type Avatar } from '../shared/protocol.ts'
import { Boil } from './boil.tsx'

/*
 * Every list here is append only: a saved look is a place in each list. After adding to one, change
 * its length in AVATAR_PARTS. Draw with paths only (`o` makes an oval), because only paths fidget.
 */

/** An oval as a path. */
const o = (x: number, y: number, rx: number, ry = rx): string => {
  const [a, b] = [rx * 0.55, ry * 0.55]
  return `M${x} ${y - ry}C${x + a} ${y - ry} ${x + rx} ${y - b} ${x + rx} ${y}C${x + rx} ${y + b} ${x + a} ${y + ry} ${x} ${y + ry}C${x - a} ${y + ry} ${x - rx} ${y + b} ${x - rx} ${y}C${x - rx} ${y - b} ${x - a} ${y - ry} ${x} ${y - ry}z`
}

type Skin = string | { base: string; size: number; marks: JSX.Element }
const stripe = (y: number, color: string): JSX.Element => <path d={`M-4 ${y}h48`} stroke={color} stroke-width="7.500" />
/** Two shades in slanting stripes. */
const slanted = (base: string, shade: string): Skin => ({
  base, size: 16, marks: <path d="M-4 12L12-4M-4 28L28-4M4 36L36 4" stroke={shade} stroke-width="5.500" />,
})
const SKINS: Skin[] = [
  '#ff3b3b', '#ff8b1f', '#ffe11f', '#58e02f', '#1fd8a0', '#1fe5ff', '#4a78ff', '#c04bff', '#ff7fd4', '#b9753f', '#f5c9a0', '#e9ecf2',
  '#a31621', '#ff6f61', '#ffb3a7', '#ffc531', '#fff3a3', '#b6f23c', '#2f9e44', '#1b5e3b', '#a8f0c6', '#0f8b8d', '#a5e3ff', '#2446c7',
  '#1d2b64', '#8f7bff', '#6a1b9a', '#d9b8ff', '#ff2f92', '#7a4a24', '#4b2e1e', '#8d93a5', '#4a5064',
  { base: '#ff3b3b', size: 40, marks: <g>{stripe(3, '#ff3b3b')}{stripe(10, '#ff8b1f')}{stripe(17, '#ffe11f')}{stripe(24, '#58e02f')}{stripe(31, '#4a78ff')}{stripe(38, '#c04bff')}</g> },
  { base: '#ffc531', size: 22, marks: <path d="M4 5c4-3 8 0 6 4s-8 1-6-4zM15 14c4-1 5 4 2 6s-6-4-2-6z" fill="#7a4a24" /> },
  { base: '#ff9a3c', size: 26, marks: <path d="M2 6c6 4 10 4 14 0M14 19c4 4 8 4 12 0" stroke="#b8470f" stroke-width="4" stroke-linecap="round" fill="none" /> },
  { base: '#fff', size: 34, marks: <path d="M4 5c8-4 14 2 11 8S0 14 4 5zM21 20c6-5 12 0 10 6s-14 4-10-6z" fill="#3a4056" /> },
  { base: '#ff7fd4', size: 18, marks: <path d={o(5, 5, 3) + o(14, 14, 3)} fill="#fff" /> },
  { base: '#241a52', size: 26, marks: <path d="M7 3l1 4 4 1-4 1-1 4-1-4-4-1 4-1zM19 15l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#ffe98a" /> },
  { base: '#58e02f', size: 20, marks: <path d="M0 4c5 7 15 7 20 0M-10 14c5 7 15 7 20 0M10 14c5 7 15 7 20 0" stroke="#1f7d33" stroke-width="3" fill="none" /> },
  '#ffffff', slanted('#ff3b3b', '#b3131c'), slanted('#ff8b1f', '#ffc06b'), slanted('#ffe11f', '#f5b400'), slanted('#58e02f', '#2f9418'), slanted('#1fd8a0', '#0f9c78'),
  slanted('#1fe5ff', '#4aa9ff'), slanted('#4a78ff', '#2a3fd0'), slanted('#c04bff', '#e88bff'), slanted('#ff7fd4', '#e0479c'), slanted('#8d93a5', '#666c80'),
  slanted('#b9753f', '#7a4a24'), slanted('#f5c9a0', '#e39a63'), slanted('#ffffff', '#d3d7e2'),
]
const INK = '#111'
const line = { fill: 'none', stroke: INK, 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const
const white = { fill: '#fff', stroke: INK, 'stroke-width': 4 } as const

const ball = (x: number, y: number, rx: number, ry = rx): JSX.Element => <path d={o(x, y, rx, ry)} {...white} />
const dot = (x: number, y: number, r: number): JSX.Element => <path d={o(x, y, r)} fill={INK} />
/** Both eyes. `s` is -1 for the left one and 1 for the right one. */
const two = (draw: (x: number, s: number) => JSX.Element): JSX.Element => <g>{draw(39, -1)}{draw(61, 1)}</g>

// The head is around (50, 42). Eyes sit near y 36, the mouth near y 55.
const EYES: JSX.Element[] = [
  <path d="M39 30v9M61 30v9" {...line} stroke-width="8" />,
  <g><path d="M38 26c7 0 9 4 9 10s-3 10-10 9-9-5-8-10 3-9 9-9zM62 26c7 0 9 4 9 10s-3 10-10 9-9-5-8-10 3-9 9-9z" {...white} /><path d="M40 36v2M60 36v2" {...line} stroke-width="7" /></g>,
  <path d="M29 38c4-9 12-9 16 0M55 38c4-9 12-9 16 0" {...line} />,
  <g><path d="M50 22c10 0 15 5 14 13s-6 12-15 12-14-6-13-13 5-12 14-12z" {...white} /><path d="M50 34v2" {...line} stroke-width="10" /></g>,
  <g><path d="M24 29c18 2 34 2 52 0-1 12-5 15-12 15-8 0-10-5-13-10-4 6-7 10-14 10-8 0-12-4-13-15z" fill={INK} /><path d="M33 33l6 5" stroke="#fff" stroke-width="3" stroke-linecap="round" /></g>,
  <path d="M30 28l14 8-15 6M70 28l-14 8 15 6" {...line} />,
  <g><path d="M28 35h19c0 12-19 12-19 0zM53 35h19c0 12-19 12-19 0z" {...white} /><path d="M26 34h22M52 34h22" {...line} /></g>,
  <path d="M39 30v9M54 36h16" {...line} stroke-width="6" />,
  <path d="M30 28l14 12M44 28L30 41M56 28l14 12M70 28L56 41" {...line} />,
  <g><path d="M28 25l16 6M72 25l-16 6" {...line} /><path d="M39 38v3M61 38v3" {...line} stroke-width="7" /></g>,
  <path d="M37 43c-14-10-6-20 1-11 6-9 14 1-1 11zM62 43c-14-10-6-20 1-11 6-9 14 1-1 11z" fill="#ff2f55" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  <g><path d="M38 27c8 0 11 4 10 9s-4 9-10 9-10-4-10-9 3-9 10-9zM63 27c8 0 10 4 10 9s-4 9-10 9-10-4-10-9 3-9 10-9zM48 34c2-2 3-2 5 0" fill="#ffffff90" stroke={INK} stroke-width="4" /><path d="M38 35v2M62 35v2" {...line} /></g>,
  <g><path d="M39 32v7M61 32v7" {...line} stroke-width="7" /><path d="M60 47c-5 8-3 11 1 11s5-4-1-11z" fill="#8fe3ff" stroke={INK} stroke-width="3" /></g>,
  <g><path d="M50 26L24 24M50 26l26-3" {...line} stroke-width="4" /><path d="M52 27h20c0 18-18 20-20 0z" fill={INK} /><path d="M38 33v7" {...line} stroke-width="8" /></g>,
  // Dots and white eyes
  two((x) => dot(x, 36, 6)),
  two((x, s) => dot(x - s * 5, 36, 3)),
  two((x) => <g>{ball(x, 36, 11)}{dot(x, 36, 2)}</g>),
  two((x) => <g>{ball(x, 36, 10)}{dot(x, 30, 4)}</g>),
  two((x) => <g>{ball(x, 36, 10)}{dot(x - 5, 37, 4)}</g>),
  two((x) => <g>{ball(x, 36, 10)}{dot(x + 5, 37, 4)}</g>),
  two((x) => <g>{ball(x, 36, 10)}{dot(x, 42, 4)}</g>),
  two((x, s) => <g>{ball(x, 36, 10)}{dot(x - s * 5, 38, 4)}</g>),
  two((x, s) => <g>{ball(x, 36, 10)}{dot(x + s * 4, 36 + s * 5, 4)}</g>),
  <g>{ball(37, 35, 13)}{dot(38, 36, 4)}{ball(65, 38, 7)}{dot(65, 38, 3)}</g>,
  <g>{ball(33, 40, 8)}{dot(34, 41, 3)}{ball(50, 28, 8)}{dot(50, 29, 3)}{ball(67, 40, 8)}{dot(66, 41, 3)}</g>,
  <g>{ball(39, 38, 7)}{ball(61, 38, 7)}{dot(40, 39, 3)}{dot(60, 39, 3)}{dot(30, 28, 3)}{dot(42, 24, 3)}{dot(58, 24, 3)}{dot(70, 28, 3)}{dot(27, 38, 2)}{dot(73, 38, 2)}</g>,
  // One eye
  <g>{ball(50, 35, 15, 13)}{dot(50, 39, 5)}<path d="M34 34c3-16 29-16 32 0z" fill="#00000055" stroke={INK} stroke-width="4" /></g>,
  <g>{ball(50, 37, 14, 12)}{dot(50, 38, 4)}<path d="M32 21l18 9 18-9" {...line} stroke-width="7" /></g>,
  // Not quite eyes
  two((x) => <path d={`M${x} 25l3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z`} fill="#ffe11f" stroke={INK} stroke-width="3.500" stroke-linejoin="round" />),
  two((x) => <path d={`M${x} 36c-2-4 5-4 5 1 0 6-11 6-11-2 0-10 17-10 17 2 0 6-5 10-10 10`} {...line} stroke-width="3.500" />),
  two((x) => <path d={`M${x + 6} 30c-3-4-12-3-11 2s11 3 11 8-10 6-12 1M${x} 24v24`} {...line} stroke-width="3.500" stroke="#0b6b2b" />),
  two((x, s) => <path d={`M${x + s} 29v14M${x + s - 7} 36h14`} {...line} />),
  two((x) => <path d={o(x, 36, 8)} {...line} />),
  two((x) => <g><path d={`M${x - 9} 28h18v16h-18z`} fill="#8fe3ff" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d={`M${x - 1} 34h4v5h-4z`} fill={INK} /></g>),
  two((x) => <path d={`M${x} 25l9 11-9 11-9-11z`} fill="#1fe5ff" stroke={INK} stroke-width="4" stroke-linejoin="round" />),
  two((x) => <g><path d={`M${x} 47c-14-2-9-12-4-23 2 5 3 6 5 8 1-3 2-4 2-6 9 10 9 20-3 21z`} fill="#ff8b1f" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /><path d={`M${x} 45c-5-1-4-5 0-9 4 4 5 8 0 9z`} fill="#ffe11f" /></g>),
  two((x, s) => <g><path d={o(x + s * 2, 30, 4) + o(x + s * 2 - 6, 34, 4) + o(x + s * 2 + 6, 34, 4) + o(x + s * 2 - 4, 41, 4) + o(x + s * 2 + 4, 41, 4)} fill="#fff" stroke={INK} stroke-width="2" />{dot(x + s * 2, 36, 4)}</g>),
  two((x) => <g><path d={o(x, 36, 10)} fill="#4a78ff" stroke={INK} stroke-width="4" /><path d={`M${x - 3} 33v.1M${x + 3} 33v.1M${x - 3} 39v.1M${x + 3} 39v.1`} {...line} stroke-width="3.500" /></g>),
  <g><path d="M33 29c1-8 12-6 9 1-1 3-4 3-4 7M38 45v.1M62 24l-1 14M61 45v.1" {...line} stroke-width="6" /></g>,
  <g><path d="M40 34L31-2M60 34L69-2" {...line} stroke-width="7" />{ball(30, -2, 9)}{ball(70, -2, 9)}{dot(32, -1, 3)}{dot(68, -1, 3)}</g>,
  // Moods
  two((x, s) => <path d={`M${x + s - 7} 34c4 7 10 7 14 0`} {...line} />),
  two((x) => <path d={`M${x - 8} 36h16`} {...line} />),
  <g>{dot(39, 38, 5)}{dot(62, 36, 5)}<path d="M29 29c6-3 11-3 17 0M54 20c6-5 12-5 18 0" {...line} /></g>,
  <g>{dot(39, 38, 5)}{dot(61, 38, 5)}<path d="M29 31l15-8M71 31l-15-8" {...line} /></g>,
  <g>{ball(39, 38, 8)}{ball(61, 38, 8)}{dot(41, 39, 3)}{dot(59, 39, 3)}<path d="M27 27c14-6 32 5 46-1" {...line} stroke-width="8" /></g>,
  <g>{dot(39, 40, 4)}{dot(61, 40, 4)}<path d="M27 31c0-8 5-4 8-8 2 4 7 0 11 6-5 5-12 5-19 2zM73 31c0-8-5-4-8-8-2 4-7 0-11 6 5 5 12 5 19 2z" fill="#fff" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /></g>,
  two((x) => <g><path d={`M${x - 4} 40c-2 9-3 18-2 27h10c1-9 0-18-2-27z`} fill="#8fe3ff" stroke={INK} stroke-width="3" /><path d={`M${x - 9} 38c5-7 13-7 18 0`} {...line} /></g>),
  two((x) => <g>{dot(x, 36, 11)}<path d={o(x - 3, 31, 4) + o(x + 4, 41, 2)} fill="#fff" /></g>),
  two((x) => <g>{ball(x, 37, 10)}{dot(x, 40, 4)}<path d={`M${x - 11} 36c2-14 20-14 22 0z`} fill="#8f7bff" stroke={INK} stroke-width="4" stroke-linejoin="round" /></g>),
  two((x) => <g>{ball(x, 35, 10)}{dot(x, 36, 3)}<path d={`M${x - 8} 49c5 4 11 4 16 0`} {...line} stroke-width="3" /></g>),
  <g>{ball(39, 36, 9)}{dot(39, 37, 4)}<path d="M54 36c5 5 11 5 16 0M55 44l-3 4M62 46v5M69 44l3 4" {...line} stroke-width="4" /><path d="M31 27l-4-5M38 24l-1-6M46 26l3-5" {...line} stroke-width="4" /></g>,
  two((x, s) => <g>{ball(x, 37, 9)}{dot(x, 38, 4)}<path d={`M${x + s * 7} 29l${s * 5}-4M${x + s * 3} 26l${s * 3}-6M${x - s * 2} 25v-6`} {...line} stroke-width="3.500" /></g>),
  <g>{dot(39, 36, 5)}<path d="M70 27l-14 8 14 7" {...line} /><path d="M80 14l2 5 5 1-4 3 1 6-4-3-5 3 1-6-4-3 5-1z" fill="#ffe11f" stroke={INK} stroke-width="3" stroke-linejoin="round" /></g>,
  // Animals and monsters
  two((x) => <g><path d={o(x, 36, 10)} fill="#b6f23c" stroke={INK} stroke-width="4" /><path d={`M${x} 29v14`} {...line} /></g>),
  two((x) => <g><path d={o(x, 36, 10, 8)} fill="#ffc531" stroke={INK} stroke-width="4" /><path d={`M${x - 4} 36h8`} {...line} /></g>),
  <g><path d="M27 26l20 10c0 8-4 11-9 10-7-1-11-9-11-20zM73 26L53 36c0 8 4 11 9 10 7-1 11-9 11-20z" fill="#ff3b3b" stroke={INK} stroke-width="4" stroke-linejoin="round" />{dot(39, 38, 3)}{dot(61, 38, 3)}</g>,
  two((x) => <g>{ball(x, 36, 11)}<path d={`M${x - 9} 32l6 3M${x + 9} 32l-6 3M${x - 8} 42l5-3M${x + 8} 42l-5-3`} stroke="#ff3b3b" stroke-width="2.500" fill="none" />{dot(x, 36, 3)}</g>),
  <g><path d={o(62, 37, 13)} fill="#5b3f8c" opacity=".75" />{ball(39, 36, 9)}{dot(40, 37, 4)}<path d="M54 38c5 3 10 3 15-1" {...line} /></g>,
  // Things to wear
  <g><path d="M24 29h52v14H24z" fill="#1d2b64" stroke={INK} stroke-width="5" stroke-linejoin="round" /><path d="M31 36h16" stroke="#ff3b3b" stroke-width="5" stroke-linecap="round" /></g>,
  <g><path d="M23 27h54v17H55l-5-6-5 6H23z" fill="#fff" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M29 32h14v7H29z" fill="#ff3b3b" /><path d="M57 32h14v7H57z" fill="#1fe5ff" /></g>,
  <g>{dot(38, 36, 5)}<path d={o(62, 36, 12)} fill="#ffffff90" stroke="#c78a10" stroke-width="5" />{dot(62, 37, 4)}<path d="M73 41c5 10 5 20 1 32" fill="none" stroke="#c78a10" stroke-width="3" /></g>,
  <g><path d="M36 22l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1zM64 22l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ff7fd4" stroke={INK} stroke-width="4" stroke-linejoin="round" />{dot(36, 37, 3)}{dot(64, 37, 3)}</g>,
  <g><path d="M25 26h22v20H25zM54 26h22v20H54zM47 34h7" fill="#fff" stroke={INK} stroke-width="6" stroke-linejoin="round" />{dot(37, 37, 3)}{dot(64, 37, 3)}<path d="M48 30l5 7" stroke="#e9ecf2" stroke-width="5" /></g>,
  <g>{dot(39, 32, 4)}{dot(61, 32, 4)}<path d="M29 40h18c0 13-18 13-18 0zM53 40h18c0 13-18 13-18 0zM47 41c2-2 4-2 6 0" fill="#ffffffa0" stroke="#a31621" stroke-width="4" stroke-linejoin="round" /></g>,
  <g><path d="M20 33h60" {...line} stroke-width="9" /><path d="M27 25c15-4 31-4 46 0 4 10 2 20-6 22-7 1-11-5-17-5s-10 6-17 5c-8-2-10-12-6-22z" fill="#ff8b1f" stroke={INK} stroke-width="5" /><path d="M34 40l10-12M41 42l9-11" stroke="#ffe98a" stroke-width="4" stroke-linecap="round" /></g>,
  <g><path d="M27 28h20c2 12-3 20-11 20s-12-9-9-20zM53 28h20c3 11-1 20-9 20s-13-8-11-20z" fill="#7a5230" stroke="#c78a10" stroke-width="4" stroke-linejoin="round" /><path d="M27 27h46M31 40l7-8M58 40l7-8" fill="none" stroke="#ffe98a" stroke-width="3" /></g>,
  <g><path d="M20 35h60" {...line} stroke-width="5" stroke="#2c8de7" /><path d={o(38, 36, 11, 9) + o(62, 36, 11, 9)} fill="#a5e3ff" stroke="#2446c7" stroke-width="5" />{dot(38, 37, 3)}{dot(62, 37, 3)}</g>,
  <g><path d="M19 34h62" stroke="#4a5064" stroke-width="9" /><path d="M25 24c17-3 33-3 50 0 3 8 3 15 0 23-17 3-33 3-50 0-3-8-3-15 0-23z" fill="#e9ecf2" stroke={INK} stroke-width="5" /><path d="M34 36h.1M66 36h.1" stroke="#1fe5ff" stroke-width="7" stroke-linecap="round" /></g>,
  <g><path d="M20 28c20-5 40-5 60 0v17c-20 4-40 4-60 0z" fill="#1d2133" stroke={INK} stroke-width="4" /><path d="M79 31l14-6-4 9 7 6-17 2z" fill="#1d2133" stroke={INK} stroke-width="3" stroke-linejoin="round" />{ball(39, 36, 6, 5)}{ball(61, 36, 6, 5)}{dot(40, 36, 2)}{dot(60, 36, 2)}</g>,
  <g><path d="M22 27c10-3 19 1 28 4 9-3 18-7 28-4-1 14-7 22-15 21-6-1-9-6-13-6s-7 5-13 6c-8 1-14-7-15-21z" fill="#c04bff" stroke={INK} stroke-width="4" stroke-linejoin="round" />{ball(38, 37, 6, 5)}{ball(62, 37, 6, 5)}{dot(39, 37, 2)}{dot(61, 37, 2)}</g>,
  <g>{dot(38, 37, 5)}<path d="M52 30l19 12M71 30L52 42" stroke={INK} stroke-width="12" stroke-linecap="round" /><path d="M52 30l19 12M71 30L52 42" stroke="#f5c9a0" stroke-width="7" stroke-linecap="round" /></g>,
  // The simplest ones, in solid ink
  two((x) => <path d={`M${x - 7} 29h14v14h-14z`} fill={INK} stroke={INK} stroke-width="2" stroke-linejoin="round" />),
  two((x) => <path d={`M${x} 26l9 17h-18z`} fill={INK} stroke={INK} stroke-width="3" stroke-linejoin="round" />),
  <path d="M46 44C44 35 38 28 28 27c-1 10 5 19 18 17zM54 44c2-9 8-16 18-17 1 10-5 19-18 17z" fill={INK} stroke={INK} stroke-width="2" stroke-linejoin="round" />,
  <path d="M46 28c-10 0-18 6-19 16 10 1 19-6 19-16zM54 28c10 0 18 6 19 16-10 1-19-6-19-16z" fill={INK} stroke={INK} stroke-width="2" stroke-linejoin="round" />,
  <g>{dot(38, 38, 4)}{dot(62, 35, 9)}</g>,
  <g>{dot(50, 27, 5)}{dot(38, 39, 5)}{dot(62, 39, 5)}</g>,
  <g>{dot(33, 36, 5)}{dot(50, 35, 6)}{dot(67, 36, 5)}</g>,
  two((x, s) => <path d={`M${x - s * 7} 41l${s * 14}-10`} {...line} stroke-width="6" />),
  two((x, s) => <path d={`M${x - s * 7} 31l${s * 14} 10`} {...line} stroke-width="6" />),
  <path d="M30 28c14 4 26 9 40 17M70 28c-14 4-26 9-40 17" {...line} stroke-width="6" />,
  // One big one
  <g><path d="M27 37c10-17 36-17 46 0-10 14-36 14-46 0z" {...white} stroke-width="5" />{dot(50, 36, 9)}<path d={o(53, 32, 2.5)} fill="#fff" /></g>,
  <g><path d="M28 37c9-17 35-17 44 0-9 14-35 14-44 0z" fill={INK} /><path d="M56 29c4 1 7 3 8 6" {...line} stroke="#fff" stroke-width="4" /></g>,
  // Looks
  two((x, s) => <g>{dot(x, 41, 4)}<path d={`M${x - s * 4} 25c${s * 3}-4 ${s * 8}-4 ${s * 12} 0`} {...line} stroke-width="7" /></g>),
  <path d="M28 33c6-4 15-1 19 9-7 4-17 1-19-9zM72 33c-6-4-15-1-19 9 7 4 17 1 19-9z" {...white} stroke-width="4.500" stroke-linejoin="round" />,
  <g>{dot(38, 40, 6)}{dot(62, 40, 6)}<path d="M28 24l15 9c5 3 9 3 14 0l15-9" {...line} stroke-width="6" /></g>,
  two((x, s) => <g>{dot(x, 39, 5)}<path d={`M${x - s * 8} 33c${s * 3}-10 ${s * 13}-11 ${s * 17}-1M${x + s * 6} 28l${s * 6}-5`} {...line} stroke-width="4" /></g>),
  // Glasses
  <g><path d="M20 33l8 2M80 33l-8 2M46 35h8" {...line} />{two((x) => <path d={o(x, 37, 10)} fill="#1d2133" stroke={INK} stroke-width="4" />)}<path d="M33 35l5-5M56 35l5-5" {...line} stroke="#8fa0c8" stroke-width="3" /></g>,
  <g><path d="M46 34h8M20 32l6 2M80 32l-6 2" {...line} /><path d="M25 28h22v15H25zM54 28h22v15H54z" fill="#cfeaff" stroke={INK} stroke-width="5" stroke-linejoin="round" /><path d="M29 40l8-9M36 40l7-8M58 40l8-9M65 40l7-8" {...line} stroke="#fff" stroke-width="3" /></g>,
  <g><path d="M21 27h58l-4 12c-3 9-18 9-21 0l-2-5h-4l-2 5c-3 9-18 9-21 0z" fill="#ffe11f" stroke={INK} stroke-width="4.500" stroke-linejoin="round" /><path d="M26 32h20M28 37h17M31 42h11M54 32h20M55 37h17M58 42h11" {...line} stroke-width="2.500" /></g>,
]
const MOUTHS: JSX.Element[] = [
  <path d="M36 53c7 10 20 10 28 0" {...line} />,
  <path d="M34 51c10 2 21 2 32 0-1 14-6 17-16 17s-15-4-16-17z" fill={INK} stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  <path d="M50 52c6 0 7 5 6 9s-4 6-7 5-6-4-5-8 2-6 6-6z" fill={INK} />,
  <path d="M39 57c7-1 14-1 22 0" {...line} />,
  <path d="M34 58c4-7 7-6 9 0 4 5 6 1 8-2 3-5 5-1 7 2s5 1 8-4" {...line} />,
  <g><path d="M34 52c10 2 22 1 32 0l-2 12c-9 2-19 2-28 0z" {...white} /><path d="M42 53v11M50 53v11M58 53v11M35 58h30" stroke={INK} stroke-width="3" /></g>,
  <g><path d="M50 57c1 7 1 13 7 13s7-6 6-13z" fill="#ff5c8a" stroke={INK} stroke-width="4" /><path d="M36 55c8 3 19 3 29 0" {...line} /></g>,
  <path d="M37 62c6-10 20-10 27 0" {...line} />,
  <g><path d="M35 52c10 3 20 3 30 0-2 10-8 14-15 14s-14-4-15-14z" fill={INK} stroke={INK} stroke-width="3" /><path d="M42 54h7v6h-7zM51 54h7v6h-7z" fill="#fff" /></g>,
  <g><path d="M24 52c10 6 17-4 26-1 9-3 16 7 26 1-3 12-18 12-26 6-8 6-23 6-26-6z" fill="#5a3520" stroke={INK} stroke-width="3" /></g>,
  <path d="M46 50c7 0 7 6 1 6 7 0 7 8-1 8" {...line} />,
  <g><path d="M34 54c10 3 22 3 32 0" {...line} /><path d="M40 56l3 9 3-9M55 56l3 9 3-9" fill="#fff" stroke={INK} stroke-width="3" stroke-linejoin="round" /></g>,
  <path d="M38 57c3-3 6-4 12-1 6-4 10-2 13 1-3 7-8 9-13 9s-10-2-12-9z" fill="#ff2f55" stroke={INK} stroke-width="4" />,
  // Plain
  <path d="M43 56c4 5 10 5 14 0" {...line} />,
  <path d="M43 60c4-5 10-5 14 0" {...line} />,
  <path d="M38 60c10 1 19-1 25-8" {...line} />,
  <path d="M62 60c-10 1-19-1-25-8M36 49l-3 5" {...line} />,
  <g><path d="M33 51h34c0 14-7 21-17 21s-17-7-17-21z" fill="#7b1020" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M40 66c4-7 16-7 20 0-5 6-15 6-20 0z" fill="#ff7f9f" /></g>,
  <path d="M35 68c1-10 6-16 15-16s14 6 15 16c-10-3-20-3-30 0z" fill="#7b1020" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  <path d={o(50, 58, 4)} {...line} stroke-width="4" />,
  <path d={o(50, 60, 8, 12)} fill={INK} />,
  <path d="M50 52c0 9-12 9-13 1M50 52c0 9 12 9 13 1M46 48h8l-4 4z" {...line} stroke-width="4" />,
  <path d="M33 59l6-5 6 7 6-7 6 7 6-7 5 5" {...line} stroke-width="4" />,
  // Shut for good
  <g><path d="M33 58h34" {...line} stroke-width="8" /><path d="M35 58h28" stroke="#ffe11f" stroke-width="3.500" stroke-dasharray="3 3" /><path d="M64 58l5 1v9h-6z" fill="#ffe11f" stroke={INK} stroke-width="3" stroke-linejoin="round" /></g>,
  <path d="M34 58c11 3 21 3 32 0M39 53v11M46 54v12M54 54v12M61 53v11" {...line} stroke-width="4" />,
  <path d="M43 52l14 13M57 52L43 65" {...line} />,
  <g><path d="M32 50h36v15H32z" fill="#8d93a5" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M37 55l8 5M50 53l9 7" stroke="#fff" stroke-width="3" stroke-linecap="round" /></g>,
  // Teeth
  <g><path d="M35 54c10 3 20 3 30 0" {...line} /><path d="M44 56h12v11H44zM50 56v11" {...white} stroke-width="3.500" /></g>,
  <g><path d="M33 51c11 3 23 3 34 0-1 13-8 18-17 18s-16-5-17-18z" fill={INK} stroke={INK} stroke-width="3" /><path d="M36 54l11 1v6l-10-2zM54 55l11-1-1 5-10 2z" fill="#fff" /></g>,
  <g><path d="M34 60c10-3 22-3 32 0" {...line} /><path d="M39 58l3-10 4 9M54 57l4-9 3 10" {...white} stroke-width="3" stroke-linejoin="round" /></g>,
  <g><path d="M33 51c11 3 23 3 34 0-1 13-8 17-17 17s-16-4-17-17z" fill="#fff" stroke={INK} stroke-width="4" /><path d="M42 53v13M50 54v14M58 53v13" stroke={INK} stroke-width="2.500" /><path d="M51 55h6v11h-6z" fill="#ffc531" /></g>,
  <g><path d="M32 51c12 3 24 3 36 0l-3 14c-10 3-20 3-30 0z" fill="#fff" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M35 59h30" stroke="#8d93a5" stroke-width="2.500" /><path d="M39 57h4v4h-4zM48 57h4v4h-4zM57 57h4v4h-4z" fill="#1fe5ff" stroke="#4a5064" stroke-width="1.500" /></g>,
  <g><path d="M27 50c15 5 31 5 46 0-3 14-11 20-23 20s-20-6-23-20z" fill="#7b1020" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M31 53l4 7 4-6 4 7 4-6 3 7 4-7 4 6 4-7 4 6 3-7M39 67l4-6 4 7 4-7 4 7 4-6" fill="#fff" stroke={INK} stroke-width="1.500" stroke-linejoin="round" /></g>,
  <g><path d="M31 53c13 3 25 3 38 0v12c-13 3-25 3-38 0z" fill="#fff" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M31 59c5 3 5-2 10 1s5-2 10 1 5-2 10 1 4-1 8-2" fill="none" stroke={INK} stroke-width="3" /></g>,
  // Tongues
  <g><path d="M35 53c9 6 21 6 30-1" {...line} /><path d="M56 57c-1 9 4 13 9 10s4-9 0-13z" fill="#ff5c8a" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /></g>,
  <g><path d="M34 51h32c0 8-6 12-16 12s-16-4-16-12z" fill="#7b1020" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M42 58c5-3 11-3 16 0 2 16 0 23-8 23s-10-7-8-23z" fill="#ff5c8a" stroke={INK} stroke-width="3.500" /><path d="M50 61v11" stroke="#a31643" stroke-width="2.500" stroke-linecap="round" /></g>,
  <g><path d="M36 55c9 4 19 4 28 0" {...line} /><path d="M61 57c4 8 6 14 1 16s-6-7-1-16z" fill="#8fe3ff" stroke={INK} stroke-width="3" /></g>,
  <g><path d="M38 55c8 3 16 3 24 0" {...line} /><path d="M49 57c1 6-1 10-1 14l-5 6M48 71l6 5" fill="none" stroke="#ff2f55" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" /></g>,
  // Something in it
  <g><path d={o(58, 62, 14)} fill="#ff7fd4" stroke={INK} stroke-width="4" /><path d="M50 58c1-4 4-6 8-6" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" /></g>,
  <g><path d="M38 57c5 2 9 2 14 0" {...line} /><path d="M52 57l18 7" stroke={INK} stroke-width="7" /><path d="M52 57l18 7" stroke="#fff" stroke-width="3" /><path d={o(76, 66, 9)} fill="#ff3b3b" stroke={INK} stroke-width="4" /><path d="M76 66c-1-4 5-3 4 1s-9 4-9-1" fill="none" stroke="#fff" stroke-width="2.500" /></g>,
  <g><path d="M36 57c8 3 16 3 24-1" {...line} /><path d="M55 58c8 3 15 2 22-4M77 54l-2-10M77 54l8-7M77 54l9 2" fill="none" stroke="#a87a12" stroke-width="3.500" stroke-linecap="round" /></g>,
  <g><path d="M30 60c12-3 25-3 40-1" stroke={INK} stroke-width="7" stroke-linecap="round" /><path d="M30 60c12-3 25-3 40-1" stroke="#2f9e44" stroke-width="4" fill="none" /><path d="M72 49c9-4 15 3 12 10s-14 7-16 0 0-8 4-10z" fill="#ff2f55" stroke={INK} stroke-width="3.500" /><path d="M76 59c-4-5 4-8 5-3" fill="none" stroke={INK} stroke-width="2.500" /></g>,
  <g><path d={o(48, 57, 4)} fill={INK} /><path d="M66 60V46l11-3v13" {...line} stroke-width="3.500" /><path d={o(63, 60, 4, 3) + o(74, 56, 4, 3)} fill={INK} /></g>,
  <g><path d="M39 57c4 2 7 2 11 0l10 5 3-6h17c1 11-3 17-9 17-7 0-10-5-12-8l-10-4z" fill="#7a4a24" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d={o(70, 46, 5) + o(80, 38, 4) + o(73, 30, 3)} fill="#a5e3ff" stroke={INK} stroke-width="2.500" /></g>,
  <g><path d="M22 56l50 3v8l-50-4z" fill="#ffc531" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M72 59l12 5-12 3z" fill="#ffd9a3" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /><path d="M22 56l-6-1v7l6 1z" fill="#ff7fd4" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /></g>,
  <g><path d={o(50, 60, 14, 9)} fill="#ffe11f" stroke={INK} stroke-width="4" /><path d={o(50, 60, 5)} fill="#ff8b1f" stroke={INK} stroke-width="3" /><path d={o(50, 72, 6)} {...line} stroke-width="3.500" /></g>,
  <g><path d="M35 54c9 4 21 4 30 0" {...line} /><path d="M45 56l15 1-6 20z" fill="#ffc531" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /><path d={o(51, 62, 2) + o(54, 68, 1.5)} fill="#ff3b3b" /></g>,
  // Hair
  <g><path d="M39 62c7 4 15 4 22 0" {...line} /><path d="M50 52c-6-5-13-1-18 3-6 3-12 0-10-7M50 52c6-5 13-1 18 3 6 3 12 0 10-7" {...line} stroke-width="6" stroke="#b9501f" /></g>,
  <g><path d="M27 66c-3-14 10-17 23-15 13-2 26 1 23 15-5-5-9-6-12-5-7-3-15-3-22 0-3-1-7 0-12 5z" fill="#b9bccb" stroke={INK} stroke-width="4" stroke-linejoin="round" /></g>,
  <g><path d="M41 60c6 3 12 3 18 0" {...line} stroke-width="4" /><path d="M49 51l-14 3M51 51l14 3" {...line} stroke-width="3" /></g>,
  <g><path d="M39 55c7 3 15 3 22 0" {...line} /><path d="M42 65c5-3 11-3 16 0l-3 17-5-4-5 4z" fill="#7a4a24" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /></g>,
  <g><path d="M20 44c5 5 9 7 14 6 10-3 22-3 32 0 5 1 9-1 14-6 2 26-10 40-30 40S18 70 20 44z" fill="#7a4a24" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M40 59c6 4 14 4 20 0" stroke={INK} stroke-width="8" stroke-linecap="round" /><path d="M42 60c5 2 11 2 16 0" stroke="#ff7f9f" stroke-width="3" /></g>,
  <g><path d="M21 47c6 5 9 5 14 3 10-3 20-3 30 0 5 2 8 2 14-3 1 22-6 38-13 45-3-4-5-4-7 6-4-6-7-5-9 2-3-7-6-8-9-2-2-9-4-10-8-6-7-8-13-23-12-45z" fill="#e9ecf2" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M42 59c5 3 11 3 16 0M36 72c1 6 3 10 5 14M62 70c0 6-2 11-4 15" {...line} stroke-width="3.500" /></g>,
  <g><path d={o(50, 62, 9, 6)} fill="#7b1020" stroke={INK} stroke-width="3.500" /><path d="M37 57c-1-9 6-10 13-6 7-4 14-3 13 6-8-3-18-3-26 0z" fill="#ff8b1f" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /></g>,
  // Faces of others
  <g><path d="M28 55c14-6 30-6 44 0-3 13-12 17-22 17s-19-4-22-17z" fill="#ff3b3b" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M36 59c9 3 19 3 28 0-3 5-7 7-14 7s-11-2-14-7z" fill="#fff" stroke={INK} stroke-width="3" /><path d={o(50, 47, 6)} fill="#ff3b3b" stroke={INK} stroke-width="3.500" /></g>,
  <g><path d="M36 53c8-7 20-7 28 0L50 74z" fill="#ffc531" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M37 54c9 5 17 5 26 0M46 51v.1M54 51v.1" {...line} stroke-width="3" /></g>,
  <g><path d="M27 58c10-3 14-9 23-9s13 6 23 9c-4 11-13 12-23 12s-19-1-23-12z" fill="#ff8b1f" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M30 60c13 4 27 4 40 0M46 54v.1M54 54v.1" {...line} stroke-width="3" /></g>,
  <g><path d={o(50, 54, 13, 9)} fill="#ff9fd0" stroke={INK} stroke-width="4" /><path d="M45 52v5M55 52v5" {...line} /><path d="M42 68c5 3 11 3 16 0" {...line} stroke-width="4" /></g>,
  <g><path d="M50 53c-15-2-21 6-17 13 4 6 13 4 17-1 4 5 13 7 17 1 4-7-2-15-17-13z" fill="#fff" stroke={INK} stroke-width="4" /><path d="M42 49c5-3 11-3 16 0-1 5-4 8-8 8s-7-3-8-8z" fill={INK} /><path d="M38 61v.1M43 63v.1M57 63v.1M62 61v.1" {...line} stroke-width="3" /></g>,
  <g><path d="M46 51h8l-4 5zM50 56v3c-1 6-10 6-11 1M50 59c1 6 10 6 11 1" {...line} stroke-width="4" fill="#ff9fd0" /><path d="M31 54l-19-5M31 60l-20 2M69 54l19-5M69 60l20 2" {...line} stroke-width="3" /></g>,
  <g><path d={o(50, 51, 5, 4)} fill="#ff7f9f" stroke={INK} stroke-width="3" /><path d="M50 55v4M38 58c6 4 18 4 24 0" {...line} stroke-width="4" /><path d="M45 61h10v10H45zM50 61v10" {...white} stroke-width="3" /></g>,
  <g><path d="M30 51h40l-4 18H34z" fill="#8d93a5" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M39 55v10M46 55v10M54 55v10M61 55v10" stroke={INK} stroke-width="4" stroke-linecap="round" /></g>,
  <g><path d="M41 58c6 3 12 3 18 0" {...line} /><path d="M32 53c-14 5-12 17 2 19M68 53c14 5 12 17-2 19" fill="none" stroke={INK} stroke-width="7" stroke-linecap="round" /></g>,
  // Covered
  <g><path d="M19 45l13 6M81 45l-13 6" {...line} stroke-width="3" /><path d="M31 50c13-4 25-4 38 0 1 10-1 17-6 21-9 4-17 4-26 0-5-4-7-11-6-21z" fill="#a5e3ff" stroke={INK} stroke-width="4" /><path d="M37 56c9 2 17 2 26 0M38 63c8 2 16 2 24 0" fill="none" stroke="#4a9fd0" stroke-width="2.500" /></g>,
  <g><path d="M20 47c20 5 40 5 60 0-4 17-15 29-30 42-15-13-26-25-30-42z" fill="#ff3b3b" stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d={o(36, 58, 3) + o(50, 60, 3) + o(64, 58, 3) + o(43, 69, 3) + o(57, 69, 3) + o(50, 79, 2)} fill="#fff" /></g>,
  // Lovely
  <g><path d="M39 56c7 6 15 6 22 0" {...line} /><path d={o(30, 53, 7, 4) + o(70, 53, 7, 4)} fill="#ff5c8a" opacity=".65" /><path d="M27 49v.1M32 50v.1M68 50v.1M73 49v.1" {...line} stroke-width="3" /></g>,
  <g><path d="M36 53h28c0 9-5 13-14 13s-14-4-14-13z" fill={INK} stroke={INK} stroke-width="4" stroke-linejoin="round" /><path d="M41 58c0 14-2 26-3 37M47 59v38M53 59v38M59 58c0 14 2 26 3 37" fill="none" stroke-width="6.500" stroke="#ff3b3b" /><path d="M47 59v38" stroke="#ffe11f" stroke-width="6.500" /><path d="M53 59v38" stroke="#58e02f" stroke-width="6.500" /><path d="M59 58c0 14 2 26 3 37" fill="none" stroke="#4a78ff" stroke-width="6.500" /></g>,
  // The jaw and the cheeks
  <g><path d="M24 48c5-1 9 0 11 3 1 6 1 11 0 17M76 48c-5-1-9 0-11 3-1 6-1 11 0 17" {...line} stroke-width="4.500" /><path d="M44 64c3-5 9-5 12 0" {...line} /></g>,
  <g><path d="M43 63c4-3 10-3 14 0" {...line} /><path d="M27 57c4 11 13 17 23 17s19-6 23-17M50 69v4" {...line} stroke-width="4" /></g>,
  <g><path d="M35 51c-5 4-5 11 0 15M65 51c5 4 5 11 0 15" {...line} />{dot(50, 59, 4)}</g>,
  <path d="M34 51c5 3 5 11 0 14M66 51c-5 3-5 11 0 14M38 58c8 1 16 1 24 0" {...line} stroke-width="4.500" />,
  <path d="M35 53c0 6 5 7 9 5h12c4 2 9 1 9-5" {...line} />,
  // Solid ink
  <path d="M40 53h20L50 66z" fill={INK} stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  <path d="M50 51l11 15H39z" fill={INK} stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  <path d="M27 46c6 7 13 9 23 9s17-2 23-9c1 14-8 23-23 23S26 60 27 46z" fill={INK} stroke={INK} stroke-width="3" stroke-linejoin="round" />,
  <g><path d="M31 53h38c0 12-8 18-19 18s-19-6-19-18z" fill={INK} stroke={INK} stroke-width="3" stroke-linejoin="round" /><path d="M46 54h10v7H46z" fill="#fff" /></g>,
  <g><path d={o(50, 60, 11, 11)} fill={INK} /><path d="M43 64c4-2 10-2 14 0-1 4-4 5-7 5s-6-1-7-5z" fill="#fff" /></g>,
  <g><path d="M33 52h34v9c0 6-5 9-17 9s-17-3-17-9z" fill={INK} stroke={INK} stroke-width="3" stroke-linejoin="round" /><path d="M36 54h28v6H36z" fill="#fff" /></g>,
  <path d="M46 55h8v7h-8z" fill={INK} stroke={INK} stroke-width="2" stroke-linejoin="round" />,
  // Lines
  <path d="M28 50c5 24 39 24 44 0" {...line} />,
  <path d="M39 51c-1 19 23 19 22 0" {...line} stroke-width="5.500" />,
  <path d="M41 64l9-12 9 12" {...line} />,
  <path d="M36 54l7 9 7-8 7 8 7-9" {...line} />,
  <path d="M29 58c14 2 28 2 42 0" {...line} />,
  <path d="M44 59h12" {...line} stroke-width="6" />,
  <path d="M30 53l3 6M38 58l2 6M46 61l1 6M55 61l-1 6M63 58l-2 6M71 53l-3 6" {...line} stroke-width="4.500" />,
  <g><path d="M31 52c12 6 26 6 38 0-3 12-9 16-19 16s-16-4-19-16z" {...white} stroke-width="5" stroke-linejoin="round" /></g>,
  <g><path d="M33 57c7 2 13 2 20 1" {...line} /><path d="M60 69c-10-7-7-15-1-11 4-6 11 0 1 11z" fill="#ff2f55" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /></g>,
  // Hair
  <g><path d="M41 63c6 3 12 3 18 0" {...line} stroke-width="4" /><path d="M48 52c-9-4-17-2-18 6-1 10 0 18-3 27M52 52c9-4 17-2 18 6 1 10 0 18 3 27" {...line} stroke-width="6.500" /></g>,
  <g><path d="M32 70c-3-14 3-20 18-20s21 6 18 20c-3 8-10 11-18 11s-15-3-18-11z" fill="#7a4a24" stroke={INK} stroke-width="4" /><path d="M40 60h20c1 9-3 12-10 12s-11-3-10-12z" fill="#f5c9a0" stroke={INK} stroke-width="3.500" /><path d="M45 65h10" {...line} stroke-width="3.500" /></g>,
  <g><path d="M44 66c4 2 8 2 12 0" {...line} stroke-width="4" /><path d="M30 60c1-11 12-13 20-8 8-5 19-3 20 8-4 3-7 0-10-1-3 4-7 4-10 0-3 4-7 4-10 0-3 1-6 4-10 1z" fill="#2b3046" stroke={INK} stroke-width="3.500" stroke-linejoin="round" /></g>,
]
/** A pair has a part behind the head and a part in front of it. */
const HATS: (JSX.Element | null | [JSX.Element, JSX.Element])[] = [
  null,
  <path d="M30 17l-4-17 13 8 10-11 10 11 14-8-5 18c-12 3-26 3-38-1z" fill="#ffc531" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M33-6c11-2 22-2 34 0l-1 21H34z" fill="#3a4056" /><path d="M20 17c20 3 40 3 60 0" stroke-width="8" stroke-linecap="round" /><path d="M35 8h30" stroke="#ff3b3b" stroke-width="5" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M50-8l17 26c-11 3-23 3-34 0z" fill="#ff7fd4" /><path d="M42 5l14 9M38 12l8 5" stroke="#ffe11f" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M24 21C24-3 76-3 76 21z" fill="#ff3b3b" /><path d="M66 20c8-2 17 0 24 3" stroke-width="7" stroke-linecap="round" /></g>,
  <path d="M22 26c-3-10-3-18-1-26 9 3 14 8 18 13zM78 26c3-10 3-18 1-26-9 3-14 8-18 13z" fill="#e9ecf2" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  <g><path d="M50 14c-1-5 0-8 0-12" {...line} /><path d="M50 3C36-8 27 1 34 6s12 2 16-3zM50 3c14-11 23-2 16 3s-12 2-16-3z" fill="#58e02f" stroke={INK} stroke-width="4" /></g>,
  <g fill="#8a5a33" stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M31 17C22 13 14 9 12-2c6 2 8 6 11 8 0-6 0-9 3-11 4 6 5 14 11 19zM69 17c9-4 17-8 19-19-6 2-8 6-11 8 0-6 0-9-3-11-4 6-5 14-11 19z" /></g>,
  <path d="M20 24C14 4 32-7 50-4s36 4 30 28c-5-5-8-9-10-14-12 5-28 6-38 0-3 6-6 10-12 14z" fill="#7a4a24" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M23 22C28-4 60-10 86 8c-7 1-11 4-13 12z" fill="#ff3b3b" /><path d="M20 22c18-5 38-6 58-2l-2 8c-18-4-36-3-54 1z" fill="#fff" /><path d="M86 4c6 0 8 3 7 7s-6 5-9 2-2-8 2-9z" fill="#fff" /></g>,
  // Hats
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M31 15L56-20c1 6 4 9 10 10-4 7-1 14 3 25-12 4-26 4-38 0z" fill="#6a1b9a" /><path d="M15 17c22 6 48 6 70 0" stroke-width="9" stroke-linecap="round" /><path d="M15 17c22 6 48 6 70 0" stroke="#8f7bff" stroke-width="3" stroke-linecap="round" /><path d="M50-6l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="#ffe11f" stroke="none" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M32 18V5C18 4 20-13 34-11c5-10 27-10 32 0 14-2 16 15 2 16v13c-12 3-24 3-36 0z" fill="#fff" /><path d="M33 10c11 3 23 3 34 0M44-3v6M57-3v6" fill="none" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M30 14c1-12 4-22 11-22 4 0 5 4 9 4s5-4 9-4c7 0 10 10 11 22z" fill="#a8672f" /><path d="M8 8c6 9 20 10 42 10s36-1 42-10c-1 13-16 18-42 18S9 21 8 8z" fill="#a8672f" /><path d="M31 11c12 3 26 3 38 0" stroke="#ffc531" fill="none" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M13 20C18-8 40 0 50-13 60 0 82-8 87 20c-24-9-50-9-74 0z" fill="#1d2133" /><path d={o(50, 3, 6, 5)} fill="#fff" stroke-width="2.500" /><path d="M48 3v.1M52 3v.1" stroke-width="3" stroke-linecap="round" /><path d="M41 11l18 4M59 11l-18 4" stroke="#fff" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M27 12C17 12 8 4 8-9c6 7 12 8 19 9zM73 12C83 12 92 4 92-9c-6 7-12 8-19 9z" fill="#fff3d6" /><path d="M24 21C24-7 76-7 76 21c-16 4-36 4-52 0z" fill="#8d93a5" /><path d="M50 1v20M25 16c16 4 34 4 50 0" fill="none" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M24 22C24-3 76-3 76 22z" fill="#1fd8a0" /><path d="M21 15c19 5 39 5 58 0v10c-19 4-39 4-58 0z" fill="#fff" /><path d="M33 18v8M43 19v8M54 19v8M65 18v8" stroke-width="2.500" /><path d={o(50, -4, 8)} fill="#ff3b3b" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M25 20C27 0 73 0 75 20c-16 4-34 4-50 0z" fill="#ffe11f" /><path d="M50 4c-9 3-13 9-13 17M50 4c9 3 13 9 13 17" fill="none" /><path d="M50 4v-9" /><path d="M50-6C38-14 26-12 25-6s13 5 25 0zM50-6C62-14 74-12 75-6s-13 5-25 0z" fill="#ff3b3b" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M50-8l40 13-40 13L10 5z" fill="#2b3046" /><path d="M31 12v9c12 5 26 5 38 0v-9l-19 6z" fill="#2b3046" /><path d="M50 5l31 5v14" fill="none" stroke="#ffc531" /><path d="M78 23h6l1 9h-8z" fill="#ffc531" stroke-width="2.500" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M31 15C32-6 68-6 69 15z" fill="#ffe08a" /><path d={o(50, 17, 44, 8)} fill="#ffe08a" /><path d="M31 13c12 4 26 4 38 0" stroke="#ff3b3b" fill="none" stroke-width="6" /><path d="M14 18c10 4 22 5 34 5M60 23c10 0 18-2 26-5" fill="none" stroke="#a87a12" stroke-width="2" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M30 18L25-4h50l-5 22c-13 4-27 4-40 0z" fill="#8d93a5" /><path d="M24-4h52" stroke-width="7" stroke-linecap="round" /><path d="M76 0h16" stroke-width="7" stroke-linecap="round" /><path d="M35 3l2 9" stroke="#fff" stroke-linecap="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M24 24C22-10 78-10 76 24c-3-6-8-8-26-8s-23 2-26 8z" fill="#ffc531" /><path d="M42-1c4-2 12-2 16 0l1 8c-6 2-12 2-18 0z" fill="#fff" /><path d="M20 23c8-7 52-7 60 0" fill="none" stroke-width="6" stroke-linecap="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M24 21c1-14 11-21 26-21s25 7 26 21z" fill="#2c8de7" /><path d="M76 21c1-9 4-15 9-20l-1-9M50 0V-8" fill="none" stroke-linecap="round" /><path d="M33 13c4-5 9-7 15-7" fill="none" stroke="#fff" stroke-linecap="round" /></g>,
  // On top of the head
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d={o(34, 6, 6) + o(22, 12, 6) + o(26, 22, 6) + o(40, 21, 6) + o(43, 11, 6)} fill="#ff7fd4" stroke-width="3" /><path d={o(33, 15, 5)} fill="#ffe11f" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M50 9C38-4 27-6 25 2s1 20 7 20 12-7 18-13zM50 9C62-4 73-6 75 2s-1 20-7 20-12-7-18-13z" fill="#ff2f92" /><path d={o(50, 9, 6)} fill="#ff7fd4" /></g>,
  <g fill="none"><path d={o(50, -4, 25, 6)} stroke={INK} stroke-width="10" /><path d={o(50, -4, 25, 6)} stroke="#ffe11f" stroke-width="5" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M29 20C17 15 14 3 21-9c2 9 8 14 19 20zM71 20c12-5 15-17 8-29-2 9-8 14-19 20z" fill="#d3121f" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M42 14l9-34 9 34c-6 3-12 3-18 0z" fill="#fff3a3" /><path d="M46 4l12 3M48-6l7 2" fill="none" stroke="#ff7fd4" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M27 18c-11-1-16-9-12-16S30-3 36 9zM73 18c11-1 16-9 12-16S70-3 64 9z" fill="#7a4a24" /><path d={o(24, 7, 4) + o(76, 7, 4)} fill="#f5c9a0" stroke="none" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M40 13L31-7M60 13L69-7" fill="none" stroke-width="5" /><path d={o(30, -8, 6) + o(70, -8, 6)} fill="#b6f23c" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M18 40C12-10 88-10 82 40" fill="none" stroke-width="8" /><path d="M13 32c8-4 12-1 12 5v12c-2 5-8 5-12 2-3-6-3-13 0-19zM87 32c-8-4-12-1-12 5v12c2 5 8 5 12 2 3-6 3-13 0-19z" fill="#ff3b3b" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M20 21c2-9 10-6 14-12 5-8 15-3 21-7 8-4 12 4 18 5 9 3 11 12 3 15-9 4-17-1-25 2-10 3-32 8-31-3z" fill="#fff" /><path d={o(50, 11, 11, 8)} fill="#ffc531" stroke-width="3" /><path d="M44 8c2-2 4-3 7-3" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M36 13L47-19h6l11 32z" fill="#ff8b1f" /><path d="M43-5h15M39 5h22" stroke="#fff" stroke-width="5" /><path d="M24 17c17 4 35 4 52 0" stroke-width="9" stroke-linecap="round" /><path d="M25 17c17 4 33 4 50 0" fill="none" stroke="#ff8b1f" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M30 13c-5-8 0-14 9-12 6 1 9-1 9-4-5-10 14-15 18-4 5 14-3 24-15 24-8 0-17 1-21-4z" fill="#ffe11f" /><path d="M66-7l11 1-9 6z" fill="#ff8b1f" stroke-width="3" /><path d="M58-7v.1" stroke-width="5" stroke-linecap="round" /><path d="M37 6c4 4 9 4 13 0" fill="none" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M29 2c14-4 28-4 42 0v15c-14 4-28 4-42 0z" fill="#ffd9a3" /><path d="M29 2c14-4 28-4 42 0v6c-3 4-6 0-9 1-3 4-6 1-10 1s-7 3-10-1c-4-2-9 3-13-1z" fill="#ff7fd4" stroke-width="3" /><path d="M40-1v-9M50-2v-9M60-1v-9" stroke="#2c8de7" /><path d="M40-12v-3M50-13v-3M60-12v-3" stroke="#ffc531" stroke-width="5" stroke-linecap="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M43 11c0-6-10-9-8-19 2-13 28-13 30 0 1 10-8 13-8 19z" fill="#fff3a3" /><path d="M42 11h16v5H42zM46-6l4 6 4-6" fill="#8d93a5" stroke-width="3" /><path d="M26-8l-7-3M74-8l7-3M28 4l-7 3M72 4l7 3" stroke="#ffe11f" stroke-linecap="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M22 6C32-9 53-9 65 3L78-8l-1 25L65 8C54 20 34 19 22 6z" fill="#1fe5ff" /><path d="M32 2v.1" stroke-width="5" stroke-linecap="round" /><path d="M43-3c4 5 4 9 0 14M51 0c4 3 4 6 0 8" fill="none" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M15 20C15-18 85-18 85 20c-22-7-48-7-70 0z" fill="#ff3b3b" /><path d={o(34, 5, 6) + o(54, -2, 5) + o(70, 8, 6) + o(50, 11, 3)} fill="#fff" stroke-width="2.500" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M29 17c0-8 1-14 5-18h32c4 4 5 10 5 18-14 4-28 4-42 0z" fill="#ffc531" /><path d="M36 0l12 17M52-1l13 17M49 0L34 17M64 0L51 17" fill="none" stroke="#a87a12" stroke-width="2.500" /><path d="M50 0C44-4 32-5 26-14c9 0 14 2 18 6-1-6 1-11 6-14 5 3 7 8 6 14 4-4 9-6 18-6-6 9-18 10-24 14z" fill="#2f9e44" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M28 6c-13 1-13-15 0-14 4-10 21-10 26-2 9-6 21 0 19 9 9 0 9 8 0 7z" fill="#b9bccb" /><path d="M35 11l-3 6M50 11l-3 6M65 11l-3 6" stroke="#1fe5ff" stroke-linecap="round" /></g>,
  <g><path d="M0 14l18 7M80 26l16 6" stroke={INK} stroke-width="8" stroke-linecap="round" /><path d="M0 14l18 7M80 26l16 6" stroke="#b9753f" stroke-width="4" stroke-linecap="round" /><path d="M1 14l-6-8M1 14l-9 4M7 17L2 8M7 17l-9 5" stroke="#ff3b3b" stroke-width="4" stroke-linecap="round" /><path d="M98 33l-3-9 13 13-15 3z" fill="#8d93a5" stroke={INK} stroke-width="3" stroke-linejoin="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M34 15c4-14 13-26 29-31-4 9-2 20 5 31-11-4-23-4-34 0z" fill="#8d93a5" /><path d="M46 7l5 4M50 1l5 4" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M22 9c18 5 38 5 56 0-2 11-10 15-28 15S24 20 22 9z" fill="#a8672f" /><path d="M27 15l10 5M45 14l10 6M62 14l9 4M36 15l-5 5M58 14l-7 7" stroke-width="2.500" /><path d={o(39, 5, 6, 7) + o(52, 3, 6, 7) + o(64, 5, 6, 7)} fill="#a5e3ff" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M50 2c-9 2-24 7-30 18 10 3 15 0 19-5-2 6-1 12 3 17 6-4 9-9 9-15 4 5 10 8 18 7 0-9-7-19-16-22l1-8h-5z" fill="#ffe11f" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d={o(24, 17, 6) + o(76, 17, 6) + o(36, 11, 7) + o(64, 11, 7) + o(50, 9, 8)} fill="#ff7fd4" stroke-width="3" /><path d="M24 17v.1M36 11v.1M50 9v.1M64 11v.1M76 17v.1" stroke="#ffe11f" stroke-width="6" stroke-linecap="round" /></g>,
  // Hair
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M42 16C36 6 38-2 34-12c7 1 9 4 11 7 0-6 1-10 5-14 4 4 5 8 5 14 2-3 4-6 11-7-4 10-2 18-8 28-5-2-11-2-16 0z" fill="#58e02f" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M20 34C12 28 14 18 14 8l12 5-1-17 13 9 4-16 9 14 11-13 3 16 13-7-2 16 11-3c-1 9 1 16-7 22-3-9-8-14-14-16-11-3-22-3-32 0-6 2-11 7-14 16z" fill="#ffc531" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M19 33C14-9 86-9 81 33c-3-3-5-6-6-10-16 3-34 3-50 0-1 4-3 7-6 10z" fill="#2b3046" /></g>,
  <path d="M50 13c-3-8 2-12 1-18M44 14c-3-5-6-7-9-9M57 14c2-6 6-8 10-9" {...line} stroke-width="4" />,
  // Behind the head
  [
    <path d="M18 74C-2 66 4 44 8 36-4 20 14 0 28 2 36-16 66-16 73 2c16-2 32 18 19 34 5 10 10 30-10 38z" fill="#4b2e1e" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
    <path d="M21 31c5-8 13-14 29-14s24 6 29 14C80 4 66 4 50 4S20 4 21 31z" fill="#4b2e1e" />,
  ],
  [
    <path d="M14 86C6 58 8 0 50 0s44 58 36 86c-20 4-52 4-72 0z" fill="#ff8b1f" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
    <path d="M20 40C20 10 40 6 50 6s30 4 30 34C74 32 66 26 60 15c-8 11-24 17-40 25z" fill="#ff8b1f" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
  ],
  [
    <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M22 24C6 8-2 22 2 34S0 56 8 62c10-4 14-20 14-38zM78 24c16-16 24-2 20 10s2 22-6 28c-10-4-14-20-14-38z" fill="#ffe11f" /></g>,
    <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M20 32C20 4 80 4 80 32 70 26 58 22 50 13c-8 9-20 13-30 19z" fill="#ffe11f" /><path d="M18 22l6 8M82 22l-6 8" stroke="#ff2f92" stroke-width="7" stroke-linecap="round" /></g>,
  ],
  [
    <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M30 24C16-4 20-24 30-22s15 22 14 40zM70 24C84-4 80-24 70-22S55-4 56 18z" fill="#fff" /><path d="M32 10c-5-12-4-22-2-23s6 9 6 22zM68 10c5-12 4-22 2-23s-6 9-6 22z" fill="#ff9fd0" stroke="none" /></g>,
    <g />,
  ],
  [
    <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M24 30L2 14l4 16-12 4 16 9-11 10 27 3zM76 30l22-16-4 16 12 4-16 9 11 10-27 3z" fill="#ff5c8a" /></g>,
    <g />,
  ],
  [
    <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M10 76C2 30 20-6 50-6s48 36 40 82c-22 8-58 8-80 0z" fill="#e9ecf2" /><path d={o(50, 40, 36, 40)} fill="#1d2b64" /></g>,
    <g><path d="M27 16c5-6 11-9 18-10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" /><path d="M10 74c24 9 56 9 80 0" fill="none" stroke={INK} stroke-width="8" stroke-linecap="round" /><path d="M10 74c24 9 56 9 80 0" fill="none" stroke="#ff8b1f" stroke-width="3" stroke-linecap="round" /></g>,
  ],
  [
    <path d="M50-14l7 12 12-8 2 14 14-3-3 14 15 3-9 11 12 9-13 7 8 12-14 3 3 14-14-1-1 14H31l-1-14-14 1 3-14-14-3 8-12L0 38l12-9-9-11 15-3-3-14 14 3 2-14 12 8z" fill="#ffc531" stroke={INK} stroke-width="4" stroke-linejoin="round" />,
    <g />,
  ],
  // Ears, horns and hair
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M31 14C20-4 2-2 1 14c0 14 16 19 20 9 2-6-6-9-8-4 0-9 10-7 14 3zM69 14C80-4 98-2 99 14c0 14-16 19-20 9-2-6 6-9 8-4 0-9-10-7-14 3z" fill="#b9a58a" /><path d="M20 1l-3 7M9 4l3 6M3 13l7 1M80 1l3 7M91 4l-3 6M97 13l-7 1" fill="none" stroke-width="2.500" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d={o(22, 7, 14) + o(78, 7, 14)} fill="#b9bccb" /><path d={o(23, 8, 7) + o(77, 8, 7)} fill="#ff9fd0" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M33 13C20 6 8 14 8 28c0 12 5 20 11 18 6-3 4-14 9-22zM67 13c13-7 25 1 25 15 0 12-5 20-11 18-6-3-4-14-9-22z" fill="#8a5a33" /></g>,
  <g stroke={INK} stroke-width="3" stroke-linejoin="round"><path d={o(20, 28, 10)} fill="#ff2f55" /><path d={o(28, 14, 11)} fill="#ff8b1f" /><path d={o(43, 6, 11)} fill="#ffe11f" /><path d={o(59, 6, 11)} fill="#58e02f" /><path d={o(73, 14, 11)} fill="#2c8de7" /><path d={o(81, 28, 10)} fill="#c04bff" /></g>,
  <path d="M20 27l-8-3M24 18l-8-7M32 12l-5-9M42 9L40-2M51 8V-3M60 9l3-11M69 13l6-9M77 19l8-6M81 28l8-3" {...line} stroke-width="3.500" />,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M24 25L21-3l9 5 6-7 7 6 7-7 7 7 7-6 6 7 9-5-3 28c-5-7-9-9-14-10-8-1-16-1-24 0-5 1-9 3-14 10z" fill="#ffd968" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M19 35L4 24l14-3L8 2l19 9L33-14l12 20 6-26 8 26L70-12l5 23 18-8-9 18 13 5-16 9c-4-11-12-18-31-18S23 24 19 35z" fill="#8fe3ff" /><path d="M35-3l4 10M52-9v12M67-2l-3 9" fill="none" stroke="#fff" stroke-width="3" /></g>,
  [<g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M14 54h16v13H14zM70 54h16v13H70z" fill="#8d93a5" /><path d="M7 51h8v19H7zM85 51h8v19h-8z" fill="#666c80" /></g>, <g />],
  // Food on the head
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M25-6c16-8 34-8 50 0L51 23z" fill="#ffd14a" /><path d="M22-3c16-10 40-10 56 0l-2-8c-16-9-36-9-52 0z" fill="#d98a3a" /><path d={o(42, 1, 4) + o(57, 2, 4) + o(50, 11, 3.500)} fill="#e23b34" stroke-width="2" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M20 14L70-14c7 6 9 15 8 27-19 4-39 4-58 1z" fill="#ffc531" /><path d="M20 14c19 3 39 3 58-1l-1 9c-19 4-38 4-56 0z" fill="#ffab1a" /><path d={o(52, 6, 5) + o(67, 1, 4) + o(38, 11, 3)} fill="#e08a00" stroke-width="2" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M50-7c-20-6-29 4-28 15s14 15 28 15 27-4 28-15-8-21-28-15z" fill="#ff8b1f" /><path d="M40-7c-7 9-7 20-1 29M60-7c7 9 7 20 1 29" fill="none" stroke-width="3" /><path d="M48-7c0-6 2-10 9-13l4 4c-5 2-6 5-6 9z" fill="#2f9e44" /><path d="M42 6l4-4 3 4M54 6l4-4 3 4M42 13c5 4 11 4 16 0" fill="none" stroke-width="3" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M39 18c-4-14 3-28 20-33 4 3 5 6 4 9-6 6-7 14-9 25-5 2-10 2-15-1z" fill="#ff3b3b" /><path d="M57-14c0-5 4-7 8-6l1 5-3 6z" fill="#2f9e44" /><path d="M46 4c1-4 3-7 6-10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M24 23c-5-7 0-12 6-12-3-7 2-11 9-10-1-7 5-9 7-15 5 3 11 7 9 13 8-2 12 5 8 11 8 0 13 6 9 13-16 4-32 4-48 0z" fill="#7a4a24" /><path d="M35 11c9 3 20 3 28 0M42 1c5 2 9 2 14 0" fill="none" stroke-width="3" /><path d="M20-2v.1M80 0v.1M75-9v.1" stroke-width="4" stroke-linecap="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M66 22V-4c0-13-24-13-23 1" fill="none" stroke-width="14" stroke-linecap="round" /><path d="M66 22V-4c0-13-24-13-23 1" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" /><path d="M63 17l6-5M63 7l6-5M64-5l5-5M54-14l3 6M43-8l5 4" fill="none" stroke="#ff3b3b" stroke-width="4" /></g>,
  // Friends and costumes
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M27 20C24 0 35-13 50-13S76 0 73 20c-3 6-6 6-8 1-3 6-7 6-9 0-3 7-9 7-11 0-3 6-6 5-9 0-2 5-6 5-9-1z" fill="#58e02f" /><path d="M41 2v3M59 2v3" stroke-linecap="round" stroke-width="5" /><path d="M43 10c4 4 10 4 14 0" fill="none" stroke-linecap="round" /><path d="M36-2c2-4 5-6 8-7" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M23 20C26-4 48-16 84-10c-4 5-10 6-12 10 3 6 4 13 5 20z" fill="#2f9e44" /><path d="M18 21l8-9 7 7 8-8 9 8 9-8 8 8 7-7 8 9c-21 6-43 6-64 0z" fill="#ff3b3b" /><path d={o(87, -9, 5)} fill="#ffe11f" /></g>,
  <g stroke={INK} stroke-width="4" stroke-linejoin="round"><path d="M30 17C31 2 42-9 50-14c5 7 16 15 20 31-13 4-27 4-40 0z" fill="#2b3046" /><path d="M10 20c13-3 67-3 80 0-10 9-70 9-80 0z" fill="#2b3046" /><path d="M31 14c12 4 26 4 38 0" fill="none" stroke="#58e02f" stroke-width="5" /><path d="M46 11h9v8h-9z" fill="#ffc531" stroke-width="2.500" /></g>,
]

/** Shoulders and head. The colour is its own drawing, a little off the outline, as if filled in by hand. */
const SHAPE = 'M8 97c4-14 16-20 30-22l24-1c15 3 26 9 30 23z'
const HEAD = 'M51 12c20 0 30 12 30 31S68 77 49 77 19 63 19 42s12-30 32-30z'
const body = (paint: string): JSX.Element => (
  <g>
    <path d={SHAPE} fill={paint} />
    <path d="M8 97c4-14 16-20 30-22l24-1c15 3 26 9 30 23" {...line} />
    <path d={HEAD} fill={paint} stroke={INK} stroke-width="5" />
    <path d="M75 34c3 15-3 30-17 36" fill="none" stroke="#000" stroke-width="6" stroke-linecap="round" opacity=".13" />
    <path d="M27 33c2-6 5-10 10-13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".5" />
    <path d="M78 92c-3-5-7-8-12-10" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round" opacity=".13" />
  </g>
)
const BODIES = new Map<string, JSX.Element>()

/** So dark that black features need a light edge. */
const DARK = new Set([12, 19, 24, 26, 29, 30, 32, 38])

/** How far a point of a face moves, on a drawing 100 wide. */
const AMP = 1

export function AvatarFace({ avatar }: { avatar: Avatar }): JSX.Element {
  const id = `skin${useId()}`
  // A look from a newer version of the page may have parts this one does not know.
  const skin = SKINS[avatar[0]] ?? SKINS[0]!
  const [eyes, mouth, hat] = [EYES[avatar[1]] ?? EYES[0]!, MOUTHS[avatar[2]] ?? MOUTHS[0]!, HATS[avatar[3]] ?? null]
  const [back, front] = Array.isArray(hat) ? hat : [null, hat]
  const paint = typeof skin === 'string' ? skin : `url(#${id})`
  if (typeof skin === 'string' && !BODIES.has(skin)) BODIES.set(skin, body(skin))
  return (
    <svg class="avatar" viewBox="0 -10 100 108" aria-hidden="true">
      {typeof skin !== 'string' && (
        <pattern id={id} width={skin.size} height={skin.size} patternUnits="userSpaceOnUse">
          <path d={`M0 0h${skin.size}v${skin.size}H0z`} fill={skin.base} />
          <Boil amp={AMP}>{skin.marks}</Boil>
        </pattern>
      )}
      {back && <g key={`back${avatar[3]}`} class="part"><Boil amp={AMP}>{back}</Boil></g>}
      <Boil amp={AMP}>{BODIES.get(paint) ?? body(paint)}</Boil>
      {DARK.has(avatar[0]) && <g class="glow"><Boil amp={0.6}>{eyes}</Boil><Boil amp={0.75}>{mouth}</Boil></g>}
      <g key={`eyes${avatar[1]}`} class="part"><Boil amp={0.6}>{eyes}</Boil></g>
      <g key={`mouth${avatar[2]}`} class="part"><Boil amp={0.75}>{mouth}</Boil></g>
      {front && <g key={`hat${avatar[3]}`} class="part"><Boil amp={AMP}>{front}</Boil></g>}
    </svg>
  )
}

// The server needs the counts without the drawings, so they are written down twice.
if (import.meta.env.DEV && String([SKINS, EYES, MOUTHS, HATS].map((list) => list.length)) !== String(AVATAR_PARTS)) {
  console.error('AVATAR_PARTS in shared/protocol.ts does not match', [SKINS, EYES, MOUTHS, HATS].map((list) => list.length))
}
