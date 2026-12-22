import type { JSX } from 'preact'
import type { Avatar } from '../shared/protocol.ts'

export const SKINS = ['#ff3b3b', '#ff8b1f', '#ffe11f', '#58e02f', '#1fd8a0', '#1fe5ff', '#4a78ff', '#c04bff', '#ff7fd4', '#b9753f', '#f5c9a0', '#e9ecf2']
const INK = '#111'
const line = { fill: 'none', stroke: INK, 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const
const white = { fill: '#fff', stroke: INK, 'stroke-width': 4 } as const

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
]
const HATS: (JSX.Element | null)[] = [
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
]

export function AvatarFace({ avatar }: { avatar: Avatar }): JSX.Element {
  const [skin, eyes, mouth, hat] = avatar
  return (
    <svg class="avatar" viewBox="0 -10 100 108" aria-hidden="true">
      <path d="M8 97c4-14 16-20 30-22l24-1c15 3 26 9 30 23" fill={SKINS[skin]} stroke={INK} stroke-width="5" stroke-linecap="round" />
      <path d="M51 12c20 0 30 12 30 31S68 77 49 77 19 63 19 42s12-30 32-30z" fill={SKINS[skin]} stroke={INK} stroke-width="5" />
      {EYES[eyes]}
      {MOUTHS[mouth]}
      {HATS[hat]}
    </svg>
  )
}
