import { useState } from 'preact/hooks'
import { useAppData } from '../store'
import { IconChevron, IconPlus, IconSearch } from '../icons'
import { matches } from '../search'

// a busca continua ao voltar da edição de uma música
let lastQuery = ''
import { SceneTag } from '../components'

export function SongsPage() {
  const [data] = useAppData()
  const [query, setQueryState] = useState(lastQuery)
  const setQuery = (q: string) => { lastQuery = q; setQueryState(q) }
  const songs = [...data.songs].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  const shown = songs.filter(s => matches(query, `${s.title} ${s.artist ?? ''}`))
  return (
    <main class="page">
      <header class="page__head">
        <div>
          <h1>Músicas</h1>
          <p class="page__sub">{songs.length === 1 ? '1 música na biblioteca' : `${songs.length} músicas na biblioteca`}</p>
        </div>
        <a class="btn btn--primary" href="#/song/new"><IconPlus size={20} />Nova música</a>
      </header>
      {songs.length > 0 && (
        <label class="search">
          <IconSearch size={20} />
          <input type="search" placeholder="Buscar pelo nome da música ou artista" aria-label="Buscar música"
            value={query} onInput={e => setQuery(e.currentTarget.value)} />
        </label>
      )}
      {songs.length > 0 && shown.length === 0 && (
        <div class="empty-state">
          <p>Nenhuma música encontrada para "{query.trim()}".</p>
          <button type="button" class="btn btn--sm" onClick={() => setQuery('')}>Limpar busca</button>
        </div>
      )}
      {songs.length === 0 && <div class="empty-state"><p>Cadastre cada música com a cena dela no teclado e as partes (Intro, Verso, Refrão…).</p></div>}
      <ul class="list">
        {shown.map(s => (
          <li class="row" key={s.id}>
            <a class="row__main" href={`#/song/${s.id}`}>
              <SceneTag scene={s.scene} />
              <span class="row__text">
                <span class="row__title">{s.title}</span>
                <span class="row__meta">
                  {s.artist ? `${s.artist}, ` : ''}{s.parts.length === 1 ? '1 parte' : `${s.parts.length} partes`}
                </span>
              </span>
              <IconChevron size={20} />
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
