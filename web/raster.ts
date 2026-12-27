/**
 * Paints actions onto a canvas, one palette index per pixel.
 *
 * The browser's own line drawing blurs edges differently on every device, so a flood fill would
 * leak on one phone and not on another. Here every device computes exactly the same pixels. The
 * picture is twice the usual size and scaled down on screen, which keeps edges smooth.
 */
import { HEIGHT, PALETTE, WIDTH, type Action, type Op, type Stroke } from '../shared/protocol.ts'

const COLORS = new Uint32Array(
  PALETTE.map((hex) => {
    const n = parseInt(hex.slice(1), 16)
    return ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0
  }),
)
const CHECKPOINT_EVERY = 10
const CHECKPOINTS_KEPT = 5

/** Turning by more than about 70 degrees. */
const isCorner = (ax: number, ay: number, bx: number, by: number): boolean =>
  ax * bx + ay * by < 0.35 * Math.sqrt((ax * ax + ay * ay) * (bx * bx + by * by))

export class Raster {
  private readonly pixels = new Uint8Array(WIDTH * HEIGHT)
  private readonly context: CanvasRenderingContext2D
  private readonly image: ImageData
  private readonly rgba: Uint32Array
  private readonly spans = new Int32Array(WIDTH * 8)
  /** Copies of the picture, so undo repaints a few actions and not all of them. */
  private checkpoints: { count: number; pixels: Uint8Array }[] = []
  /** How many points of the last stroke are painted already. */
  private painted = 0
  private left = 0
  private top = 0
  private right = WIDTH
  private bottom = HEIGHT
  private frame = 0

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = WIDTH
    canvas.height = HEIGHT
    this.context = canvas.getContext('2d', { alpha: false })!
    this.image = this.context.createImageData(WIDTH, HEIGHT)
    this.rgba = new Uint32Array(this.image.data.buffer)
    this.show()
  }

  colorAt(x: number, y: number): number {
    return this.pixels[y * WIDTH + x]!
  }

  /**
   * The picture at half size as pixels of its own, each the average of four. Scaling the canvas
   * onto another canvas is not safe when this one is painted again straight after: Safari makes
   * that copy late, from a canvas that already holds the next picture.
   */
  half(): ImageData {
    const { pixels } = this
    const image = new ImageData(WIDTH / 2, HEIGHT / 2)
    const out = new Uint32Array(image.data.buffer)
    for (let y = 0, to = 0; y < HEIGHT; y += 2) {
      for (let from = y * WIDTH, end = from + WIDTH; from < end; from += 2, to++) {
        const a = COLORS[pixels[from]!]!
        const b = COLORS[pixels[from + 1]!]!
        const c = COLORS[pixels[from + WIDTH]!]!
        const d = COLORS[pixels[from + WIDTH + 1]!]!
        // Red and blue lie sixteen bits apart, so one sum holds both without them touching.
        const redBlue = ((a & 0xff00ff) + (b & 0xff00ff) + (c & 0xff00ff) + (d & 0xff00ff)) >>> 2
        const green = ((a & 0xff00) + (b & 0xff00) + (c & 0xff00) + (d & 0xff00)) >>> 2
        out[to] = (0xff000000 | (redBlue & 0xff00ff) | (green & 0xff00)) >>> 0
      }
    }
    return image
  }

  reset(actions: Action[]): void {
    this.checkpoints = []
    this.repaint(actions)
  }

  apply(op: Op, actions: Action[]): void {
    if (op[0] === 4) {
      this.checkpoints = this.checkpoints.filter((c) => c.count <= actions.length)
      this.repaint(actions)
      return
    }
    const last = actions.at(-1)
    if (!last) return
    if (op[0] === 0 || op[0] === 3 || op[0] === 5) {
      const before = actions.at(-2)
      // The stroke before this one may never have been ended properly.
      if (before?.k === 'stroke') this.paintStroke(before)
      const done = actions.length - 1
      if (done > 0 && done % CHECKPOINT_EVERY === 0 && this.checkpoints.at(-1)?.count !== done) {
        this.checkpoints.push({ count: done, pixels: this.pixels.slice() })
        if (this.checkpoints.length > CHECKPOINTS_KEPT) this.checkpoints.shift()
      }
      this.painted = 0
    }
    this.paint(last)
    this.show()
  }

  private repaint(actions: Action[]): void {
    const from = this.checkpoints.at(-1)
    if (from) this.pixels.set(from.pixels)
    else this.pixels.fill(0)
    let start = from?.count ?? 0
    // Nothing before the last "clear" can be seen.
    for (let i = actions.length - 1; i > start; i--) if (actions[i]!.k === 'clear') start = i
    for (let i = start; i < actions.length; i++) {
      this.painted = 0
      this.paint(actions[i]!)
    }
    this.mark(0, 0, WIDTH, HEIGHT)
    this.show()
  }

  private paint(action: Action): void {
    if (action.k === 'stroke') this.paintStroke(action)
    else if (action.k === 'fill') this.fill(action.x, action.y, action.color)
    else {
      this.pixels.fill(0)
      this.mark(0, 0, WIDTH, HEIGHT)
    }
  }

  /** Curves through the middle of each pair of points, so a fast finger still gives a round line.
   * A sharp turn stays sharp: cutting it would open a closed shape, and a fill would leak out. */
  private paintStroke({ points, widths, color, size, done }: Stroke): void {
    const radiusAt = (i: number): number => (widths?.[i] ?? size) / 2
    const count = points.length / 2
    const x = (i: number): number => points[i * 2]!
    const y = (i: number): number => points[i * 2 + 1]!
    for (let i = this.painted; i < count; i++) {
      if (i === 0) this.line(x(0), y(0), x(0), y(0), radiusAt(0), color)
      else if (i === 1) this.line(x(0), y(0), (x(0) + x(1)) / 2, (y(0) + y(1)) / 2, radiusAt(1), color)
      else {
        const [cx, cy] = [x(i - 1), y(i - 1)]
        const [ax, ay, bx, by] = [(x(i - 2) + cx) / 2, (y(i - 2) + cy) / 2, (cx + x(i)) / 2, (cy + y(i)) / 2]
        if (isCorner(cx - ax, cy - ay, bx - cx, by - cy)) {
          this.line(ax, ay, cx, cy, radiusAt(i), color)
          this.line(cx, cy, bx, by, radiusAt(i), color)
        } else this.curve(ax, ay, cx, cy, bx, by, radiusAt(i), color)
      }
    }
    this.painted = Math.max(this.painted, count)
    if (done && count > 1) {
      const [px, py, lx, ly] = [x(count - 2), y(count - 2), x(count - 1), y(count - 1)]
      this.line((px + lx) / 2, (py + ly) / 2, lx, ly, radiusAt(count - 1), color)
    }
  }

  private curve(ax: number, ay: number, cx: number, cy: number, bx: number, by: number, radius: number, color: number): void {
    const length = Math.sqrt((cx - ax) ** 2 + (cy - ay) ** 2) + Math.sqrt((bx - cx) ** 2 + (by - cy) ** 2)
    const steps = Math.max(1, Math.min(24, Math.ceil(length / 12)))
    let [px, py] = [ax, ay]
    for (let i = 1; i <= steps; i++) {
      const t = i / steps
      const u = 1 - t
      const qx = u * u * ax + 2 * u * t * cx + t * t * bx
      const qy = u * u * ay + 2 * u * t * cy + t * t * by
      this.line(px, py, qx, qy, radius, color)
      ;[px, py] = [qx, qy]
    }
  }

  /** A thick line with round ends. The shape has no dents, so each pixel row is one run. */
  private line(ax: number, ay: number, bx: number, by: number, radius: number, color: number): void {
    const top = Math.max(0, Math.ceil(Math.min(ay, by) - radius))
    const bottom = Math.min(HEIGHT - 1, Math.floor(Math.max(ay, by) + radius))
    const length = Math.sqrt((bx - ax) ** 2 + (by - ay) ** 2)
    const nx = length > 0 ? (-(by - ay) / length) * radius : 0
    const ny = length > 0 ? ((bx - ax) / length) * radius : 0
    const corners = [ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny]
    for (let y = top; y <= bottom; y++) {
      let from = Infinity
      let to = -Infinity
      for (const [cx, cy] of [[ax, ay], [bx, by]] as const) {
        const dy = y - cy
        if (Math.abs(dy) > radius) continue
        const half = Math.sqrt(radius * radius - dy * dy)
        from = Math.min(from, cx - half)
        to = Math.max(to, cx + half)
      }
      if (length > 0) {
        for (let i = 0; i < 8; i += 2) {
          const [x1, y1, x2, y2] = [corners[i]!, corners[i + 1]!, corners[(i + 2) % 8]!, corners[(i + 3) % 8]!]
          if (y < Math.min(y1, y2) || y > Math.max(y1, y2) || y1 === y2) continue
          const cross = x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)
          from = Math.min(from, cross)
          to = Math.max(to, cross)
        }
      }
      const start = Math.max(0, Math.ceil(from))
      const end = Math.min(WIDTH - 1, Math.floor(to))
      if (start <= end) this.pixels.fill(color, y * WIDTH + start, y * WIDTH + end + 1)
    }
    this.mark(Math.min(ax, bx) - radius - 1, Math.min(ay, by) - radius - 1, Math.max(ax, bx) + radius + 2, Math.max(ay, by) + radius + 2)
  }

  private fill(startX: number, startY: number, color: number): void {
    const { pixels } = this
    const target = pixels[startY * WIDTH + startX]!
    if (target === color) return
    let stack = this.spans
    let size = 0
    stack[size++] = startY * WIDTH + startX
    let [left, top, right, bottom] = [startX, startY, startX, startY]
    while (size > 0) {
      const at = stack[--size]!
      if (pixels[at] !== target) continue
      const y = Math.floor(at / WIDTH)
      const row = y * WIDTH
      let from = at
      let to = at
      while (from > row && pixels[from - 1] === target) from--
      while (to < row + WIDTH - 1 && pixels[to + 1] === target) to++
      pixels.fill(color, from, to + 1)
      left = Math.min(left, from - row)
      right = Math.max(right, to - row)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
      for (const next of [-WIDTH, WIDTH]) {
        if ((next < 0 && y === 0) || (next > 0 && y === HEIGHT - 1)) continue
        for (let i = from + next; i <= to + next; i++) {
          if (pixels[i] !== target || (i > from + next && pixels[i - 1] === target)) continue
          if (size === stack.length) {
            const bigger = new Int32Array(stack.length * 2)
            bigger.set(stack)
            stack = bigger
          }
          stack[size++] = i
        }
      }
    }
    this.mark(left, top, right + 1, bottom + 1)
  }

  private mark(left: number, top: number, right: number, bottom: number): void {
    this.left = Math.max(0, Math.min(this.left, Math.floor(left)))
    this.top = Math.max(0, Math.min(this.top, Math.floor(top)))
    this.right = Math.min(WIDTH, Math.max(this.right, Math.ceil(right)))
    this.bottom = Math.min(HEIGHT, Math.max(this.bottom, Math.ceil(bottom)))
  }

  /** At most once per screen refresh, and only the part that changed. */
  private show(): void {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0
      this.showNow()
    })
  }

  showNow(): void {
    const { left, top, right, bottom, pixels, rgba } = this
    if (right <= left || bottom <= top) return
    for (let y = top; y < bottom; y++) {
      for (let i = y * WIDTH + left, end = y * WIDTH + right; i < end; i++) rgba[i] = COLORS[pixels[i]!]!
    }
    this.context.putImageData(this.image, 0, 0, left, top, right - left, bottom - top)
    ;[this.left, this.top, this.right, this.bottom] = [WIDTH, HEIGHT, 0, 0]
  }
}
