import '@fontsource-variable/grandstander'
import '@fontsource-variable/nunito'
import './styles.css'
import { effect } from '@preact/signals'
import { render, type JSX } from 'preact'
import { startBeat } from './boil.tsx'
import { Home, ProfileEditor } from './home.tsx'
import { Logo } from './icons.tsx'
import { RoomPage } from './room.tsx'
import { go, path, readyToJoin } from './route.ts'
import { unlockSound } from './sound.ts'
import { readSeat } from './storage.ts'
import { followViewport } from './viewport.ts'

const ROOM = /^\/r\/([A-Za-z0-9]{1,12})\/?$/

function App(): JSX.Element {
  const code = ROOM.exec(path.value)?.[1]?.toUpperCase()
  if (!code) return <Home />
  // Someone who was here before goes straight back in. A new guest picks a name first.
  const canEnter = readyToJoin.value === path.value || readSeat(code).seat !== null
  if (canEnter) return <RoomPage key={code} code={code} />
  return (
    <main class="home">
      <Logo />
      <form class="card" onSubmit={(e) => { e.preventDefault(); readyToJoin.value = path.value }}>
        <p class="invited">You're invited to room <code>{code}</code></p>
        <ProfileEditor />
        <button class="primary big" type="submit">Join room</button>
        <button class="second big" type="button" onClick={() => go('/')}>Back</button>
      </form>
    </main>
  )
}

followViewport()
startBeat()
// What can be read under the first page is part of the document itself, see index.html. A room has no place for it.
const more = document.getElementById('more')
if (more) effect(() => void (more.hidden = ROOM.test(path.value)))
for (const event of ['pointerdown', 'keydown'] as const) window.addEventListener(event, unlockSound)
render(<App />, document.getElementById('app')!)
