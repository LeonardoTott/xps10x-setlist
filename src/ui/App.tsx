import { ConnectionError, ConnectionPill } from './components'
import { IconList, IconMusic, IconSliders } from './icons'
import { SetlistEditPage } from './pages/SetlistEditPage'
import { SetlistsPage } from './pages/SetlistsPage'
import { SettingsPage } from './pages/SettingsPage'
import { ShowPage } from './pages/ShowPage'
import { SongEditPage } from './pages/SongEditPage'
import { SongsPage } from './pages/SongsPage'
import { useRoute, type Route } from './router'
import { useXps } from './store'

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'setlists': return <SetlistsPage />
    case 'setlist': return <SetlistEditPage id={route.id} key={route.id} />
    case 'songs': return <SongsPage />
    case 'song': return <SongEditPage id={route.id} key={route.id} />
    case 'settings': return <SettingsPage />
    case 'show': return null
  }
}

function ShowGate({ setlistId }: { setlistId: string }) {
  const xps = useXps()
  if (xps.link) return <ShowPage setlistId={setlistId} link={xps.link} key={setlistId} />
  return (
    <main class="page gate">
      <h1>Conecte o teclado</h1>
      <p class="page__sub">Ligue o XPS-10X no tablet pelo cabo USB (porta USB COMPUTER) e toque em conectar. O Chrome vai pedir permissão para usar MIDI.</p>
      <ConnectionError />
      <div class="inline-form">
        <button type="button" class="btn btn--primary" onClick={() => xps.connect()}>Conectar teclado</button>
        <a class="btn btn--quiet" href={`#/setlist/${setlistId}`}>Voltar</a>
      </div>
    </main>
  )
}

export function App() {
  const route = useRoute()
  if (route.name === 'show') return <ShowGate setlistId={route.setlistId} />
  const tab = route.name === 'song' || route.name === 'songs' ? 'songs' : route.name === 'settings' ? 'settings' : 'setlists'
  return (
    <div class="shell">
      <header class="topbar">
        <span class="brand"><span class="brand__mark" aria-hidden="true" />Setlist <span class="brand__model">XPS-10X</span></span>
        <ConnectionPill />
      </header>
      <Page route={route} />
      <nav class="tabs" aria-label="Seções">
        <a href="#/" aria-current={tab === 'setlists' ? 'page' : undefined}><IconList size={22} />Setlists</a>
        <a href="#/songs" aria-current={tab === 'songs' ? 'page' : undefined}><IconMusic size={22} />Músicas</a>
        <a href="#/settings" aria-current={tab === 'settings' ? 'page' : undefined}><IconSliders size={22} />Ajustes</a>
      </nav>
    </div>
  )
}
