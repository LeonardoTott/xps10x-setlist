import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useKeepAwake } from 'expo-keep-awake'
import { router, usePreventRemove } from 'expo-router'
import { createRecorder, type Recorder } from '../../auto/recorder'
import { upsertSong, type Song } from '../../data/model'
import { patchPassage, songPath, withoutRecording, withRecording } from '../../data/path'
import { createKeyTracker, parseNotes, type KeyTracker } from '../../midi/notes'
import { GROUP_SEND } from '../../midi/protocol'
import { usePedalKeys } from '../../pedal/usePedalKeys'
import { ShowController } from '../../show/showController'
import { positionAt } from '../../show/showState'
import { updateData, useAppData, useXps } from '../../state/store'
import { Actions, Button, Empty, H2, Hint, Notice, Page, PageHead, Panel, Screen } from '../components'
import { askConfirm, useConfirmOpen } from '../confirm'
import { PathStrip } from '../PathStrip'
import { colors, fonts, radius } from '../theme'

const HELP = 'Troque de timbre pelo pedal ou tocando abaixo, quantas vezes precisar. Pode parar entre um trecho e outro: vale a ordem das notas, não o tempo.'
const hits = (n: number) => (n === 1 ? '1 toque' : `${n} toques`)
/** O que a tela mostra de cada trecho. */
const summary = (r: Recorder) => r.passages.map(p => ({ partIndex: p.partIndex, count: p.notes.length }))

/** Grava a música, com idas e voltas entre os timbres, para o show trocar sozinho. `passage`: índice do único trecho a regravar. */
export function RecordScreen(props: { songId: string; passage?: number }) {
  const [data] = useAppData()
  // a música fica fixa durante a gravação
  const [song] = useState(() => data.songs.find(s => s.id === props.songId))
  if (!song || song.parts.length < 2) {
    return <Screen><Page><Empty text={song ? 'Cadastre ao menos duas partes para gravar.' : 'Esta música não existe mais.'} /></Page></Screen>
  }
  const only = props.passage !== undefined && songPath(song)[props.passage + 1] ? props.passage : undefined
  return <Recording song={song} only={only} />
}

function Recording({ song, only }: { song: Song; only?: number }) {
  const [data] = useAppData()
  const [{ sceneChannel, groupSend }] = useState(data.settings)
  const { holdMs, repeatGapMs } = data.settings
  const { link, status } = useXps()
  const start = only === undefined ? 0 : positionAt([song], 0, only).partIndex
  const [recorder] = useState(() => createRecorder({ start, only: only !== undefined }))
  const [passages, setPassages] = useState(() => summary(recorder))
  const [partIndex, setPartIndex] = useState(start)
  const [warning, setWarning] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const ctrl = useRef<ShowController | null>(null)
  const keys = useRef<KeyTracker | null>(null)
  const asking = useConfirmOpen()

  useEffect(() => {
    if (!link) return
    const refresh = () => setPassages(summary(recorder))
    const tracker = createKeyTracker({ onAttack: a => { recorder.add(a); refresh() } })
    // sem a gravação, o pedal anda pela lista de timbres: o caminho está sendo criado agora
    const songs = [withoutRecording(song)]
    let shown = recorder.passages[recorder.passages.length - 1].partIndex
    const c = new ShowController(link, songs, sceneChannel, view => {
      setWarning(view.warning)
      const to = view.position.partIndex
      if (to === shown) return
      tracker.flush() // o que já foi tocado pertence ao trecho que está terminando
      tracker.reset() // a troca pode mudar o canal do "soltar" das teclas apertadas
      recorder.goTo(to)
      shown = to
      setPartIndex(to)
      refresh()
    }, () => {}, { groupSend: groupSend ?? GROUP_SEND })
    ctrl.current = c
    keys.current = tracker
    const offs = [
      link.onMessage((d, time) => tracker.receive(parseNotes(d), time)),
      link.onStatus(s => { if (s === 'disconnected') tracker.reset() }),
    ]
    void c.startAt(positionAt(songs, 0, shown))
    return () => { offs.forEach(off => off()); c.dispose(); ctrl.current = null; keys.current = null }
  }, [link, song, sceneChannel, groupSend, recorder])

  useKeepAwake()
  usePedalKeys({ holdMs, repeatGapMs, enabled: !asking && !closing }, a => ctrl.current?.dispatch(a))

  const current = passages[passages.length - 1]
  const touched = passages.length > 1 || current.count > 0
  const canSave = passages.length > 1 // todo trecho antes do atual tem notas

  const allowLeave = usePreventRemove(touched && !closing, ({ repeat }) => {
    void askConfirm({ title: 'Descartar a gravação?', message: 'As notas gravadas agora serão perdidas.', confirmLabel: 'Descartar gravação', tone: 'danger', icon: 'exit' })
      .then(ok => { if (ok) { setClosing(true); repeat() } })
  })

  /** Volta a gravação para um ponto anterior e põe o teclado no timbre dele. */
  function rewind(back: () => number) {
    keys.current?.reset() // a tecla ainda apertada é do que está sendo apagado
    const to = back()
    setPassages(summary(recorder))
    ctrl.current?.tapPart(to)
  }

  async function reset() {
    const ok = await askConfirm({ title: 'Resetar a gravação?', message: 'Tudo o que você gravou agora será apagado. A gravação já salva não muda.', confirmLabel: 'Resetar', tone: 'danger' })
    if (ok) rewind(() => { recorder.reset(); return start })
  }

  async function save() {
    if (closing) return
    setClosing(true)
    const recorded = recorder.passages.map(p => ({ partId: song.parts[p.partIndex].id, notes: p.notes }))
    try {
      await updateData(d => {
        const saved = d.songs.find(s => s.id === song.id)
        if (!saved) return d
        return upsertSong(d, only === undefined ? withRecording(saved, recorded) : patchPassage(saved, only, { take: recorded[0].notes, autoSwitch: true }))
      })
    } catch (e) {
      setClosing(false)
      setError(`Não foi possível salvar: ${e instanceof Error ? e.message : String(e)}`)
      return
    }
    allowLeave()
    router.back()
  }

  const single = only !== undefined
  const finished = single && canSave
  const live = status === 'connected' && touched && !finished
  const missing = song.parts.filter((_, i) => !passages.some(p => p.partIndex === i)).map(p => p.name)
  const state = finished ? 'Trecho regravado. Agora é só salvar.' : live ? 'Gravando' : status === 'connected' ? 'Pronto. Toque para começar a gravar.' : 'Gravação parada'
  return (
    <Screen>
      <Page>
        <PageHead title={single ? `Regravar trecho ${only + 1}` : 'Gravar música'} sub={song.title} />
        {status !== 'connected' ? <Notice error text="Conecte o teclado para gravar." /> : warning && <Notice error text={warning} />}

        <Panel style={live && s.live}>
          <View style={s.line}>
            <View style={s.state}>
              <View style={[s.dot, live && s.dotOn]} />
              <Text accessibilityLiveRegion="polite" style={[s.stateText, live && s.stateOn]}>{state}</Text>
            </View>
            {!single && <Text style={s.order}>{passages.length}º trecho</Text>}
          </View>
          <View style={s.line}>
            <Text numberOfLines={2} style={s.now}>{song.parts[partIndex].name}</Text>
            {!finished && <Text style={s.count}>{hits(current.count)}</Text>}
          </View>
          <Hint>{single ? `Toque o trecho em ${song.parts[start].name} e troque de timbre para terminar.` : HELP}</Hint>
        </Panel>

        {!single && (
          <View style={s.block}>
            <H2>Caminho gravado</H2>
            <PathStrip follow current={passages.length - 1}
              items={passages.map(p => ({ name: song.parts[p.partIndex].name, detail: String(p.count) }))} />
          </View>
        )}

        <View style={s.block}>
          <H2>Trocar de timbre</H2>
          <View style={s.parts}>
            {song.parts.map((p, i) => {
              const on = i === partIndex
              return (
                <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={p.name}
                  onPress={() => ctrl.current?.tapPart(i)} style={({ pressed }) => [s.part, on && s.partOn, pressed && s.pressed]}>
                  <Text numberOfLines={2} style={[s.partName, on && s.partNameOn]}>{p.name}</Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        <View style={s.fixes}>
          {!single && <Button label="Refazer trecho" disabled={closing || !touched} onPress={() => rewind(() => recorder.redo())} />}
          <Button label="Resetar gravação" tone="danger" disabled={closing || !touched} onPress={() => { void reset() }} />
        </View>

        {!single && canSave && missing.length > 0 && (
          <Hint>{`Fora da gravação até agora: ${missing.join(', ')}. No show, troque para ${missing.length === 1 ? 'ele' : 'eles'} pela tela.`}</Hint>
        )}
        {error && <Notice error text={error} />}
        <Actions>
          <Button label="Salvar gravação" tone="primary" disabled={closing || !canSave} onPress={() => { void save() }} />
          <Button label="Descartar" tone="quiet" onPress={() => router.back()} />
        </Actions>
      </Page>
    </Screen>
  )
}

const s = StyleSheet.create({
  live: { borderColor: colors.ledBorda },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16 },
  state: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.grafiteEscuro },
  dotOn: { backgroundColor: colors.led },
  stateText: { flexShrink: 1, color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 18 },
  stateOn: { color: colors.led },
  order: { color: colors.grafite, fontFamily: fonts.titulo, fontSize: 22, lineHeight: 28 },
  now: { flexShrink: 1, color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 56, lineHeight: 68 },
  count: { color: colors.papel, fontFamily: fonts.titulo, fontSize: 32, lineHeight: 40 },
  block: { gap: 12 },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  part: { flexGrow: 1, flexBasis: 140, minHeight: 84, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', borderRadius: radius.ctl, borderWidth: 2, borderColor: colors.frestaForte, backgroundColor: colors.chassiAlto },
  partOn: { borderColor: colors.led, backgroundColor: colors.ledCheio },
  partName: { color: colors.papel, fontFamily: fonts.titulo, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  partNameOn: { color: colors.ledTinta },
  fixes: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  pressed: { opacity: 0.75 },
})
