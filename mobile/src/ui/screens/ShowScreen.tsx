import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useKeepAwake } from 'expo-keep-awake'
import { NavigationBar } from 'expo-navigation-bar'
import { router, usePreventRemove } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaView } from 'react-native-safe-area-context'
import { resolveSetlist, upsertSong, type Song } from '../../data/model'
import { songPath } from '../../data/path'
import type { XpsLink } from '../../midi/connection'
import { GROUP_SEND } from '../../midi/protocol'
import { usePedalKeys } from '../../pedal/usePedalKeys'
import { clearPosition, savedPosition, savePosition } from '../../show/resume'
import { ShowController, type AutoView, type ShowView } from '../../show/showController'
import { isOffPath, positionAt, type ShowPosition } from '../../show/showState'
import { updateData, useAppData, useXps } from '../../state/store'
import { Button, Empty, Page, PageHead, Screen, StatusPill, Toggle } from '../components'
import { askConfirm, useConfirmOpen } from '../confirm'
import { IconBack, IconChevron, IconExit, IconRestart } from '../icons'
import { colors, fonts, radius, useIsNarrow } from '../theme'

/** Porta de entrada do show: sem acesso ao MIDI do aparelho não há o que controlar. */
export function ShowGate(props: { setlistId: string }) {
  const xps = useXps()
  if (xps.link) return <ShowScreen setlistId={props.setlistId} link={xps.link} />
  return (
    <Screen>
      <Page>
        <PageHead title="Conecte o teclado" sub="Ligue o XPS-10X no aparelho pelo cabo USB (porta USB COMPUTER) e toque em conectar." />
        <Button label="Tentar de novo" tone="primary" style={s.start} onPress={() => { void xps.connect() }} />
      </Page>
    </Screen>
  )
}

export function ShowScreen(props: { setlistId: string; link: XpsLink }) {
  const { setlistId, link } = props
  const [data] = useAppData()
  // a lista de músicas fica fixa durante o show (editar no meio não muda o que está tocando)
  const [songs] = useState(() => resolveSetlist(data, setlistId))
  const setlist = data.setlists.find(x => x.id === setlistId)

  if (songs.length > 0) return <Stage setlistId={setlistId} name={setlist?.name ?? ''} songs={songs} link={link} />
  return (
    <Screen>
      <Page>
        <Empty text={setlist
          ? `A setlist "${setlist.name}" ainda não tem músicas. Adicione músicas a ela antes de iniciar o show.`
          : 'Esta setlist não existe mais.'} />
      </Page>
    </Screen>
  )
}

function Stage({ setlistId, name, songs, link }: { setlistId: string; name: string; songs: ReturnType<typeof resolveSetlist>; link: XpsLink }) {
  const [data] = useAppData()
  const [{ holdMs, repeatGapMs, sceneChannel, groupSend }] = useState(data.settings)
  const [startAuto] = useState(data.settings.autoSwitch !== false)
  const [resumeFrom] = useState(() => savedPosition(setlistId))
  const [view, setView] = useState<ShowView>({ position: resumeFrom ?? positionAt(songs, 0, 0), status: link.status, warning: null, busy: false, auto: { state: startAuto ? 'none' : 'off', progress: 0 } })
  const [leaving, setLeaving] = useState(false)
  const ctrl = useRef<ShowController | null>(null)
  const narrow = useIsNarrow()
  const asking = useConfirmOpen()

  useEffect(() => {
    const c = new ShowController(link, songs, sceneChannel, setView, (songId, masks) => {
      void updateData(d => {
        const x = d.songs.find(y => y.id === songId)
        return x ? upsertSong(d, { ...x, groupMasks: masks }) : d
      })
    }, { auto: startAuto, groupSend: groupSend ?? GROUP_SEND })
    ctrl.current = c
    void (resumeFrom ? c.startAt(resumeFrom) : c.start())
    return () => { c.dispose(); ctrl.current = null }
  }, [link, songs, sceneChannel, resumeFrom, startAuto, groupSend])

  function setAuto(on: boolean) {
    ctrl.current?.setAuto(on)
    void updateData(d => ({ ...d, settings: { ...d.settings, autoSwitch: on } })).catch(() => {}) // não gravou: vale só neste show
  }

  useKeepAwake()
  usePedalKeys({ holdMs, repeatGapMs, enabled: !asking && !leaving }, a => ctrl.current?.dispatch(a))

  const { songIndex, stepIndex, partIndex } = view.position
  // guarda a posição para retomar se o app fechar sem querer
  useEffect(() => { if (!leaving) void savePosition(setlistId, { songIndex, stepIndex, partIndex }) }, [setlistId, songIndex, stepIndex, partIndex, leaving])

  const allowLeave = usePreventRemove(!leaving, ({ repeat }) => { void leave(repeat) })
  async function leave(go: () => void) {
    if (!(await askConfirm({ title: 'Sair do show?', confirmLabel: 'Sair do show', icon: 'exit' }))) return
    setLeaving(true)
    void clearPosition()
    go()
  }

  const song = songs[songIndex]
  const next = songs[songIndex + 1]
  const banner = view.warning ?? (view.status === 'disconnected' ? 'Teclado desconectado' : null)

  return (
    <SafeAreaView style={[s.show, narrow && s.showNarrow]}>
      <StatusBar hidden />
      <NavigationBar hidden />
      <SongList name={name} titles={songs.map(x => x.title)} current={songIndex} narrow={narrow} onTap={i => ctrl.current?.tapSong(i)} />

      <View style={[s.main, narrow && s.mainNarrow]}>
        <View style={s.bar}>
          <StatusPill connected={view.status === 'connected'} label={view.status !== 'connected' ? 'Sem teclado' : narrow ? 'Conectado' : 'Teclado conectado'} />
          <View style={s.autoControls}>
            <Toggle label={narrow ? 'Auto' : 'Automático'} name="Automático" on={view.auto.state !== 'off'} onChange={setAuto} />
            {/* tocar na música atual já faz isto: volta ao primeiro trecho e reenvia a cena */}
            <Button label="Recomeçar" name="Recomeçar música" icon={IconRestart} iconOnly={narrow} onPress={() => ctrl.current?.tapSong(songIndex)} />
          </View>
          <Button label="Sair do show" icon={IconExit} tone="quiet" iconOnly={narrow}
            onPress={() => { void leave(() => { allowLeave(); router.back() }) }} />
        </View>

        {banner && <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.alert}>{banner}</Text>}

        <View style={s.head}>
          <Text testID="show-title" accessibilityRole="header" numberOfLines={2} adjustsFontSizeToFit
            style={[s.title, narrow && s.titleNarrow]}>{song.title}</Text>
          <Text style={s.count}><Text style={s.countNow}>{songIndex + 1}</Text> / {songs.length}</Text>
        </View>

        {song.path && <PathStatus song={song} position={view.position} />}
        <AutoStatus auto={view.auto} />

        <ScrollView style={s.fill} contentContainerStyle={s.parts}>
          {song.parts.length === 0 && <Text style={s.noParts}>Esta música não tem partes cadastradas; só a cena foi trocada.</Text>}
          {song.parts.map((p, i) => {
            const on = i === partIndex
            return (
              <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`${p.name}, group ${p.group}`} accessibilityState={{ selected: on }}
                onPress={() => ctrl.current?.tapPart(i)}
                style={({ pressed }) => [s.part, { flexBasis: narrow ? 140 : 190 }, on && s.partOn, pressed && s.pressed]}>
                <View style={[s.led, on && s.ledOn]} />
                <Text numberOfLines={2} adjustsFontSizeToFit style={[s.partName, narrow && s.partNameNarrow, on && s.partNameOn]}>{p.name}</Text>
                <Text style={[s.partGroup, on && s.partGroupOn]}>group {p.group}</Text>
              </Pressable>
            )
          })}
        </ScrollView>

        <View style={s.nav}>
          <Pressable accessibilityRole="button" accessibilityLabel="Música anterior" disabled={songIndex === 0}
            onPress={() => ctrl.current?.dispatch('prevSong')}
            style={({ pressed }) => [s.navBtn, songIndex === 0 && s.disabled, pressed && s.pressed]}>
            <IconBack size={26} />
            {!narrow && <Text style={s.navText}>Música anterior</Text>}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={next ? `Próxima música, ${next.title}` : 'Próxima música'} disabled={!next}
            onPress={() => ctrl.current?.dispatch('nextSong')}
            style={({ pressed }) => [s.navBtn, s.navNext, !next && s.disabled, pressed && s.pressed]}>
            <View style={s.nextText}>
              <Text style={s.nextLabel}>Próxima música</Text>
              {next && <Text numberOfLines={1} style={s.nextTitle}>{next.title}</Text>}
            </View>
            <IconChevron size={28} />
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  )
}

/** Ponto da música no caminho gravado e o timbre que vem depois. */
function PathStatus({ song, position }: { song: Song; position: ShowPosition }) {
  const path = songPath(song)
  const nameOf = (partId?: string) => song.parts.find(p => p.id === partId)?.name
  const where = isOffPath(position, song) ? 'fora da gravação' : `${position.stepIndex + 1} de ${path.length}`
  const next = nameOf(path[position.stepIndex + 1]?.partId)
  return (
    <View style={s.path}>
      <Text numberOfLines={1} style={s.pathNow}>{`Agora: ${song.parts[position.partIndex]?.name} (${where})`}</Text>
      <Text numberOfLines={1} style={s.pathNext}>{next ? `Depois: ${next}` : 'Fim da gravação'}</Text>
    </View>
  )
}

/** Andamento da troca automática. Ligada, ocupa sempre a mesma altura, para as partes não pularem de lugar; desligada, não ocupa espaço. */
function AutoStatus({ auto }: { auto: AutoView }) {
  if (auto.state === 'off') return null
  const percent = Math.round(auto.progress * 100)
  return (
    <View testID="auto-status" style={s.auto}>
      {auto.state === 'lost' && <Text accessibilityLiveRegion="polite" style={[s.autoText, s.autoLost]}>Use o pedal</Text>}
      {auto.state === 'following' && (
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Acompanhando"
          accessibilityValue={{ min: 0, max: 100, now: percent }} style={s.autoTrack}>
          <View style={[s.autoFill, { width: `${percent}%` }]} />
        </View>
      )}
    </View>
  )
}

/** Músicas do show; a atual fica sempre à vista. */
function SongList(props: { name: string; titles: string[]; current: number; narrow: boolean; onTap: (i: number) => void }) {
  const { current } = props
  const view = useRef<ComponentRef<typeof ScrollView>>(null)
  const rows = useRef(new Map<number, { y: number; height: number }>())
  const area = useRef({ y: 0, height: 0 })

  function reveal(animated: boolean) {
    const row = rows.current.get(current)
    const { y, height } = area.current
    if (!row || !height || (row.y >= y && row.y + row.height <= y + height)) return
    view.current?.scrollTo({ y: Math.max(0, row.y - (height - row.height) / 2), animated })
  }
  useEffect(() => reveal(true), [current]) // só quando a música muda: rolar com o dedo não é desfeito

  return (
    <View style={[s.list, props.narrow && s.listNarrow]}>
      <Text numberOfLines={1} style={s.listTitle}>{props.name}</Text>
      <ScrollView ref={view} scrollEventThrottle={32} accessibilityLabel={`Músicas de ${props.name}`}
        onScroll={e => { area.current.y = e.nativeEvent.contentOffset.y }}
        onLayout={e => { area.current.height = e.nativeEvent.layout.height; reveal(false) }}
        onContentSizeChange={() => reveal(false)}>
        {props.titles.map((title, i) => {
          const on = i === current
          return (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${i + 1}, ${title}`} accessibilityState={{ selected: on }}
              onLayout={e => rows.current.set(i, e.nativeEvent.layout)}
              onPress={() => props.onTap(i)} style={({ pressed }) => [s.item, on && s.itemOn, pressed && s.pressed]}>
              <Text style={[s.itemNum, on && s.itemNumOn]}>{i + 1}</Text>
              <Text style={[s.itemText, on && s.itemTextOn]}>{title}</Text>
            </Pressable>
          )
        })}
      </ScrollView>
    </View>
  )
}

const s = StyleSheet.create({
  start: { alignSelf: 'flex-start' },
  fill: { flex: 1 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.35 },
  show: { flex: 1, flexDirection: 'row', backgroundColor: colors.palco },
  showNarrow: { flexDirection: 'column' },
  list: { width: '20%', minWidth: 200, paddingVertical: 14, paddingHorizontal: 10, backgroundColor: colors.chassi, borderRightWidth: 1, borderColor: colors.fresta },
  listNarrow: { width: '100%', maxHeight: '28%', borderRightWidth: 0, borderBottomWidth: 1 },
  listTitle: { color: colors.grafite, fontFamily: fonts.titulo, fontSize: 17, paddingHorizontal: 12, paddingBottom: 10 },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderLeftWidth: 3, borderColor: 'transparent', marginBottom: 2 },
  itemOn: { backgroundColor: colors.chassiAlto, borderColor: colors.led },
  itemNum: { minWidth: 22, textAlign: 'right', color: colors.grafiteEscuro, fontFamily: fonts.titulo, fontSize: 17 },
  itemNumOn: { color: colors.led },
  itemText: { flex: 1, color: colors.grafite, fontFamily: fonts.texto, fontSize: 16, lineHeight: 21 },
  itemTextOn: { color: colors.papel, fontFamily: fonts.textoForte },
  main: { flex: 1, gap: 20, paddingTop: 16, paddingHorizontal: 28, paddingBottom: 24 },
  mainNarrow: { gap: 14, paddingTop: 12, paddingHorizontal: 16, paddingBottom: 16 },
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  autoControls: { flexDirection: 'row', alignItems: 'center', columnGap: 16 },
  alert: { paddingVertical: 16, paddingHorizontal: 20, borderRadius: radius.ctl, overflow: 'hidden', backgroundColor: colors.alerta, color: colors.alertaTinta, fontFamily: fonts.textoForte, fontSize: 22 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 20 },
  title: { flex: 1, color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 72, lineHeight: 87 },
  titleNarrow: { fontSize: 44, lineHeight: 53 },
  count: { paddingVertical: 4, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.fresta, backgroundColor: colors.chassi, color: colors.grafite, fontFamily: fonts.titulo, fontSize: 24 },
  countNow: { color: colors.papel, fontFamily: fonts.tituloForte },
  path: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 24, rowGap: 2 },
  pathNow: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 20, lineHeight: 26 },
  pathNext: { color: colors.papel, fontFamily: fonts.titulo, fontSize: 28, lineHeight: 34 },
  auto: { height: 28, justifyContent: 'center' },
  autoText: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 20, lineHeight: 28 },
  autoLost: { color: colors.alerta },
  autoTrack: { height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: colors.chassiAlto },
  autoFill: { height: '100%', borderRadius: 5, backgroundColor: colors.led },
  noParts: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 18 },
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  part: { flexGrow: 1, minHeight: 124, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 14, borderRadius: radius.bloco, borderWidth: 2, borderColor: colors.frestaForte, backgroundColor: colors.chassiMedio },
  partOn: { backgroundColor: colors.ledCheio, borderColor: colors.led },
  led: { position: 'absolute', top: 14, left: 16, width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassiFundo },
  ledOn: { backgroundColor: colors.ledTinta, borderColor: colors.ledTinta },
  partName: { color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 38, lineHeight: 46, textAlign: 'center' },
  partNameNarrow: { fontSize: 29, lineHeight: 35 },
  partNameOn: { color: colors.ledTinta },
  partGroup: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 15 },
  partGroupOn: { color: colors.ledTinta },
  nav: { flexDirection: 'row', gap: 14 },
  navBtn: { flex: 1, minHeight: 76, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: radius.bloco, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassiAlto },
  navNext: { flex: 2, justifyContent: 'space-between' },
  navText: { color: colors.papel, fontFamily: fonts.textoForte, fontSize: 18 },
  nextText: { flex: 1, minWidth: 0 },
  nextLabel: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 15 },
  nextTitle: { color: colors.papel, fontFamily: fonts.titulo, fontSize: 25, lineHeight: 30 },
})
