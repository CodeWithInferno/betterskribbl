import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { waitUntil } from '@vercel/functions'
import sirv from 'sirv'
import { WebSocketServer, type WebSocket } from 'ws'
import { LANGUAGES, type Avatar, type ClientMessage, type Language, type ServerMessage } from '../shared/protocol.ts'
import { Database, SERVER_ID } from './db.ts'
import { RateLimit, TokenBucket } from './limits.ts'
import { isCode, Registry } from './registry.ts'
import type { Player, Room } from './room.ts'

const PORT = Number(process.env.PORT ?? 3100)
/** How many proxies in front of this server add to X-Forwarded-For. 0 = none, use the socket. */
const PROXY_HOPS = Number(process.env.PROXY_HOPS ?? (process.env.VERCEL ? 1 : 0))
const HEARTBEAT_MS = 12_000
/** A browser this far behind gets dropped; it reconnects and receives the current state instead. */
const MAX_BUFFERED_BYTES = 1_000_000

const database = process.env.DATABASE_URL ? new Database(process.env.DATABASE_URL) : null
if (!database) console.warn('DATABASE_URL is not set: rooms will not survive a restart')
/** Vercel runs this file as a function. It ends every connection after 5 minutes; closing a little
 * earlier ourselves lets the browser come straight back without noticing. */
const IS_VERCEL = Boolean(process.env.VERCEL)
const LONGEST_CONNECTION_MS = IS_VERCEL ? 285_000 : Infinity
const registry = new Registry(database, IS_VERCEL)

// Generous: a whole school or mobile network can share one address.
const newRooms = new RateLimit(100, 60_000)
// On Vercel one entrance can take many knocks, see `retry` in the protocol.
const joins = new RateLimit(1200, 60_000)
const KNOCKS_BEFORE_TAKING_OVER = 15
/** How long a browser may take to show it is still there before its seat is given to another tab. */
const SIGN_OF_LIFE_MS = 2000
const openSockets = new Map<string, number>()
const MAX_SOCKETS_PER_IP = 500

function ipOf(request: IncomingMessage): string {
  const direct = request.socket.remoteAddress ?? 'unknown'
  if (PROXY_HOPS === 0) return direct
  const chain = String(request.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  return chain.at(-PROXY_HOPS) ?? direct
}

/** Websites on another address that may use this server, such as https://example.com */
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '').split(',').map((x) => x.trim()).filter(Boolean)

function isOurs(request: IncomingMessage): boolean {
  const origin = request.headers.origin
  if (!origin || ALLOWED_ORIGINS.includes(origin)) return true
  try {
    const host = new URL(origin).host
    return host === request.headers.host || host === request.headers['x-forwarded-host']
  } catch {
    return false
  }
}

// ---------------------------------------------------------------- http

const dist = fileURLToPath(new URL('../dist', import.meta.url))
const files = existsSync(dist)
  ? sirv(dist, {
      setHeaders: (response, path) => {
        response.setHeader('Cache-Control', path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache')
      },
    })
  : null
/** Every room is the same page. */
const ROOM_PATH = /^\/r\/[^/]+\/?$/
const notFoundPage = existsSync(`${dist}/404.html`) ? readFileSync(`${dist}/404.html`) : 'Not found'

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  response.end(JSON.stringify(body))
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  let text = ''
  for await (const chunk of request) {
    text += chunk
    if (text.length > 4000) throw new Error('too large')
  }
  const body: unknown = JSON.parse(text)
  if (typeof body !== 'object' || body === null) throw new Error('not an object')
  return body as Record<string, unknown>
}

async function api(request: IncomingMessage, response: ServerResponse, path: string): Promise<void> {
  if (path === '/api/health') return reply(response, registry.isClosing ? 503 : 200, { ok: !registry.isClosing, server: SERVER_ID.slice(0, 8), connections: sockets.clients.size, ...registry.counts })
  const makesRoom = path === '/api/rooms' || path === '/api/play'
  if (request.method !== 'POST' || !makesRoom) return reply(response, 404, { error: 'not found' })
  if (!isOurs(request)) return reply(response, 403, { error: 'forbidden' })
  const ip = ipOf(request)
  if (!newRooms.allow(ip)) return reply(response, 429, { error: 'slow down' })
  let body: Record<string, unknown>
  try {
    body = await readJson(request)
  } catch {
    return reply(response, 400, { error: 'bad request' })
  }
  const language = (Object.hasOwn(LANGUAGES, String(body.language)) ? body.language : 'en') as Language
  if (path === '/api/play') {
    const code = await registry.matchPublic(language, ip, body.not)
    return code ? reply(response, 200, { code }) : reply(response, 503, { error: 'busy' })
  }
  const created = await registry.createPrivate(String(body.name ?? ''), body.avatar as Avatar, language, ip)
  return created ? reply(response, 200, created) : reply(response, 503, { error: 'busy' })
}

const server = createServer((request, response) => {
  const path = (request.url ?? '/').split('?')[0]!
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('X-Frame-Options', 'DENY')
  // Another website learns that a visitor came from this one, never from which room.
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'",
  )
  const origin = request.headers.origin
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader('Vary', 'Origin')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    response.setHeader('Access-Control-Max-Age', '86400')
    if (request.method === 'OPTIONS') return void response.writeHead(204).end()
  }
  if (path.startsWith('/api/')) {
    api(request, response, path).catch((error) => {
      console.error('api failed:', error)
      if (!response.headersSent) reply(response, 500, { error: 'server error' })
    })
  } else if (files) {
    if (ROOM_PATH.test(path)) request.url = '/room.html'
    // An address that is no page says so, instead of showing the first page under a wrong name.
    files(request, response, () => void response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }).end(notFoundPage))
  } else reply(response, 404, { error: 'run npm run build first' })
})

// ---------------------------------------------------------------- game connections

const sockets = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 })
const alive = new WeakSet<WebSocket>()

server.on('upgrade', (request, socket, head) => {
  const ip = ipOf(request)
  const refused = request.url !== '/ws' || !isOurs(request) || (openSockets.get(ip) ?? 0) >= MAX_SOCKETS_PER_IP
  if (refused) {
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
    return
  }
  // Strokes are many tiny packets: send each at once instead of letting the system collect them.
  if ('setNoDelay' in socket) (socket as import('node:net').Socket).setNoDelay(true)
  sockets.handleUpgrade(request, socket, head, (ws) => connected(ws, ip))
})

function connected(ws: WebSocket, ip: string): void {
  openSockets.set(ip, (openSockets.get(ip) ?? 0) + 1)
  alive.add(ws)
  let room: Room | null = null
  let seatId = ''
  let isJoining = false
  let hasLeft = false
  const messages = new TokenBucket(80, 60)
  // Faster than people type, too slow for a script that tries every word.
  const chats = new TokenBucket(6, 1)

  // Vercel puts the process to sleep after the last connection, but not before this promise is done.
  let finished = (): void => {}
  waitUntil(new Promise<void>((done) => (finished = done)))
  const tooLong = LONGEST_CONNECTION_MS < Infinity ? setTimeout(() => ws.close(1012, 'reconnect'), LONGEST_CONNECTION_MS * (0.8 + Math.random() * 0.2)) : undefined

  const player: Player = {
    send(message: ServerMessage): void {
      if (ws.readyState !== ws.OPEN) return
      if (ws.bufferedAmount > MAX_BUFFERED_BYTES) return ws.terminate()
      ws.send(JSON.stringify(message))
    },
    close(): void {
      ws.close()
    },
    isThere(): Promise<boolean> {
      if (ws.readyState !== ws.OPEN) return Promise.resolve(false)
      return new Promise((answer) => {
        const done = (isThere: boolean) => (): void => {
          clearTimeout(timer)
          ws.off('pong', heard).off('message', heard).off('close', gone)
          answer(isThere)
        }
        const heard = done(true)
        const gone = done(false)
        const timer = setTimeout(gone, SIGN_OF_LIFE_MS)
        ws.on('pong', heard).on('message', heard).on('close', gone)
        ws.ping()
      })
    },
  }

  async function join(message: Extract<ClientMessage, { t: 'join' }>): Promise<void> {
    if (room || isJoining) return
    if (!isCode(message.code)) return player.send({ t: 'refused', reason: 'gone' })
    if (!joins.allow(ip)) return player.send({ t: 'retry', soon: false })
    isJoining = true
    const seat = typeof message.seat === 'string' ? message.seat.slice(0, 64) : null
    let isFirm = message.firm === true
    let found = await registry.find(message.code, message.knocks > KNOCKS_BEFORE_TAKING_OVER)
    // The tab that had this seat may have lost its signal and been closed without a word: then the
    // seat is still this player's. A tab that answers keeps it.
    const sitting = seat && !isFirm && typeof found === 'object' ? found.sittingAt(seat) : undefined
    if (sitting) {
      isFirm = !(await sitting.isThere())
      found = await registry.find(message.code, message.knocks > KNOCKS_BEFORE_TAKING_OVER)
    }
    isJoining = false
    if (ws.readyState !== ws.OPEN) return
    if (found === 'busy') return player.send({ t: 'retry', soon: IS_VERCEL && !registry.isClosing })
    if (found === 'gone') return player.send({ t: 'refused', reason: 'gone' })
    const result = found.join({ seat, firm: isFirm, name: message.name, avatar: message.avatar, ip }, player, Date.now())
    if (result === 'full' || result === 'banned') return player.send({ t: 'refused', reason: result })
    room = found
    seatId = result
  }

  ws.on('pong', () => alive.add(ws))
  ws.on('error', () => ws.terminate())
  ws.on('message', (raw) => {
    alive.add(ws)
    // Only a script sends this fast; a real browser is held far below by its own batching.
    if (!messages.take()) return ws.close(1008, 'too many messages')
    let message: ClientMessage
    try {
      message = JSON.parse(String(raw))
    } catch {
      return ws.close(1003, 'not json')
    }
    if (typeof message !== 'object' || message === null) return
    try {
      if (message.t === 'ping') player.send({ t: 'pong' })
      else if (message.t === 'join') join(message).catch((error) => {
        console.error('join failed:', error)
        ws.close()
      })
      else if (room && !hasLeft) {
        if (message.t === 'chat' && !chats.take()) {
          player.send({ t: 'ack', id: Number(message.id) || 0 })
          const line = { kind: 'info', from: null, name: '', text: 'Too fast, that one was not sent', inside: false } as const
          return player.send({ t: 'chat', line: { id: -Date.now(), ...line } })
        }
        room.handle(seatId, message, Date.now())
        if (message.t === 'leave') {
          hasLeft = true
          ws.close()
        }
      }
    } catch (error) {
      console.error('message failed:', message.t, error)
    }
  })
  ws.on('close', () => {
    const left = (openSockets.get(ip) ?? 1) - 1
    if (left > 0) openSockets.set(ip, left)
    else openSockets.delete(ip)
    clearTimeout(tooLong)
    room?.disconnected(seatId, player, Date.now())
    const saved = room ? registry.putBack(room) : Promise.resolve()
    void saved.finally(finished)
  })
}

const heartbeat = setInterval(() => {
  for (const ws of sockets.clients) {
    if (!alive.has(ws)) ws.terminate()
    else {
      alive.delete(ws)
      ws.ping()
    }
  }
}, HEARTBEAT_MS)

// ---------------------------------------------------------------- start and stop

/** Save every room first, then drop connections: browsers reconnect to the next server and go on. */
async function stop(): Promise<void> {
  if (registry.isClosing) return
  console.log('stopping, handing over', registry.counts)
  clearInterval(heartbeat)
  await Promise.race([registry.close(), new Promise((r) => setTimeout(r, 8000))])
  for (const ws of sockets.clients) ws.close(1012, 'restarting')
  server.close()
  await database?.close().catch(() => {})
  setTimeout(() => process.exit(0), 500)
}
process.on('SIGTERM', () => void stop())
process.on('SIGINT', () => void stop())

if (!IS_VERCEL) server.listen(PORT, () => console.log(`listening on http://localhost:${PORT}`))
export default server
