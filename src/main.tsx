import { render } from 'preact'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import './styles.css'
import { App } from './ui/App'
import { ConfirmHost } from './ui/confirm'
import { initStore } from './ui/store'
import { requestPersistentStorage } from './data/storage'

const root = document.getElementById('app')!

void requestPersistentStorage()

initStore()
  .then(() => render(<><App /><ConfirmHost /></>, root))
  .catch(e => {
    root.textContent = `Não foi possível abrir os dados salvos: ${e instanceof Error ? e.message : e}`
  })
