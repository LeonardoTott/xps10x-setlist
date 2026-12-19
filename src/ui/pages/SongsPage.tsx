import { useAppData } from '../store'

export function SongsPage() {
  const [data] = useAppData()
  const songs = [...data.songs].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  return (
    <main class="page">
      <header class="page__head">
        <h1>Músicas</h1>
        <a class="btn btn--primary" href="#/song/new">Nova música</a>
      </header>
      {songs.length === 0 && <p class="empty">Cadastre cada música com a cena dela no teclado e as partes (Intro, Verso, Refrão…).</p>}
      <ul class="list">
        {songs.map(s => (
          <li class="row" key={s.id}>
            <a class="row__main" href={`#/song/${s.id}`}>
              <span class="row__title">{s.title}</span>
              <span class="row__meta">
                Cena {s.scene} · {s.parts.length === 1 ? '1 parte' : `${s.parts.length} partes`}{s.artist ? ` · ${s.artist}` : ''}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  )
}
