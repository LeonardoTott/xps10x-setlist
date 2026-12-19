import { useState } from 'preact/hooks'
import { deleteSetlist, upsertSetlist, type Setlist } from '../../data/model'
import { navigate } from '../router'
import { updateData, useAppData } from '../store'
import { SceneTag } from '../components'
import { IconBack, IconClose, IconGrip, IconPlay, IconPlus, IconTrash } from '../icons'
import { reorder, useSortable } from '../sortable'
import { askConfirm } from '../confirm'
import { SongPicker } from '../SongPicker'

export function SetlistEditPage(props: { id: string }) {
  /** Altera a setlist a partir da versão mais recente dela. */
  const edit = (f: (sl: Setlist) => Partial<Setlist>) =>
    updateData(d => {
      const current = d.setlists.find(s => s.id === props.id)
      return current ? upsertSetlist(d, { ...current, ...f(current) }) : d
    })
  const [data, setData] = useAppData()
  const setlist = data.setlists.find(s => s.id === props.id)
  const [picking, setPicking] = useState(false)
  const songs = setlist ? setlist.songIds.map(id => data.songs.find(s => s.id === id)).filter(s => s !== undefined) : []
  const sortable = useSortable(songs.length, (from, to) => {
    const fromId = songs[from].id
    const toId = songs[to].id
    // a posição na tela pode diferir da posição em songIds se houver id órfão; move pelos ids
    void edit(sl => {
      const a = sl.songIds.indexOf(fromId)
      const b = sl.songIds.indexOf(toId)
      return a < 0 || b < 0 ? {} : { songIds: reorder(sl.songIds, a, b) }
    })
  })

  if (!setlist) {
    return <main class="page"><p class="empty">Esta setlist não existe mais.</p><a class="btn" href="#/">Voltar para as setlists</a></main>
  }

  const available = data.songs.filter(s => !setlist.songIds.includes(s.id))

  async function remove() {
    const ok = await askConfirm({
      title: `Apagar a setlist "${setlist!.name}"?`,
      message: 'As músicas continuam na biblioteca.',
      confirmLabel: 'Apagar setlist', tone: 'danger',
    })
    if (!ok) return
    await setData(deleteSetlist(data, setlist!.id))
    navigate('/')
  }

  return (
    <main class="page">
      <header class="page__head">
        <input class="title-input" aria-label="Nome da setlist" value={setlist.name}
          onChange={e => { const v = e.currentTarget.value.trim(); if (v) void edit(() => ({ name: v })) }} />
        {songs.length > 0 && <a class="btn btn--primary" href={`#/show/${setlist.id}`}><IconPlay size={18} />Iniciar show</a>}
      </header>

      {songs.length === 0 && <div class="empty-state"><p>A setlist está vazia. Adicione músicas da biblioteca abaixo.</p></div>}
      {songs.length > 1 && <p class="hint">Arraste pelos pontinhos à esquerda para mudar a ordem.</p>}
      <ol class={'list list--numbered' + (sortable.dragging !== null ? ' is-sorting' : '')} ref={sortable.listRef}>
        {songs.map((s, i) => (
          <li class={'row' + (sortable.dragging === i ? ' row--dragging' : '')} key={s.id} style={sortable.rowStyle(i)}>
            <button type="button" class="drag-handle" aria-label={`Mover ${s.title} (setas para cima e para baixo)`}
              aria-roledescription="alça de arrastar" {...sortable.handleProps(i)}><IconGrip /></button>
            <span class="row__index">{i + 1}</span>
            <a class="row__main" href={`#/song/${s.id}`}>
              <span class="row__text">
                <span class="row__title">{s.title}</span>
                <span class="row__meta">{s.artist || (s.parts.length === 1 ? '1 parte' : `${s.parts.length} partes`)}</span>
              </span>
              <SceneTag scene={s.scene} />
            </a>
            <span class="row__tools">
              <button type="button" class="btn btn--icon btn--danger" aria-label={`Tirar ${s.title} da setlist`}
                onClick={() => edit(sl => ({ songIds: sl.songIds.filter(x => x !== s.id) }))}><IconClose /></button>
            </span>
          </li>
        ))}
      </ol>

      {data.songs.length === 0 ? (
        <p class="empty">A biblioteca está vazia. <a href="#/song/new">Cadastre a primeira música</a>.</p>
      ) : available.length > 0 && (
        <button type="button" class="add-row" onClick={() => setPicking(true)}>
          <span class="add-row__icon" aria-hidden="true"><IconPlus size={22} /></span>
          Adicionar músicas
          <span class="add-row__count">{available.length === 1 ? '1 disponível' : `${available.length} disponíveis`}</span>
        </button>
      )}
      {picking && (
        <SongPicker songs={available} onClose={() => setPicking(false)}
          onPick={s => void edit(sl => (sl.songIds.includes(s.id) ? {} : { songIds: [...sl.songIds, s.id] }))} />
      )}

      <footer class="actions">
        <a class="btn btn--quiet" href="#/"><IconBack size={20} />Voltar</a>
        <button type="button" class="btn btn--danger" onClick={remove}><IconTrash size={20} />Apagar setlist</button>
      </footer>
    </main>
  )
}
