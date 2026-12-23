import '@fontsource-variable/grandstander'
import '@fontsource-variable/nunito'
import './styles.css'
import { render, type JSX } from 'preact'
import { startBeat, Wiggle } from './boil.tsx'
import { Home, ProfileEditor } from './home.tsx'
import { Logo } from './icons.tsx'
import { RoomPage } from './room.tsx'
import { go, path, readyToJoin } from './route.ts'
import { unlockSound } from './sound.ts'
import { readSeat } from './storage.ts'
import { followViewport } from './viewport.ts'

function App(): JSX.Element {
  const code = /^\/r\/([A-Za-z0-9]{1,12})\/?$/.exec(path.value)?.[1]?.toUpperCase()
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
        <button class="primary big" type="submit"><Wiggle>Join room</Wiggle></button>
        <button class="second big" type="button" onClick={() => go('/')}>Back</button>
      </form>
    </main>
  )
}

followViewport()
startBeat()
for (const event of ['pointerdown', 'keydown'] as const) window.addEventListener(event, unlockSound)
render(<App />, document.getElementById('app')!)
