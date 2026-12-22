import { BRUSH_SIZES, HEIGHT, OP, PALETTE, WIDTH, type Op } from '../shared/protocol.ts'

const MARGIN = 400

/** Browsers are not trusted: every number in a drawing op is checked before anyone else receives it. */
export function isValidOp(op: unknown): op is Op {
  if (!Array.isArray(op) || op.length === 0 || op.length > 2001) return false
  if (!op.every((n) => Number.isInteger(n))) return false
  const isPoint = (x: number, y: number): boolean =>
    x >= -MARGIN && x <= WIDTH + MARGIN && y >= -MARGIN && y <= HEIGHT + MARGIN
  const isColor = (c: number): boolean => c >= 0 && c < PALETTE.length
  switch (op[0]) {
    case OP.begin:
      return op.length === 5 && isColor(op[1]) && (BRUSH_SIZES as readonly number[]).includes(op[2]) && isPoint(op[3], op[4])
    case OP.points: {
      if (op.length < 3 || op.length % 2 === 0) return false
      for (let i = 1; i < op.length; i += 2) if (!isPoint(op[i], op[i + 1])) return false
      return true
    }
    case OP.pressed: {
      if (op.length < 4 || op.length % 3 !== 1) return false
      for (let i = 1; i < op.length; i += 3) {
        if (!isPoint(op[i], op[i + 1]) || op[i + 2] < 2 || op[i + 2] > 200) return false
      }
      return true
    }
    case OP.fill:
      return op.length === 4 && isColor(op[1]) && op[2] >= 0 && op[2] < WIDTH && op[3] >= 0 && op[3] < HEIGHT
    case OP.end:
    case OP.undo:
    case OP.clear:
      return op.length === 1
    default:
      return false
  }
}
