import type { JSX } from 'preact'
import { signal } from '@preact/signals'
import { useEffect, useRef } from 'preact/hooks'
import { HEIGHT, WIDTH } from '../shared/protocol.ts'
import { Dialog } from './dialog.tsx'
import { Icon } from './icons.tsx'
import type { Connection, Drawing } from './net.ts'
import { Raster } from './raster.ts'

/** One full-size canvas for all pictures: each is painted on it, then copied where it is needed. */
let canvas: HTMLCanvasElement | null = null
let raster: Raster | null = null
function paint(drawing: Drawing): Raster {
  canvas ??= document.createElement('canvas')
  raster ??= new Raster(canvas)
  raster.reset(drawing.actions)
  return raster
}

async function save(drawing: Drawing): Promise<void> {
  paint(drawing).showNow()
  const blob = await new Promise<Blob | null>((done) => canvas!.toBlob(done, 'image/png'))
  if (!blob) return
  const name = `${drawing.word} by ${drawing.artist}`.replace(/[^\p{L}\p{N} +-]/gu, '').trim()
  const file = new File([blob], `${name}.png`, { type: 'image/png' })
  // On a phone the share sheet is where "Save to photos" lives.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch(() => {})
    return
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = file.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
}

/** Previews still to paint. A few per frame, so opening a long game's gallery does not freeze the page. */
const waiting: (() => void)[] = []
/** How much of a frame the previews may take. */
const FRAME_SHARE_MS = 8
let frame = 0
function paintWaiting(): void {
  const end = performance.now() + FRAME_SHARE_MS
  // At least one each frame, however long it takes.
  do {
    waiting.shift()?.()
  } while (waiting.length > 0 && performance.now() < end)
  frame = waiting.length > 0 ? requestAnimationFrame(paintWaiting) : 0
}
/** Returns how to take the job back, for a preview that is gone before its turn comes. */
function whenFree(job: () => void): () => void {
  waiting.push(job)
  frame ||= requestAnimationFrame(paintWaiting)
  return () => {
    const at = waiting.indexOf(job)
    if (at >= 0) waiting.splice(at, 1)
  }
}

function Picture({ drawing }: { drawing: Drawing }): JSX.Element {
  const small = useRef<HTMLCanvasElement>(null)
  useEffect(() => whenFree(() => small.current!.getContext('2d')!.putImageData(paint(drawing).half(), 0, 0)), [drawing])
  return (
    <li>
      <canvas ref={small} width={WIDTH / 2} height={HEIGHT / 2} aria-label={`${drawing.word}, drawn by ${drawing.artist}`} />
      <p><b>{drawing.word}</b><small>{drawing.artist}</small></p>
      <button aria-label={`Save ${drawing.word}`} title="Save as a picture" onClick={() => void save(drawing)}><Icon name="save" /></button>
    </li>
  )
}

/** Kept outside the button: the button goes away when the next turn starts, the open gallery must not. */
const isOpen = signal(false)

export function GalleryButton({ connection }: { connection: Connection }): JSX.Element | null {
  const count = connection.drawings.value.length
  if (count === 0) return null
  return <button class="gallery-button" onClick={() => (isOpen.value = true)}><Icon name="picture" />Drawings ({count})</button>
}

export function Gallery({ connection }: { connection: Connection }): JSX.Element | null {
  useEffect(() => () => void (isOpen.value = false), [])
  if (!isOpen.value) return null
  return (
    <Dialog title="Drawings" onClose={() => (isOpen.value = false)}>
      <ul class="gallery">{[...connection.drawings.value].reverse().map((d) => <Picture key={d.turn} drawing={d} />)}</ul>
    </Dialog>
  )
}
