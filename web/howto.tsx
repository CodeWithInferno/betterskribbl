import type { JSX } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { Avatar } from '../shared/protocol.ts'
import { AvatarFace } from './avatar.tsx'
import { Boil } from './boil.tsx'
import { Doodle, Thumb } from './icons.tsx'

const SLIDE_MS = 4200
const ink = { fill: 'none', stroke: '#111', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const

const PEOPLE: Avatar[] = [[3, 0, 1, 55], [1, 29, 0, 1], [5, 0, 2, 57], [8, 43, 0, 58]]

const HAND = <path d="M16 46c-6-6-11-13-9-16s7 0 10 5L14 9c0-6 8-7 9-1l3 15c2-4 8-3 8 1 3-3 8-1 8 3 4-2 7 1 7 5l-2 14c-4 8-24 9-31 0z" fill="#fff" stroke="#111" stroke-width="4" stroke-linejoin="round" />
const SHAPE = 'M36 22c2 34 26 60 72 58 6-1 8-7 4-11C82 66 60 48 52 18c-1-4-6-5-8-3-3-1-8 3-8 7z'
const BANANA = <g><path d={SHAPE} fill="#ffe11f" /><path d={SHAPE} {...ink} /><path d="M44 15l-1-8M46 24c6 24 22 40 52 47" {...ink} stroke-width="3.500" /></g>
/** Drawn line by line: the dashes are as long as the whole. */
const SKETCH = <path d={`${SHAPE}M44 15l-1-8M46 24c6 24 22 40 52 47`} pathLength="1" stroke-dasharray="1" {...ink} />

const Banana = (): JSX.Element => <svg class="banana" viewBox="24 0 102 92"><Boil amp={0.8}>{BANANA}</Boil></svg>

const SLIDES: { text: string; scene: () => JSX.Element }[] = [
  {
    text: "It's your turn! Pick one of the three words.",
    scene: () => (
      <div class="scene board-scene">
        <b>Choose a word</b>
        <p><i>rocket</i><i class="chosen">banana</i><i>ghost</i></p>
        <svg class="hand" viewBox="0 0 54 56"><Boil amp={0.8}>{HAND}</Boil></svg>
      </div>
    ),
  },
  {
    text: 'Draw it for the others. No letters, no numbers!',
    scene: () => (
      <div class="scene paper-scene">
        <svg class="sketch" viewBox="24 0 102 92"><Boil amp={0.8}>{SKETCH}</Boil></svg>
        <Doodle name="pencil" />
      </div>
    ),
  },
  {
    text: 'Everyone else tries to guess what you are drawing.',
    scene: () => (
      <div class="scene guess-scene">
        <span class="said">moon?</span><span class="said">boat?</span><span class="said right">banana!</span>
        {PEOPLE.slice(0, 3).map((avatar) => <AvatarFace key={avatar[0]} avatar={avatar} />)}
      </div>
    ),
  },
  {
    text: 'Then it is your turn to guess. Be quick: faster is worth more points!',
    scene: () => (
      <div class="scene paper-scene type-scene">
        <Banana />
        <div><span class="said right">+500</span><span class="typed">banana</span></div>
        <Thumb up />
      </div>
    ),
  },
  {
    text: 'Whoever has the most points after the last round wins.',
    scene: () => (
      <div class="scene podium-scene">
        {[1, 0, 2].map((place) => (
          <div key={place} class={`step-${place + 1}`}>
            {place === 0 && <Doodle name="crown" />}
            <AvatarFace avatar={PEOPLE[[3, 0, 1][place]!]!} /><b>{place + 1}</b>
          </div>
        ))}
      </div>
    ),
  },
]

/** Goes on by itself until somebody picks a slide. */
export function HowToPlay(): JSX.Element {
  const [at, setAt] = useState(0)
  const [isPicked, setPicked] = useState(false)
  useEffect(() => {
    if (isPicked || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => !document.hidden && setAt((n) => (n + 1) % SLIDES.length), SLIDE_MS)
    return () => clearInterval(timer)
  }, [isPicked])
  const Scene = SLIDES[at]!.scene
  const pick = (n: number): void => {
    setPicked(true)
    setAt(n)
  }
  return (
    <div class="slides">
      <div class="slide" aria-hidden="true" onClick={() => pick((at + 1) % SLIDES.length)}><Scene key={at} /></div>
      {/* All of them take their place, so the page does not jump when a longer one comes. */}
      <ol>{SLIDES.map(({ text }, i) => <li key={i} class={i === at ? 'now' : ''}>{text}</li>)}</ol>
      <div class="dots">{SLIDES.map((_, i) => <button key={i} type="button" class={i === at ? 'on' : ''} aria-label={`Step ${i + 1} of ${SLIDES.length}`} aria-current={i === at ? 'step' : undefined} onClick={() => pick(i)} />)}</div>
    </div>
  )
}
