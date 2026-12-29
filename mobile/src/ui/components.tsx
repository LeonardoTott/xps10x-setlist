import { createContext, use, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { partsInMask } from '../midi/protocol'
import { useXps } from '../state/store'
import { IconBack, IconSearch, type IconType } from './icons'
import { colors, fonts, radius, useIsNarrow } from './theme'

type Tone = 'default' | 'primary' | 'quiet' | 'danger' | 'solidDanger'

const TONES: Record<Tone, { bg: string; pressed: string; border: string; fg: string }> = {
  default: { bg: colors.chassiAlto, pressed: '#303034', border: colors.frestaForte, fg: colors.papel },
  primary: { bg: colors.ledCheio, pressed: '#a80f16', border: colors.ledCheio, fg: colors.ledTinta },
  quiet: { bg: 'transparent', pressed: colors.chassiAlto, border: 'transparent', fg: colors.grafite },
  danger: { bg: 'transparent', pressed: colors.alertaFundo, border: 'transparent', fg: colors.alerta },
  solidDanger: { bg: colors.alerta, pressed: '#ffc061', border: colors.alerta, fg: colors.alertaTinta },
}

export function Button(props: {
  label: string
  /** Descrição para leitores de tela, quando o texto do botão não basta. */
  name?: string
  onPress: () => void
  icon?: IconType
  tone?: Tone
  small?: boolean
  /** Mostra só o ícone; `label` vira a descrição para leitores de tela. */
  iconOnly?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}) {
  const tone = TONES[props.tone ?? 'default']
  const Icon = props.icon
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.name ?? props.label} disabled={props.disabled}
      onPress={() => { props.onPress() }}
      style={({ pressed }) => [
        s.btn, props.small && s.btnSmall, props.iconOnly && s.btnIcon,
        { backgroundColor: pressed ? tone.pressed : tone.bg, borderColor: tone.border },
        props.disabled && s.disabled, props.style,
      ]}>
      {Icon && <Icon size={props.small ? 18 : 20} color={tone.fg} />}
      {!props.iconOnly && <Text style={[s.btnText, props.small && s.btnTextSmall, { color: tone.fg }]}>{props.label}</Text>}
    </Pressable>
  )
}

export function Input({ style, ...props }: TextInputProps) {
  const [focused, setFocused] = useState(false)
  return (
    <TextInput placeholderTextColor={colors.grafiteEscuro} selectionColor={colors.led} cursorColor={colors.led} {...props}
      onFocus={e => { setFocused(true); props.onFocus?.(e) }}
      onBlur={e => { setFocused(false); props.onBlur?.(e) }}
      style={[s.input, focused && s.inputFocused, style]} />
  )
}

export function Field({ label, style, ...props }: TextInputProps & { label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.field, style]}>
      <Text style={s.fieldLabel}>{label}</Text>
      <Input accessibilityLabel={label} {...props} />
    </View>
  )
}

export function SearchInput(props: { placeholder: string; value: string; onChangeText: (t: string) => void }) {
  return (
    <View>
      <Input accessibilityLabel="Buscar música" style={s.search} autoCorrect={false} returnKeyType="search" {...props} />
      <View style={s.searchIcon} pointerEvents="none"><IconSearch size={20} color={colors.grafite} /></View>
    </View>
  )
}

/** Rolagem da página, para quem precisa rolar durante um arraste. */
export interface PageScroll {
  /** Posição atual da rolagem. */
  offset(): number
  scrollBy(dy: number): void
  /** Topo e base da área visível, em coordenadas da janela. */
  measure(cb: (top: number, bottom: number) => void): void
}
const PageScrollContext = createContext<PageScroll | null>(null)
export const usePageScroll = () => use(PageScrollContext)

/** Tela rolável com a largura de leitura do app; `wide` usa a largura toda. */
export function Page(props: { children: ReactNode; wide?: boolean }) {
  const narrow = useIsNarrow()
  const view = useRef<ComponentRef<typeof ScrollView>>(null)
  const frame = useRef<ComponentRef<typeof View>>(null)
  const pos = useRef({ y: 0, content: 0, visible: 0 })
  const scroll = useMemo<PageScroll>(() => ({
    offset: () => pos.current.y,
    scrollBy(dy) {
      const p = pos.current
      p.y = Math.max(0, Math.min(p.content - p.visible, p.y + dy))
      view.current?.scrollTo({ y: p.y, animated: false })
    },
    measure: cb => frame.current?.measureInWindow((_x, y, _w, h) => cb(y, y + h)),
  }), [])
  return (
    <KeyboardAvoidingView behavior="padding" style={s.page}>
      <View ref={frame} collapsable={false} style={s.page} onLayout={e => { pos.current.visible = e.nativeEvent.layout.height }}>
        <ScrollView ref={view} keyboardShouldPersistTaps="handled" scrollEventThrottle={16}
          onScroll={e => { pos.current.y = e.nativeEvent.contentOffset.y }}
          onContentSizeChange={(_w, h) => { pos.current.content = h }}
          contentContainerStyle={[s.pageContent, props.wide && s.pageContentWide, narrow && s.pageContentNarrow]}>
          <PageScrollContext value={scroll}>{props.children}</PageScrollContext>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  )
}

/** Moldura das telas que abrem por cima das abas. */
export function Screen(props: { children: ReactNode }) {
  return (
    <SafeAreaView style={s.screen}>
      <TopBar back />
      {props.children}
    </SafeAreaView>
  )
}

/** Barra do topo: marca (ou voltar), estado do teclado e, se a conexão falhou, o motivo. */
export function TopBar(props: { back?: boolean }) {
  const narrow = useIsNarrow()
  return (
    <>
    <View style={[s.topbar, narrow && s.topbarNarrow]}>
      {props.back
        ? <Button label="Voltar" icon={IconBack} tone="quiet" small onPress={() => router.back()} style={s.topbarBack} />
        : (
          <View style={s.brand}>
            <View style={s.brandMark}><View style={s.brandLed} /></View>
            <Text style={s.brandText}>Setlist{!narrow && <Text style={s.brandModel}> XPS-10X</Text>}</Text>
          </View>
        )}
      <ConnectionPill />
    </View>
    <ConnectionError />
    </>
  )
}

/** Lista agrupada em um bloco. */
export function ListBox(props: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.list, props.style]}>{props.children}</View>
}

/** Parte tocável de uma linha de lista. */
export function RowMain(props: { children: ReactNode; label: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.label} onPress={() => { props.onPress() }}
      style={({ pressed }) => [s.rowMain, pressed && s.rowPressed, props.style]}>
      {props.children}
    </Pressable>
  )
}

/** Botões do fim da tela. */
export function Actions(props: { children: ReactNode }) {
  return <View style={s.actions}>{props.children}</View>
}

export function PageHead(props: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <View style={s.head}>
      <View style={s.headText}>
        <Text accessibilityRole="header" style={s.h1}>{props.title}</Text>
        {props.sub && <Text style={s.sub}>{props.sub}</Text>}
      </View>
      {props.children}
    </View>
  )
}

export function H2(props: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={s.h2}>{props.children}</Text>
}

export function Panel(props: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.panel, props.style]}>{props.children}</View>
}

export function Hint(props: { children: ReactNode }) {
  return <Text style={s.hint}>{props.children}</Text>
}

export function Empty(props: { text: string; children?: ReactNode }) {
  return <View style={s.empty}><Text style={s.hint}>{props.text}</Text>{props.children}</View>
}

export function Notice(props: { text: string; error?: boolean }) {
  return (
    <Text accessibilityRole={props.error ? 'alert' : undefined} accessibilityLiveRegion="polite"
      style={[s.notice, props.error && s.noticeError]}>{props.text}</Text>
  )
}

/** Título e detalhe de uma linha de lista. */
export function RowText(props: { title: string; meta: string }) {
  return (
    <View style={s.rowText}>
      <Text numberOfLines={1} style={s.rowTitle}>{props.title}</Text>
      <Text numberOfLines={1} style={s.rowMeta}>{props.meta}</Text>
    </View>
  )
}

export const partCount = (n: number) => (n === 1 ? '1 parte' : `${n} partes`)
export const songCount = (n: number) => (n === 1 ? '1 música' : `${n} músicas`)

/** Número da cena como aparece no visor do teclado. */
export function SceneTag(props: { scene: number }) {
  return (
    <View accessible accessibilityLabel={`Cena ${props.scene}`} style={s.scene}>
      <Text style={s.sceneLabel}>cena</Text>
      <Text style={s.sceneNum}>{props.scene}</Text>
    </View>
  )
}

/** Fileira de 8 pads, como os do teclado, para escolher um group. */
export function GroupPads(props: { label: string; value: number; masks?: number[]; onChange: (g: number) => void }) {
  const narrow = useIsNarrow()
  return (
    <View style={s.pads} accessibilityLabel={props.label}>
      {[1, 2, 3, 4, 5, 6, 7, 8].map(g => {
        const parts = props.masks ? partsInMask(props.masks[g - 1]) : null
        const on = g === props.value
        return (
          <Pressable key={g} accessibilityRole="button" accessibilityState={{ selected: on }}
            accessibilityLabel={`${props.label}: group ${g}`}
            accessibilityHint={parts ? (parts.length ? `Partes ${parts.join(', ')}` : 'Group vazio') : undefined}
            onPress={() => { props.onChange(g) }}
            style={({ pressed }) => [s.pad, { flexBasis: narrow ? '22%' : '10%' }, parts?.length === 0 && s.padEmpty, on && s.padOn, pressed && s.pressed]}>
            <View style={[s.padLed, on && s.padLedOn]} />
            <Text style={[s.padNum, on && s.padNumOn]}>{g}</Text>
            {parts && <Text numberOfLines={1} style={[s.padParts, on && s.padPartsOn]}>{parts.length ? parts.join(',') : '—'}</Text>}
          </Pressable>
        )
      })}
    </View>
  )
}

/** Chave liga/desliga com o texto ao lado. */
export function Toggle(props: { label: string; name?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={props.name ?? props.label} accessibilityState={{ checked: props.on }}
      onPress={() => { props.onChange(!props.on) }} style={({ pressed }) => [s.toggle, pressed && s.pressed]}>
      <View style={[s.track, props.on && s.trackOn]}><View style={[s.knob, props.on && s.knobOn]} /></View>
      <Text style={[s.toggleText, props.on && s.toggleTextOn]}>{props.label}</Text>
    </Pressable>
  )
}

export function StatusPill(props: { connected: boolean; label: string }) {
  const color = props.connected ? colors.ok : colors.alerta
  return (
    <View style={[s.pill, { borderColor: color + '40', backgroundColor: color + '12' }]}>
      <View style={[s.pillDot, { backgroundColor: color }]} />
      <Text style={[s.pillText, { color }]}>{props.label}</Text>
    </View>
  )
}

export function ConnectionPill() {
  const x = useXps()
  if (x.status === 'connected') return <StatusPill connected label="Teclado conectado" />
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Conectar teclado" hitSlop={6}
      onPress={() => { void x.connect() }} style={({ pressed }) => [s.pill, pressed && s.pressed]}>
      <View style={s.pillDot} />
      <Text style={s.pillText}>Conectar teclado</Text>
    </Pressable>
  )
}

export function ConnectionError() {
  const x = useXps()
  const narrow = useIsNarrow()
  return x.error && x.status !== 'connected' ? <View style={[s.connError, narrow && s.topbarNarrow]}><Notice error text={x.error} /></View> : null
}

const s = StyleSheet.create({
  btn: { minHeight: 48, paddingHorizontal: 18, borderRadius: radius.ctl, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnSmall: { minHeight: 44, paddingHorizontal: 14 },
  btnIcon: { minWidth: 44, minHeight: 44, paddingHorizontal: 0 },
  btnText: { fontFamily: fonts.textoForte, fontSize: 16 },
  btnTextSmall: { fontSize: 15 },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.75 },
  toggle: { minHeight: 48, minWidth: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { width: 46, height: 26, padding: 3, borderRadius: 13, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassiFundo },
  trackOn: { borderColor: colors.ledBorda, backgroundColor: colors.ledFundoOpaco },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.grafiteEscuro },
  knobOn: { alignSelf: 'flex-end', backgroundColor: colors.led },
  toggleText: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 16 },
  toggleTextOn: { color: colors.papel },
  input: { minHeight: 50, paddingHorizontal: 16, borderWidth: 1, borderColor: colors.frestaForte, borderRadius: radius.ctl, backgroundColor: colors.chassiFundo, color: colors.papel, fontFamily: fonts.texto, fontSize: 17 },
  inputFocused: { borderColor: colors.led },
  field: { gap: 8 },
  fieldLabel: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 15 },
  search: { paddingLeft: 46 },
  searchIcon: { position: 'absolute', left: 14, top: 0, bottom: 0, justifyContent: 'center' },
  screen: { flex: 1, backgroundColor: colors.palco },
  page: { flex: 1, backgroundColor: colors.palco },
  pageContent: { width: '100%', maxWidth: 880, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 28, paddingBottom: 40, gap: 24 },
  pageContentWide: { maxWidth: '100%' },
  pageContentNarrow: { paddingHorizontal: 16, paddingTop: 20, gap: 20 },
  topbar: { minHeight: 64, paddingHorizontal: 24, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, borderBottomWidth: 1, borderColor: colors.fresta, backgroundColor: colors.palco },
  topbarNarrow: { paddingHorizontal: 16 },
  connError: { paddingHorizontal: 24, paddingTop: 12 },
  topbarBack: { marginLeft: -14 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: { width: 28, height: 28, borderRadius: 8, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassiAlto, alignItems: 'center', justifyContent: 'center' },
  brandLed: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.led },
  brandText: { color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 23 },
  brandModel: { color: colors.grafite, fontFamily: fonts.titulo },
  list: { backgroundColor: colors.chassi, borderColor: colors.fresta, borderWidth: 1, borderRadius: radius.bloco },
  rowMain: { flex: 1, minWidth: 0, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.bloco },
  rowPressed: { backgroundColor: colors.chassiAlto },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, borderTopWidth: 1, borderColor: colors.fresta, paddingTop: 24 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  headText: { flexShrink: 1 },
  h1: { color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 42, lineHeight: 51 },
  h2: { color: colors.papel, fontFamily: fonts.titulo, fontSize: 25 },
  sub: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 17, marginTop: 4 },
  panel: { backgroundColor: colors.chassi, borderColor: colors.fresta, borderWidth: 1, borderRadius: radius.bloco, padding: 22, gap: 18 },
  hint: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 16, lineHeight: 23 },
  empty: { alignItems: 'flex-start', gap: 14, padding: 26, borderRadius: radius.bloco, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.frestaForte },
  notice: { paddingVertical: 14, paddingHorizontal: 18, borderRadius: radius.ctl, borderWidth: 1, overflow: 'hidden', fontFamily: fonts.texto, fontSize: 16, backgroundColor: colors.chassiAlto, borderColor: colors.frestaForte, color: colors.papel },
  noticeError: { backgroundColor: colors.alertaFundo, borderColor: 'rgba(255, 178, 62, 0.3)', color: '#ffd79a' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: colors.papel, fontFamily: fonts.titulo, fontSize: 24, lineHeight: 29 },
  rowMeta: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 15 },
  scene: { minWidth: 58, height: 46, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: colors.fresta, backgroundColor: colors.chassiFundo, alignItems: 'center', justifyContent: 'center' },
  sceneLabel: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 11, lineHeight: 13 },
  sceneNum: { color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 21, lineHeight: 23 },
  pads: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.fresta, backgroundColor: colors.chassiFundo },
  pad: { flexGrow: 1, minHeight: 64, paddingTop: 12, paddingBottom: 6, paddingHorizontal: 4, borderRadius: radius.ctl, borderWidth: 1, borderColor: colors.fresta, backgroundColor: colors.chassiMedio, alignItems: 'center', justifyContent: 'center' },
  padOn: { backgroundColor: colors.ledFundoOpaco, borderColor: colors.ledBorda, opacity: 1 },
  padEmpty: { opacity: 0.4 },
  padLed: { position: 'absolute', top: 6, width: 14, height: 3, borderRadius: 2, backgroundColor: colors.frestaForte },
  padLedOn: { backgroundColor: colors.led },
  padNum: { color: colors.grafite, fontFamily: fonts.tituloForte, fontSize: 23, lineHeight: 26 },
  padNumOn: { color: colors.led },
  padParts: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 13 },
  padPartsOn: { color: '#ff9c94' },
  pill: { minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassi, flexDirection: 'row', alignItems: 'center', gap: 8 },
  pillDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.grafiteEscuro },
  pillText: { color: colors.papel, fontFamily: fonts.textoForte, fontSize: 15 },
})
