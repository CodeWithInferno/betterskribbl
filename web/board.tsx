import type { JSX } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { HEIGHT, OP, PALETTE, WIDTH } from '../shared/protocol.ts'
import type { Connection } from './net.ts'
import { Raster } from './raster.ts'
import { preferences } from './storage.ts'
import { color, otherColor, size, tool } from './tools.ts'

/** Points closer than this add nothing to the line, only traffic. In canvas pixels. */
const MIN_STEP = 3

export function Board({ connection, canDraw }: { connection: Connection; canDraw: boolean }): JSX.Element {
  const canvas = useRef<HTMLCanvasElement>(null)
  const cursor = useRef<HTMLDivElement>(null)
  const picture = useRef<Raster | null>(null)
  const stroke = useRef<{ pointer: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const raster = (picture.current = new Raster(canvas.current!))
    connection.canvas = {
      reset: (actions) => raster.reset(actions),
      apply: (op) => raster.apply(op, connection.actions),
    }
    raster.reset(connection.actions)
    return () => {
      connection.canvas = null
    }
  }, [connection])

  useEffect(() => {
    if (!canDraw) stroke.current = null
  }, [canDraw])

  /** Where on the picture, whatever size it has on this screen. */
  function locate(event: PointerEvent, box: DOMRect): [number, number] {
    const clamp = (n: number, max: number): number => Math.round(Math.max(-200, Math.min(max + 200, n)))
    return [
      clamp(((event.clientX - box.left) / box.width) * WIDTH, WIDTH),
      clamp(((event.clientY - box.top) / box.height) * HEIGHT, HEIGHT),
    ]
  }

  function moveCursor(event: PointerEvent, box: DOMRect): void {
    const ring = cursor.current
    if (!ring) return
    const isShown = canDraw && event.pointerType !== 'touch' && tool.value === 'brush'
    ring.style.display = isShown ? 'block' : 'none'
    if (!isShown) return
    const across = Math.max(4, (size.value / WIDTH) * box.width)
    ring.style.width = ring.style.height = `${across}px`
    ring.style.background = PALETTE[color.value]!
    ring.style.transform = `translate(${event.clientX - box.left - across / 2}px, ${event.clientY - box.top - across / 2}px)`
  }

  function down(event: PointerEvent): void {
    if (!canDraw || stroke.current || (event.button !== 0 && event.button !== 2)) return
    event.preventDefault()
    const box = canvas.current!.getBoundingClientRect()
    const [x, y] = locate(event, box)
    const ink = event.button === 2 ? otherColor.value : color.value
    if (tool.value === 'fill') {
      // Filling with the colour that is there changes nothing, and undo would seem broken.
      if (x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT && picture.current?.colorAt(x, y) !== ink) connection.draw([OP.fill, ink, x, y])
      return
    }
    canvas.current!.setPointerCapture(event.pointerId)
    stroke.current = { pointer: event.pointerId, x, y }
    connection.draw([OP.begin, ink, size.value, x, y])
  }

  function move(event: PointerEvent): void {
    const box = canvas.current!.getBoundingClientRect()
    moveCursor(event, box)
    const current = stroke.current
    if (!current || current.pointer !== event.pointerId || !canDraw) return
    // A fast finger produces several positions per screen refresh; use them all for a true curve.
    // Shift: one straight line, drawn when the button is let go.
    if (event.shiftKey) return
    const all = event.getCoalescedEvents?.() ?? []
    const points: number[] = []
    const isPressed = event.pointerType === 'pen' && preferences.value.pressure
    for (const step of all.length > 0 ? all : [event]) {
      const [x, y] = locate(step, box)
      if (Math.abs(x - current.x) + Math.abs(y - current.y) < MIN_STEP) continue
      current.x = x
      current.y = y
      if (isPressed) points.push(x, y, Math.max(2, Math.round(size.value * (0.25 + step.pressure * 1.25))))
      else points.push(x, y)
    }
    if (points.length > 0) connection.draw([isPressed ? OP.pressed : OP.points, ...points])
  }

  function up(event: PointerEvent): void {
    if (stroke.current?.pointer !== event.pointerId) return
    const { x: fromX, y: fromY } = stroke.current
    stroke.current = null
    if (!canDraw) return
    if (event.shiftKey && event.type === 'pointerup') {
      const [x, y] = locate(event, canvas.current!.getBoundingClientRect())
      if (x !== fromX || y !== fromY) connection.draw([OP.points, x, y])
    }
    connection.draw([OP.end])
  }

  return (
    <div class={canDraw ? `board drawing ${tool.value}` : 'board'}>
      <canvas
        ref={canvas}
        aria-label="Drawing"
        // iPhones start selecting text after a long press unless the touch itself is refused.
        onTouchStart={(event) => canDraw && event.preventDefault()}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={() => cursor.current && (cursor.current.style.display = 'none')}
        onContextMenu={(event) => event.preventDefault()}
      />
      <div ref={cursor} class="cursor" />
    </div>
  )
}
