import { render } from 'preact'
import '@fontsource/atkinson-hyperlegible/400.css'
import '@fontsource/atkinson-hyperlegible/700.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import './styles.css'
import { App } from './ui/App'
import { initStore } from './ui/store'

const root = document.getElementById('app')!

initStore()
  .then(() => render(<App />, root))
  .catch(e => {
    root.textContent = `Não foi possível abrir os dados salvos: ${e instanceof Error ? e.message : e}`
  })
