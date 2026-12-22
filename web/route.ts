import { signal } from '@preact/signals'

export const path = signal(location.pathname)
/** Rooms this tab may enter without asking for a name first. */
export const readyToJoin = signal<string | null>(null)

window.addEventListener('popstate', () => (path.value = location.pathname))

export function go(to: string, isReady = false): void {
  history.pushState(null, '', to)
  readyToJoin.value = isReady ? to : null
  path.value = to
}
