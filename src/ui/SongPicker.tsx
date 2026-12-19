import { useEffect, useRef, useState } from 'preact/hooks'
import type { Song } from '../data/model'
import { SceneTag } from './components'
import { IconClose, IconPlus, IconSearch } from './icons'
import { matches } from './search'


/**
 * Painel para escolher músicas da biblioteca. Cada toque adiciona uma música e o painel
 * continua aberto, para montar a setlist de uma vez; "Pronto" fecha.
 */
export function SongPicker(props: { songs: Song[]; onPick: (song: Song) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [added, setAdded] = useState(0)
  const panel = useRef<HTMLDivElement | null>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    returnFocus.current = document.activeElement as HTMLElement | null
    // foco no painel, não na busca: no tablet a busca abriria o teclado da tela sem ser pedida
    panel.current?.focus()
    return () => returnFocus.current?.focus?.()
  }, [])

  const sorted = [...props.songs].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  const shown = sorted.filter(s => matches(query, `${s.title} ${s.artist ?? ''} ${s.scene}`))

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); props.onClose() }
  }

  return (
    <div class="dialog-layer" onKeyDown={onKeyDown}>
      <div class="dialog-backdrop" onClick={props.onClose} />
      <div class="dialog picker" role="dialog" aria-modal="true" aria-labelledby="picker-title" tabIndex={-1} ref={panel}>
        <header class="picker__head">
          <h2 id="picker-title" class="dialog__title">Adicionar músicas</h2>
          <button type="button" class="btn btn--icon" aria-label="Fechar" onClick={props.onClose}><IconClose /></button>
        </header>

        {props.songs.length > 5 && (
          <label class="search">
            <IconSearch size={20} />
            <input type="search" placeholder="Buscar por nome, artista ou cena" aria-label="Buscar música"
              value={query} onInput={e => setQuery(e.currentTarget.value)} />
          </label>
        )}

        {props.songs.length === 0 ? (
          <p class="picker__empty">Todas as músicas da biblioteca já estão nesta setlist.</p>
        ) : shown.length === 0 ? (
          <p class="picker__empty">Nenhuma música encontrada para "{query.trim()}".</p>
        ) : (
          <ul class="picker__list">
            {shown.map(s => (
              <li key={s.id}>
                <button type="button" class="picker__item" onClick={() => { props.onPick(s); setAdded(n => n + 1); setQuery('') }}>
                  <SceneTag scene={s.scene} />
                  <span class="row__text">
                    <span class="row__title">{s.title}</span>
                    <span class="row__meta">
                      {s.artist ? `${s.artist}, ` : ''}{s.parts.length === 1 ? '1 parte' : `${s.parts.length} partes`}
                    </span>
                  </span>
                  <span class="picker__add" aria-hidden="true"><IconPlus size={20} /></span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <footer class="picker__foot">
          <span class="hint" role="status">
            {added === 0 ? 'Toque em uma música para colocá-la no fim da setlist.' : added === 1 ? '1 música adicionada.' : `${added} músicas adicionadas.`}
          </span>
          <button type="button" class="btn btn--primary" onClick={props.onClose}>Pronto</button>
        </footer>
      </div>
    </div>
  )
}
