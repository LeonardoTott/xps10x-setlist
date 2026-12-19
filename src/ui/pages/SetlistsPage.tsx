import { useState } from 'preact/hooks'
import { newId, resolveSetlist, upsertSetlist } from '../../data/model'
import { navigate } from '../router'
import { updateData, useAppData } from '../store'
import { IconPlay, IconPlus } from '../icons'

export function SetlistsPage() {
  const [data] = useAppData()
  const [name, setName] = useState('')

  async function create(e: Event) {
    e.preventDefault()
    if (!name.trim()) return
    const id = newId()
    const n = name.trim()
    await updateData(d => upsertSetlist(d, { id, name: n, songIds: [] }))
    setName('')
    navigate(`/setlist/${id}`)
  }

  return (
    <main class="page">
      <header class="page__head">
        <div>
          <h1>Setlists</h1>
          <p class="page__sub">Toque em uma setlist para montar a ordem; inicie o show quando estiver no palco.</p>
        </div>
      </header>
      {data.setlists.length === 0 && (
        <div class="empty-state"><p>Nenhuma setlist ainda. Crie uma para o próximo show e adicione as músicas da biblioteca.</p></div>
      )}
      <ul class="list">
        {data.setlists.map(sl => {
          const count = resolveSetlist(data, sl.id).length
          return (
            <li class="row" key={sl.id}>
              <a class="row__main" href={`#/setlist/${sl.id}`}>
                <span class="row__text">
                  <span class="row__title">{sl.name}</span>
                  <span class="row__meta">{count === 1 ? '1 música' : `${count} músicas`}</span>
                </span>
              </a>
              <a class={'btn btn--primary btn--sm' + (count === 0 ? ' is-disabled' : '')} aria-disabled={count === 0}
                href={count ? `#/show/${sl.id}` : undefined}><IconPlay size={16} />Iniciar show</a>
            </li>
          )
        })}
      </ul>
      <form class="inline-form" onSubmit={create}>
        <input aria-label="Nome da nova setlist" placeholder="Nome da nova setlist" value={name} onInput={e => setName(e.currentTarget.value)} />
        <button class="btn" type="submit" disabled={!name.trim()}><IconPlus size={20} />Criar setlist</button>
      </form>
    </main>
  )
}
