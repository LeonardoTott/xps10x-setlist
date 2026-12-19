import { useRef, useState } from 'preact/hooks'
import { deleteSong, newId, upsertSong, type Part, type Song } from '../../data/model'
import { applyGroupMessages, partsInMask, sceneSelectMessages } from '../../midi/protocol'
import { ConnectionError, GroupPads } from '../components'
import { askConfirm } from '../confirm'
import { navigate } from '../router'
import { updateData, useAppData, useXps } from '../store'
import { IconClose, IconDown, IconPlus, IconSpeaker, IconTrash, IconUp } from '../icons'

const SCENE_SETTLE_MS = 150

export function SongEditPage(props: { id: string }) {
  const [data] = useAppData()
  const xps = useXps()
  const existing = data.songs.find(s => s.id === props.id)
  const [draft, setDraft] = useState<Song>(() => existing ?? { id: newId(), title: '', scene: 1, parts: [] })
  const [sceneText, setSceneText] = useState(String(draft.scene))
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [loadedScene, setLoadedScene] = useState<number | null>(null)

  if (props.id !== 'new' && !existing) {
    return <main class="page"><p class="empty">Esta música não existe mais.</p><a class="btn" href="#/songs">Voltar para as músicas</a></main>
  }

  const update = (patch: Partial<Song>) => setDraft(d => ({ ...d, ...patch }))
  const updateParts = (f: (parts: Part[]) => Part[]) => setDraft(d => ({ ...d, parts: f(d.parts) }))
  const updatePart = (i: number, patch: Partial<Part>) =>
    updateParts(parts => parts.map((p, j) => (j === i ? { ...p, ...patch } : p)))
  const movePart = (i: number, delta: number) =>
    updateParts(parts => {
      const j = i + delta
      if (j < 0 || j >= parts.length) return parts
      const next = [...parts]
      ;[next[i], next[j]] = [next[j], next[i]]
      return next
    })
  const loading = useRef(false)
  const addPart = () => {
    updateParts(parts => [...parts, { id: newId(), name: '', group: 1 }])
    void loadGroupsIfNeeded()
  }
  const removePart = (i: number) => updateParts(parts => parts.filter((_, j) => j !== i))

  function parseScene(): number | null {
    const n = Number(sceneText)
    return Number.isInteger(n) && n >= 1 && n <= 256 ? n : null
  }

  async function save() {
    const scene = parseScene()
    if (!draft.title.trim()) { setError('Dê um nome à música'); return }
    if (scene === null) { setError('Cena deve ser entre 1 e 256'); return }
    const song: Song = {
      ...draft,
      title: draft.title.trim(),
      artist: draft.artist?.trim() || undefined,
      scene,
      parts: draft.parts.map((p, i) => ({ ...p, name: p.name.trim() || `Parte ${i + 1}` })),
    }
    await updateData(d => upsertSong(d, song))
    navigate('/songs')
  }

  async function remove() {
    const ok = await askConfirm({
      title: `Apagar "${draft.title || 'esta música'}"?`,
      message: 'Ela também sai de todas as setlists.',
      confirmLabel: 'Apagar música', tone: 'danger',
    })
    if (!ok) return
    await updateData(d => deleteSong(d, draft.id))
    navigate('/songs')
  }

  /** Troca o teclado para a cena da música e lê os 8 groups. */
  async function loadScene(): Promise<number[] | null> {
    const scene = parseScene()
    if (scene === null) { setError('Cena deve ser entre 1 e 256'); return null }
    if (!xps.link || xps.status !== 'connected') { setError('Conecte o teclado primeiro.'); return null }
    setError(null)
    await xps.link.send(sceneSelectMessages(data.settings.sceneChannel, scene))
    await new Promise(r => setTimeout(r, SCENE_SETTLE_MS))
    const masks = await xps.link.readGroups()
    if (!masks) { setError('O teclado não respondeu. Confira se Rx Exclusive está ON.'); return null }
    update({ groupMasks: masks })
    setLoadedScene(scene)
    return masks
  }

  /** Ao adicionar parte: lê os groups da cena se o teclado estiver conectado e ainda não leu esta cena. */
  async function loadGroupsIfNeeded() {
    const scene = parseScene()
    if (scene === null || loadedScene === scene || loading.current) return
    if (!xps.link || xps.status !== 'connected') return
    loading.current = true
    try { await loadScene() } finally { loading.current = false }
  }

  async function testPart(p: Part) {
    const masks = loadedScene === parseScene() && draft.groupMasks ? draft.groupMasks : await loadScene()
    if (!masks || !xps.link) return
    const mask = masks[p.group - 1]
    if (!mask) { setError(`O group ${p.group} desta cena está vazio.`); return }
    await xps.link.send(applyGroupMessages(mask))
    setInfo(`Tocando "${p.name || 'parte'}": group ${p.group} (partes ${partsInMask(mask).join(', ')}).`)
  }

  return (
    <main class="page">
      <header class="page__head">
        <h1>{existing ? 'Editar música' : 'Nova música'}</h1>
      </header>

      <section class="panel form-grid">
        <label class="field">
          <span>Nome da música</span>
          <input value={draft.title} onInput={e => update({ title: e.currentTarget.value })} />
        </label>
        <label class="field">
          <span>Artista (opcional)</span>
          <input value={draft.artist ?? ''} onInput={e => update({ artist: e.currentTarget.value })} />
        </label>
        <label class="field">
          <span>Cena</span>
          <input inputMode="numeric" value={sceneText} onInput={e => setSceneText(e.currentTarget.value)} />
        </label>
      </section>

      <section>
        <div class="section-head">
          <h2>Partes{draft.parts.length > 0 && <small>{draft.parts.length}</small>}</h2>
        </div>
        <ConnectionError />
        {draft.parts.length === 0 && <p class="empty-state">Adicione as partes na ordem em que acontecem na música: Intro, Verso, Refrão…</p>}
        <ol class="parts">
          {draft.parts.map((p, i) => (
            <li class="part" key={p.id}>
              <div class="part__row">
                <span class="part__num" aria-hidden="true">{i + 1}</span>
                <input class="field--grow" aria-label={`Nome da parte ${i + 1}`} placeholder={`Parte ${i + 1}`} value={p.name}
                  onInput={e => updatePart(i, { name: e.currentTarget.value })} />
                <button type="button" class="btn btn--icon" aria-label="Subir" disabled={i === 0} onClick={() => movePart(i, -1)}><IconUp /></button>
                <button type="button" class="btn btn--icon" aria-label="Descer" disabled={i === draft.parts.length - 1} onClick={() => movePart(i, 1)}><IconDown /></button>
                <button type="button" class="btn btn--quiet btn--sm" onClick={() => testPart(p)}><IconSpeaker size={18} />Testar</button>
                <button type="button" class="btn btn--icon btn--danger" aria-label={`Remover parte ${i + 1}`} onClick={() => removePart(i)}><IconClose /></button>
              </div>
              <GroupPads label={`Parte ${i + 1}`} value={p.group} masks={draft.groupMasks} onChange={g => updatePart(i, { group: g })} />
            </li>
          ))}
        </ol>
        <button type="button" class="btn" onClick={addPart}><IconPlus size={20} />Adicionar parte</button>
      </section>

      {info && <p class="notice" role="status">{info}</p>}
      {error && <p class="notice notice--error" role="alert">{error}</p>}

      <footer class="actions">
        <button type="button" class="btn btn--primary" onClick={save}>Salvar</button>
        <a class="btn btn--quiet" href="#/songs">Cancelar</a>
        {existing && <button type="button" class="btn btn--danger" onClick={remove}><IconTrash size={20} />Apagar música</button>}
      </footer>
    </main>
  )
}
