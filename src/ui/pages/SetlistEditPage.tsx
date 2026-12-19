import { useState } from 'preact/hooks'
import { deleteSetlist, upsertSetlist, type Setlist } from '../../data/model'
import { navigate } from '../router'
import { updateData, useAppData } from '../store'

export function SetlistEditPage(props: { id: string }) {
  const [data, setData] = useAppData()
  const setlist = data.setlists.find(s => s.id === props.id)
  const [toAdd, setToAdd] = useState('')

  if (!setlist) {
    return <main class="page"><p class="empty">Esta setlist não existe mais.</p><a class="btn" href="#/">Voltar para as setlists</a></main>
  }

  /** Altera a setlist a partir da versão mais recente dela. */
  const edit = (f: (sl: Setlist) => Partial<Setlist>) =>
    updateData(d => {
      const current = d.setlists.find(s => s.id === props.id)
      return current ? upsertSetlist(d, { ...current, ...f(current) }) : d
    })
  const songs = setlist.songIds.map(id => data.songs.find(s => s.id === id)).filter(s => s !== undefined)
  const available = data.songs.filter(s => !setlist.songIds.includes(s.id))

  const move = (i: number, delta: number) =>
    void edit(sl => {
      const j = i + delta
      if (j < 0 || j >= sl.songIds.length) return {}
      const ids = [...sl.songIds]
      ;[ids[i], ids[j]] = [ids[j], ids[i]]
      return { songIds: ids }
    })

  async function remove() {
    if (!confirm(`Apagar a setlist "${setlist!.name}"? As músicas continuam na biblioteca.`)) return
    await setData(deleteSetlist(data, setlist!.id))
    navigate('/')
  }

  return (
    <main class="page">
      <header class="page__head">
        <input class="title-input" aria-label="Nome da setlist" value={setlist.name}
          onChange={e => { const v = e.currentTarget.value.trim(); if (v) void edit(() => ({ name: v })) }} />
        {songs.length > 0 && <a class="btn btn--primary" href={`#/show/${setlist.id}`}>Iniciar show</a>}
      </header>

      {songs.length === 0 && <p class="empty">A setlist está vazia. Adicione músicas da biblioteca abaixo.</p>}
      <ol class="list list--numbered">
        {songs.map((s, i) => (
          <li class="row" key={s.id}>
            <span class="row__index">{i + 1}</span>
            <a class="row__main" href={`#/song/${s.id}`}>
              <span class="row__title">{s.title}</span>
              <span class="row__meta">Cena {s.scene}{s.artist ? ` · ${s.artist}` : ''}</span>
            </a>
            <button type="button" class="btn btn--icon" aria-label={`Subir ${s.title}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" class="btn btn--icon" aria-label={`Descer ${s.title}`} disabled={i === songs.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" class="btn btn--icon btn--danger" aria-label={`Tirar ${s.title} da setlist`}
              onClick={() => edit(sl => ({ songIds: sl.songIds.filter(x => x !== s.id) }))}>✕</button>
          </li>
        ))}
      </ol>

      {data.songs.length === 0 ? (
        <p class="empty">A biblioteca está vazia. <a href="#/song/new">Cadastre a primeira música</a>.</p>
      ) : available.length > 0 && (
        <div class="inline-form">
          <select aria-label="Música para adicionar" value={toAdd} onChange={e => setToAdd(e.currentTarget.value)}>
            <option value="">Escolha uma música…</option>
            {available.map(s => <option value={s.id} key={s.id}>{s.title}</option>)}
          </select>
          <button type="button" class="btn" disabled={!toAdd}
            onClick={() => { const id = toAdd; void edit(sl => ({ songIds: [...sl.songIds, id] })); setToAdd('') }}>Adicionar à setlist</button>
        </div>
      )}

      <footer class="actions">
        <a class="btn btn--quiet" href="#/">Voltar</a>
        <button type="button" class="btn btn--danger" onClick={remove}>Apagar setlist</button>
      </footer>
    </main>
  )
}
