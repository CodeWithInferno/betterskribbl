import { signal } from '@preact/signals'

export const path = signal(location.pathname)
/** Usually the server that sent this page. Elsewhere when the website is hosted on its own. */
export const GAME_SERVER = (import.meta.env.VITE_GAME_SERVER as string | undefined)?.replace(/\/$/, '') || location.origin
/** Rooms this tab may enter without asking for a name first. */
export const readyToJoin = signal<string | null>(null)

window.addEventListener('popstate', () => (path.value = location.pathname))

/** A room this tab has just made, which still needs its settings. */
export const newRoom = signal<string | null>(null)

export function go(to: string, isReady = false): void {
  history.pushState(null, '', to)
  readyToJoin.value = isReady ? to : null
  path.value = to
}
