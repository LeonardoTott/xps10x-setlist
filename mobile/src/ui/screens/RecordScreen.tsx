import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useKeepAwake } from 'expo-keep-awake'
import { router, usePreventRemove } from 'expo-router'
import { createRecorder } from '../../auto/recorder'
import { applyTakes, upsertSong, type Song } from '../../data/model'
import { createKeyTracker, parseNotes } from '../../midi/notes'
import { GROUP_SEND } from '../../midi/protocol'
import { usePedalKeys } from '../../pedal/usePedalKeys'
import { ShowController } from '../../show/showController'
import { updateData, useAppData, useXps } from '../../state/store'
import { Actions, Button, Empty, Hint, Notice, Page, PageHead, Panel, Screen } from '../components'
import { askConfirm, useConfirmOpen } from '../confirm'
import { colors, fonts, radius } from '../theme'

const HELP = 'Toque a parte e troque com o pedal antes de tocar a próxima. Não precisa ser no tempo: pode parar entre uma parte e outra.'
const LAST_PART = 'Esta é a última parte. Não precisa gravar.'
const hits = (n: number) => (n === 1 ? '1 toque gravado' : `${n} toques gravados`)

/** Grava as notas de cada parte, para o show trocar sozinho. `part`: índice da única parte a regravar. */
export function RecordScreen(props: { songId: string; part?: number }) {
  const [data] = useAppData()
  // a música fica fixa durante a gravação
  const [song] = useState(() => data.songs.find(s => s.id === props.songId))
  if (!song || song.parts.length < 2) {
    return <Screen><Page><Empty text={song ? 'Cadastre ao menos duas partes para gravar as trocas.' : 'Esta música não existe mais.'} /></Page></Screen>
  }
  const only = song.parts[props.part ?? -1] && props.part! < song.parts.length - 1 ? props.part : undefined
  return <Recording song={song} only={only} />
}

function Recording({ song, only }: { song: Song; only?: number }) {
  const [data] = useAppData()
  const [{ sceneChannel, groupSend }] = useState(data.settings)
  const { holdMs, repeatGapMs } = data.settings
  const { link, status } = useXps()
  const last = song.parts.length - 1
  const start = only ?? 0
  const [recorder] = useState(() => createRecorder({ start, last, only: only !== undefined }))
  const [partIndex, setPartIndex] = useState(start)
  const [count, setCount] = useState(0)
  const [done, setDone] = useState<ReadonlySet<number>>(new Set())
  const [warning, setWarning] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [closing, setClosing] = useState(false)
  const ctrl = useRef<ShowController | null>(null)
  const asking = useConfirmOpen()

  useEffect(() => {
    if (!link) return
    const refresh = () => { setCount(recorder.count); setDone(new Set(recorder.takes().keys())) }
    const tracker = createKeyTracker({ onAttack: a => { recorder.add(a); refresh() } })
    let shown = start
    const c = new ShowController(link, [song], sceneChannel, view => {
      setWarning(view.warning)
      const to = view.position.partIndex
      if (to === shown) return
      tracker.flush() // o que já foi tocado pertence à parte que está terminando
      tracker.reset() // a troca pode mudar o canal do "soltar" das teclas apertadas
      recorder.goTo(to)
      shown = to
      setPartIndex(to)
      refresh()
    }, () => {}, { groupSend: groupSend ?? GROUP_SEND })
    ctrl.current = c
    const offs = [
      link.onMessage((d, time) => tracker.receive(parseNotes(d), time)),
      link.onStatus(s => { if (s === 'disconnected') tracker.reset() }),
    ]
    void c.startAt({ songIndex: 0, partIndex: start })
    return () => { offs.forEach(off => off()); c.dispose(); ctrl.current = null }
  }, [link, song, sceneChannel, groupSend, start, recorder])

  useKeepAwake()
  usePedalKeys({ holdMs, repeatGapMs, enabled: !asking && !closing }, a => ctrl.current?.dispatch(a))

  const allowLeave = usePreventRemove((count > 0 || done.size > 0) && !closing, ({ repeat }) => {
    void askConfirm({ title: 'Descartar a gravação?', message: 'As notas gravadas agora serão perdidas.', confirmLabel: 'Descartar gravação', tone: 'danger', icon: 'exit' })
      .then(ok => { if (ok) { setClosing(true); repeat() } })
  })

  async function save() {
    if (closing) return
    setClosing(true)
    const takes = new Map(Array.from(recorder.takes(), ([i, take]) => [song.parts[i].id, take]))
    try {
      await updateData(d => {
        const current = d.songs.find(s => s.id === song.id)
        return current ? upsertSong(d, applyTakes(current, takes)) : d
      })
    } catch (e) {
      setClosing(false)
      setError(`Não foi possível salvar: ${e instanceof Error ? e.message : String(e)}`)
      return
    }
    allowLeave()
    router.back()
  }

  const recording = partIndex < last && (only === undefined || partIndex === only)
  return (
    <Screen>
      <Page>
        <PageHead title="Gravar trocas" sub={song.title} />
        {status !== 'connected' ? <Notice error text="Conecte o teclado para gravar." /> : warning && <Notice error text={warning} />}

        <Panel>
          <Text style={s.now}>{song.parts[partIndex].name}</Text>
          <Text accessibilityLiveRegion="polite" style={s.count}>
            {recording ? hits(count) : partIndex === last ? LAST_PART : 'Parte regravada. Agora é só salvar.'}
          </Text>
          <Hint>{HELP}</Hint>
        </Panel>

        <View style={s.parts}>
          {song.parts.map((p, i) => {
            const on = i === partIndex
            return (
              <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ selected: on }}
                accessibilityLabel={`${p.name}${done.has(i) ? ', gravada agora' : ''}`}
                onPress={() => ctrl.current?.tapPart(i)} style={({ pressed }) => [s.part, on && s.partOn, pressed && s.pressed]}>
                <Text style={[s.partName, on && s.partNameOn]}>{p.name}</Text>
                {done.has(i) && <Text style={s.done}>gravada</Text>}
              </Pressable>
            )
          })}
        </View>

        {error && <Notice error text={error} />}
        <Hint>Só entram as partes que terminaram com uma troca.</Hint>
        <Actions>
          <Button label="Salvar gravação" tone="primary" disabled={closing || done.size === 0} onPress={() => { void save() }} />
          <Button label="Descartar" tone="quiet" onPress={() => router.back()} />
        </Actions>
      </Page>
    </Screen>
  )
}

const s = StyleSheet.create({
  now: { color: colors.led, fontFamily: fonts.tituloForte, fontSize: 48, lineHeight: 58 },
  count: { color: colors.papel, fontFamily: fonts.textoForte, fontSize: 20 },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  part: { minHeight: 64, paddingHorizontal: 20, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', borderRadius: radius.ctl, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassiAlto },
  partOn: { borderColor: colors.led, backgroundColor: colors.ledFundo },
  partName: { color: colors.papel, fontFamily: fonts.titulo, fontSize: 22, lineHeight: 28 },
  partNameOn: { color: colors.led },
  done: { color: colors.ok, fontFamily: fonts.texto, fontSize: 14 },
  pressed: { opacity: 0.75 },
})
