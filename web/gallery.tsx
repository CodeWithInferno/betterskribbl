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
function paint(drawing: Drawing): HTMLCanvasElement {
  canvas ??= document.createElement('canvas')
  raster ??= new Raster(canvas)
  raster.reset(drawing.actions)
  raster.showNow()
  return canvas
}

const label = ({ word }: Drawing): string => word.replace('+', ' + ')

async function save(drawing: Drawing): Promise<void> {
  const picture = paint(drawing)
  const blob = await new Promise<Blob | null>((done) => picture.toBlob(done, 'image/png'))
  if (!blob) return
  const name = `${label(drawing)} by ${drawing.artist}`.replace(/[^\p{L}\p{N} +-]/gu, '').trim()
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

function Picture({ drawing }: { drawing: Drawing }): JSX.Element {
  const small = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    // One per frame, so opening a long game's gallery does not freeze the page.
    const frame = requestAnimationFrame(() => {
      const context = small.current!.getContext('2d')!
      context.imageSmoothingQuality = 'high'
      context.drawImage(paint(drawing), 0, 0, WIDTH / 2, HEIGHT / 2)
    })
    return () => cancelAnimationFrame(frame)
  }, [drawing])
  return (
    <li>
      <canvas ref={small} width={WIDTH / 2} height={HEIGHT / 2} aria-label={`${label(drawing)}, drawn by ${drawing.artist}`} />
      <p><b>{label(drawing)}</b><small>{drawing.artist}</small></p>
      <button aria-label={`Save ${label(drawing)}`} title="Save as a picture" onClick={() => void save(drawing)}><Icon name="save" /></button>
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
