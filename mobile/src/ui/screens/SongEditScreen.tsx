import { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { router, usePreventRemove } from 'expo-router'
import { deleteSong, newId, upsertSong, type Part, type Song } from '../../data/model'
import { applyGroupMessages, partsInMask, sceneSelectMessages } from '../../midi/protocol'
import { updateData, useAppData, useXps } from '../../state/store'
import { Actions, Button, Empty, Field, GroupPads, H2, Input, Notice, Page, PageHead, Panel, Screen, Toggle } from '../components'
import { askConfirm } from '../confirm'
import { IconClose, IconDown, IconMusic, IconPlus, IconSpeaker, IconTrash, IconUp } from '../icons'
import { colors, fonts, radius, useIsNarrow } from '../theme'

const SCENE_SETTLE_MS = 150
const MSG_SCENE = 'Cena deve ser entre 1 e 256'
const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e))

/** O que o usuário mudou nesta tela; os groups lidos do teclado e as gravações, já salvas, não contam. */
const typed = (s: Song, sceneText: string) =>
  JSON.stringify([s.title, s.artist ?? '', sceneText, s.parts.map(p => [p.id, p.name, p.group, p.autoSwitch === true])])

export function SongEditScreen(props: { id: string }) {
  const [data] = useAppData()
  const xps = useXps()
  const narrow = useIsNarrow()
  const existing = data.songs.find(s => s.id === props.id)
  const [draft, setDraft] = useState<Song>(() => existing ?? { id: newId(), title: '', scene: 1, parts: [] })
  const [sceneText, setSceneText] = useState(String(draft.scene))
  const [initial] = useState(() => typed(draft, sceneText))
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [loadedScene, setLoadedScene] = useState<number | null>(null)
  const [closing, setClosing] = useState(false)
  const loading = useRef(false)
  const testing = useRef(false)

  // a gravação das trocas é salva por outra tela, com esta aberta por baixo
  useEffect(() => {
    if (!existing) return
    setDraft(d => ({
      ...d,
      parts: d.parts.map(p => {
        const saved = existing.parts.find(x => x.id === p.id)
        return saved && saved.take !== p.take ? { ...p, take: saved.take, autoSwitch: saved.autoSwitch } : p
      }),
    }))
  }, [existing])

  const dirty = typed(draft, sceneText) !== (existing ? typed(existing, String(existing.scene)) : initial)
  const allowLeave = usePreventRemove(dirty && !closing, ({ repeat }) => {
    void askConfirm({ title: 'Sair sem salvar?', message: 'O que você mudou nesta música será perdido.', confirmLabel: 'Sair sem salvar', tone: 'danger', icon: 'exit' })
      .then(ok => { if (ok) { setClosing(true); repeat() } })
  })

  if (props.id !== 'new' && !existing && !closing) {
    return <Screen><Page><Empty text="Esta música não existe mais." /></Page></Screen>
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
  const addPart = () => {
    updateParts(parts => [...parts, { id: newId(), name: '', group: 1 }])
    void loadGroupsIfNeeded()
  }

  function parseScene(): number | null {
    const n = Number(sceneText)
    return Number.isInteger(n) && n >= 1 && n <= 256 ? n : null
  }

  /** Grava e fecha a tela; se a gravação falhar, continua aberta com o aviso. */
  async function finish(f: Parameters<typeof updateData>[0]) {
    if (closing) return
    setClosing(true)
    try {
      await updateData(f)
    } catch (e) {
      setClosing(false)
      setError(`Não foi possível salvar: ${messageOf(e)}`)
      return
    }
    allowLeave()
    router.back()
  }

  async function save() {
    const scene = parseScene()
    if (!draft.title.trim()) { setError('Dê um nome à música'); return }
    if (scene === null) { setError(MSG_SCENE); return }
    const song: Song = {
      ...draft,
      title: draft.title.trim(),
      artist: draft.artist?.trim() || undefined,
      scene,
      parts: draft.parts.map((p, i) => ({ ...p, name: p.name.trim() || `Parte ${i + 1}` })),
    }
    await finish(d => upsertSong(d, song))
  }

  async function remove() {
    const ok = await askConfirm({
      title: `Apagar "${draft.title || 'esta música'}"?`,
      message: 'Ela também sai de todas as setlists.',
      confirmLabel: 'Apagar música', tone: 'danger',
    })
    if (ok) await finish(d => deleteSong(d, draft.id))
  }

  /** Troca o teclado para a cena da música e lê os 8 groups. */
  async function loadScene(): Promise<number[] | null> {
    const scene = parseScene()
    if (scene === null) { setError(MSG_SCENE); return null }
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
    try { await loadScene() } catch (e) { setError(messageOf(e)) } finally { loading.current = false }
  }

  /** Abre a gravação das trocas; com `part`, só a daquela parte. */
  function record(part?: number) {
    setInfo(null)
    if (dirty) { setError('Salve a música antes de gravar.'); return }
    if (xps.status !== 'connected') { setError('Conecte o teclado primeiro.'); return }
    setError(null)
    router.push(part === undefined ? `/record/${draft.id}` : `/record/${draft.id}?part=${part}`)
  }

  async function testPart(p: Part) {
    if (testing.current) return
    testing.current = true
    setInfo(null)
    try {
      const masks = loadedScene === parseScene() && draft.groupMasks ? draft.groupMasks : await loadScene()
      if (!masks || !xps.link) return
      const mask = masks[p.group - 1]
      if (!mask) { setError(`O group ${p.group} desta cena está vazio.`); return }
      await xps.link.send(applyGroupMessages(mask))
      setError(null)
      setInfo(`Tocando "${p.name || 'parte'}": group ${p.group} (partes ${partsInMask(mask).join(', ')}).`)
    } catch (e) {
      setError(messageOf(e))
    } finally {
      testing.current = false
    }
  }

  return (
    <Screen>
      <Page>
        <PageHead title={props.id === 'new' ? 'Nova música' : 'Editar música'} />

        <Panel style={!narrow && s.fields}>
          <Field label="Nome da música" value={draft.title} onChangeText={title => update({ title })} style={!narrow && s.grow} />
          <Field label="Artista (opcional)" value={draft.artist ?? ''} onChangeText={artist => update({ artist })} style={!narrow && s.grow} />
          <Field label="Cena" value={sceneText} onChangeText={setSceneText} keyboardType="number-pad" selectTextOnFocus style={!narrow && s.scene} />
        </Panel>

        <View style={s.parts}>
          <H2>Partes{draft.parts.length > 0 ? ` (${draft.parts.length})` : ''}</H2>
          {draft.parts.length === 0 && <Empty text="Adicione as partes na ordem em que acontecem na música: Intro, Verso, Refrão…" />}
          {draft.parts.map((p, i) => (
            <View key={p.id} style={s.part}>
              <View style={[s.partRow, narrow && s.partRowNarrow]}>
                {!narrow && <Text style={s.partNum}>{i + 1}</Text>}
                <Input accessibilityLabel={`Nome da parte ${i + 1}`} placeholder={`Parte ${i + 1}`} value={p.name}
                  onChangeText={name => updatePart(i, { name })} style={[s.partName, narrow && s.partNameNarrow]} />
                <Button label="Subir" name={`Subir parte ${i + 1}`} iconOnly icon={IconUp} tone="quiet" disabled={i === 0} onPress={() => movePart(i, -1)} />
                <Button label="Descer" name={`Descer parte ${i + 1}`} iconOnly icon={IconDown} tone="quiet" disabled={i === draft.parts.length - 1} onPress={() => movePart(i, 1)} />
                <Button label="Testar" name={`Testar parte ${i + 1}`} icon={IconSpeaker} tone="quiet" small onPress={() => { void testPart(p) }} />
                <Button label={`Remover parte ${i + 1}`} iconOnly icon={IconClose} tone="quiet" onPress={() => updateParts(parts => parts.filter(x => x.id !== p.id))} />
              </View>
              <GroupPads label={`Parte ${i + 1}`} value={p.group} masks={draft.groupMasks} onChange={group => updatePart(i, { group })} />
              {existing && i < draft.parts.length - 1 && (
                <View style={s.take}>
                  <Text style={[s.takeText, p.take && s.takeOn]}>{p.take ? 'Gravada' : 'Sem gravação'}</Text>
                  {p.take && (
                    <>
                      <Toggle label="Troca sozinha" name={`Troca sozinha na parte ${i + 1}`} on={p.autoSwitch === true}
                        onChange={autoSwitch => updatePart(i, { autoSwitch })} />
                      <Button label="Regravar" name={`Regravar parte ${i + 1}`} tone="quiet" small onPress={() => record(i)} />
                    </>
                  )}
                </View>
              )}
            </View>
          ))}
          <View style={s.partActions}>
            <Button label="Adicionar parte" icon={IconPlus} onPress={addPart} />
            {existing && draft.parts.length >= 2 && <Button label="Gravar trocas" icon={IconMusic} onPress={() => record()} />}
          </View>
        </View>

        {info && <Notice text={info} />}
        {error && <Notice error text={error} />}

        <Actions>
          <Button label="Salvar" tone="primary" disabled={closing} onPress={() => { void save() }} />
          <Button label="Cancelar" tone="quiet" onPress={() => router.back()} />
          {existing && <Button label="Apagar música" icon={IconTrash} tone="danger" style={s.delete} onPress={() => { void remove() }} />}
        </Actions>
      </Page>
    </Screen>
  )
}

const s = StyleSheet.create({
  fields: { flexDirection: 'row', gap: 16 },
  grow: { flex: 1 },
  scene: { width: 130 },
  parts: { gap: 14 },
  part: { gap: 14, padding: 14, borderRadius: radius.bloco, borderWidth: 1, borderColor: colors.fresta, backgroundColor: colors.chassi },
  partRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  partRowNarrow: { flexWrap: 'wrap', justifyContent: 'flex-end' },
  partNum: { width: 28, textAlign: 'center', color: colors.grafite, fontFamily: fonts.titulo, fontSize: 19 },
  partName: { flex: 1, fontFamily: fonts.titulo, fontSize: 23, paddingHorizontal: 12, borderColor: colors.fresta },
  partNameNarrow: { flex: 0, width: '100%' },
  partActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  take: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16, minHeight: 48 },
  takeText: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 16 },
  takeOn: { color: colors.ok },
  delete: { marginLeft: 'auto' },
})
