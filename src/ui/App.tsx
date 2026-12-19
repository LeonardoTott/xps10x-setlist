import { ConnectionPill } from './components'
import { SetlistEditPage } from './pages/SetlistEditPage'
import { SetlistsPage } from './pages/SetlistsPage'
import { SettingsPage } from './pages/SettingsPage'
import { SongEditPage } from './pages/SongEditPage'
import { SongsPage } from './pages/SongsPage'
import { useRoute, type Route } from './router'

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'setlists': return <SetlistsPage />
    case 'setlist': return <SetlistEditPage id={route.id} key={route.id} />
    case 'songs': return <SongsPage />
    case 'song': return <SongEditPage id={route.id} key={route.id} />
    case 'settings': return <SettingsPage />
    case 'show': return <SetlistsPage />
  }
}

export function App() {
  const route = useRoute()
  const tab = route.name === 'song' || route.name === 'songs' ? 'songs' : route.name === 'settings' ? 'settings' : 'setlists'
  return (
    <div class="shell">
      <nav class="topbar">
        <span class="brand">Setlist XPS-10X</span>
        <div class="tabs">
          <a href="#/" aria-current={tab === 'setlists' ? 'page' : undefined}>Setlists</a>
          <a href="#/songs" aria-current={tab === 'songs' ? 'page' : undefined}>Músicas</a>
          <a href="#/settings" aria-current={tab === 'settings' ? 'page' : undefined}>Ajustes</a>
        </div>
        <ConnectionPill />
      </nav>
      <Page route={route} />
    </div>
  )
}
