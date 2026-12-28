import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import type { XpsLink } from '../midi/connection'
import { applyGroupMessages, GROUP_SEND, partsInMask, sceneSelectMessages, type GroupOrder } from '../midi/protocol'
import { DEFAULT_PEDAL, type PedalAction } from '../pedal/pedal'
import { usePedalKeys } from '../pedal/usePedalKeys'
import { colors, radius } from './theme'

const SCENE_SETTLE_MS = 150
const LOG_MAX = 200
const GAPS = [15, 10, 5, 2, 0]
const ORDERS: { order: GroupOrder; label: string }[] = [{ order: 'atual', label: 'Atual' }, { order: 'rapida', label: 'Rápida' }]
const PEDAL_LABELS: Record<PedalAction, string> = {
  nextPart: 'Próxima parte (toque)',
  prevPart: 'Parte anterior (toque)',
  nextSong: 'Próxima música (segurar)',
  prevSong: 'Música anterior (segurar)',
}

const hex = (d: Uint8Array) => Array.from(d, b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function Button(props: { label: string; name?: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.name ?? props.label} disabled={props.disabled}
      onPress={() => { props.onPress() }}
      style={({ pressed }) => [s.btn, props.primary && s.btnPrimary, pressed && s.pressed, props.disabled && s.disabled]}>
      <Text style={[s.btnText, props.primary && s.btnTextPrimary]}>{props.label}</Text>
    </Pressable>
  )
}

function Choice(props: { label: string; name: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.name} accessibilityState={{ selected: props.on }}
      onPress={() => { props.onPress() }} style={({ pressed }) => [s.btn, props.on && s.padOn, pressed && s.pressed]}>
      <Text style={[s.btnText, props.on && s.padNumOn]}>{props.label}</Text>
    </Pressable>
  )
}

function Stepper(props: { label: string; value: number; max: number; steps: number[]; onChange: (n: number) => void }) {
  const change = (d: number) => props.onChange(clamp(props.value + d, 1, props.max))
  return (
    <View style={s.stepper}>
      <Text style={s.label}>{props.label}</Text>
      <View style={s.row}>
        {[...props.steps].reverse().map(n => <Button key={-n} label={`−${n}`} name={`${props.label}: menos ${n}`} onPress={() => change(-n)} />)}
        <Text style={s.value}>{props.value}</Text>
        {props.steps.map(n => <Button key={n} label={`+${n}`} name={`${props.label}: mais ${n}`} onPress={() => change(n)} />)}
      </View>
    </View>
  )
}

/** Tela de teste: prova a conexão USB, a troca de cena e de group e o pedal, sem depender de setlists. */
export function DiagnosticScreen(props: { link: XpsLink | null; error: string | null; onRetry: () => void; onBack?: () => void }) {
  const { link } = props
  const [status, setStatus] = useState(link?.status ?? 'disconnected')
  const [channel, setChannel] = useState(1)
  const [scene, setScene] = useState(1)
  const [masks, setMasks] = useState<number[] | null>(null)
  const [group, setGroup] = useState<number | null>(null)
  const [gapMs, setGapMs] = useState(GROUP_SEND.gapMs)
  const [order, setOrder] = useState(GROUP_SEND.order)
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [pedal, setPedal] = useState<string[]>([])
  const [log, setLog] = useState<{ id: number; text: string }[]>([])
  const nextId = useRef(0)

  useEffect(() => {
    if (!link) return
    setStatus(link.status)
    const offs = [
      link.onStatus(setStatus),
      link.onMessage(d => {
        if (d[0] >= 0xF8) return // relógio e sinal de presença: chegam o tempo todo
        const entry = { id: nextId.current++, text: hex(d) }
        setLog(l => [entry, ...l].slice(0, LOG_MAX))
      }),
    ]
    return () => offs.forEach(off => off())
  }, [link])

  usePedalKeys({ ...DEFAULT_PEDAL, enabled: true }, a => setPedal(p => [...p, PEDAL_LABELS[a]]))

  async function run(f: (l: XpsLink) => Promise<void>) {
    if (!link) return
    setBusy(true)
    setMessage(null)
    try {
      await f(link)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function read(l: XpsLink) {
    const result = await l.readGroups()
    setMasks(result)
    setGroup(null)
    if (!result) setMessage('O teclado não respondeu. Confira o cabo e se Rx Exclusive está ON.')
  }

  const changeScene = () => run(async l => {
    await l.send(sceneSelectMessages(channel - 1, scene))
    await new Promise(r => setTimeout(r, SCENE_SETTLE_MS))
    await read(l)
  })

  const applyGroup = (g: number, mask: number) => run(async l => {
    if (!mask) { setMessage(`O group ${g} desta cena está vazio.`); return }
    await l.send(applyGroupMessages(mask, order), gapMs)
    setGroup(g)
  })

  const shareLog = () => {
    const report = [
      `Conexão: ${status}${props.error ? ` (${props.error})` : ''}`,
      `Canal ${channel}, cena ${scene}, groups ${masks ? masks.join(',') : 'não lidos'}`,
      `Troca: intervalo ${gapMs} ms, ordem ${order}`,
      `Pedal: ${pedal.join(' | ') || 'nada'}`,
      'Recebido (mais novo primeiro):',
      ...log.map(l => l.text),
    ].join('\n')
    void Share.share({ message: report })
  }

  const connected = status === 'connected'
  const off = !connected || busy

  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.content}>
        {props.onBack && <View style={s.row}><Button label="Voltar" onPress={props.onBack} /></View>}
        <View style={s.head}>
          <Text style={s.title}>Teste do teclado e do pedal</Text>
          <Text style={[s.pill, { color: connected ? colors.ok : colors.alerta }]}>{connected ? 'Teclado conectado' : 'Sem teclado'}</Text>
        </View>
        {!connected && (
          <View style={s.panel}>
            <Text style={s.text}>{props.error ?? 'Ligue o XPS-10X pelo cabo USB, na porta USB COMPUTER. A conexão é automática.'}</Text>
            <Button label="Tentar de novo" onPress={props.onRetry} />
          </View>
        )}
        {message && <Text accessibilityRole="alert" style={s.alert}>{message}</Text>}

        <View style={s.panel}>
          <Text style={s.h2}>Cena</Text>
          <Stepper label="Canal" value={channel} max={16} steps={[1]} onChange={setChannel} />
          <Stepper label="Cena" value={scene} max={256} steps={[1, 10]} onChange={setScene} />
          <View style={s.row}>
            <Button label="Trocar cena" primary disabled={off} onPress={changeScene} />
            <Button label="Ler groups" disabled={off} onPress={() => run(read)} />
          </View>
        </View>

        <View style={s.panel}>
          <Text style={s.h2}>Groups</Text>
          {!masks && <Text style={s.text}>Troque a cena ou toque em "Ler groups".</Text>}
          <View style={s.row}>
            {masks?.map((mask, i) => {
              const parts = partsInMask(mask).join(', ')
              return (
                <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: group === i + 1 }}
                  accessibilityLabel={`Group ${i + 1}, ${parts ? `partes ${parts}` : 'vazio'}`} disabled={off}
                  onPress={() => applyGroup(i + 1, mask)}
                  style={({ pressed }) => [s.pad, group === i + 1 && s.padOn, pressed && s.pressed]}>
                  <Text style={[s.padNum, group === i + 1 && s.padNumOn]}>{i + 1}</Text>
                  <Text style={s.padParts}>{parts || '—'}</Text>
                </Pressable>
              )
            })}
          </View>
        </View>

        <View style={s.panel}>
          <Text style={s.h2}>Velocidade da troca</Text>
          <Text style={s.text}>Vale só nesta tela. Escolha um valor e troque de group várias vezes, conferindo se o som sempre muda certo.</Text>
          <Text style={s.label}>Intervalo entre mensagens (ms)</Text>
          <View style={s.row}>
            {GAPS.map(g => <Choice key={g} label={String(g)} name={`Intervalo ${g} ms`} on={g === gapMs} onPress={() => setGapMs(g)} />)}
          </View>
          <Text style={s.label}>Ordem das mensagens</Text>
          <View style={s.row}>
            {ORDERS.map(o => <Choice key={o.order} label={o.label} name={`Ordem ${o.label}`} on={o.order === order} onPress={() => setOrder(o.order)} />)}
          </View>
        </View>

        <View style={s.panel}>
          <Text style={s.h2}>Pedal</Text>
          {pedal.length === 0 && <Text style={s.text}>Pise no pedal: um toque e depois segurando.</Text>}
          {pedal.map((p, i) => ({ p, i })).slice(-6).map(({ p, i }) => <Text key={i} style={s.text}>{`${i + 1}. ${p}`}</Text>)}
        </View>

        <View style={s.panel}>
          <View style={s.head}>
            <Text style={s.h2}>Recebido do teclado</Text>
            <Button label="Compartilhar registro" onPress={shareLog} />
          </View>
          {log.slice(0, 20).map(l => <Text key={l.id} style={s.mono}>{l.text}</Text>)}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.palco },
  content: { padding: 20, gap: 16, width: '100%', maxWidth: 880, alignSelf: 'center' },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: colors.papel, fontSize: 28, fontWeight: '700' },
  h2: { color: colors.papel, fontSize: 20, fontWeight: '700' },
  pill: { fontSize: 16, fontWeight: '700' },
  panel: { backgroundColor: colors.chassi, borderColor: colors.fresta, borderWidth: 1, borderRadius: radius.bloco, padding: 18, gap: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  stepper: { gap: 8 },
  label: { color: colors.grafite, fontSize: 15, fontWeight: '700' },
  value: { color: colors.papel, fontSize: 24, fontWeight: '700', minWidth: 56, textAlign: 'center', fontVariant: ['tabular-nums'] },
  text: { color: colors.grafite, fontSize: 16 },
  mono: { color: colors.papel, fontSize: 14, fontFamily: 'monospace' },
  alert: { backgroundColor: colors.alerta, color: colors.alertaTinta, fontSize: 18, fontWeight: '700', padding: 16, borderRadius: radius.ctl, overflow: 'hidden' },
  btn: { minHeight: 48, minWidth: 48, paddingHorizontal: 16, borderRadius: radius.ctl, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassiAlto, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: colors.ledCheio, borderColor: colors.ledCheio },
  btnText: { color: colors.papel, fontSize: 16, fontWeight: '700' },
  btnTextPrimary: { color: colors.ledTinta },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
  pad: { minWidth: 76, minHeight: 72, padding: 8, borderRadius: radius.ctl, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassiAlto, alignItems: 'center', justifyContent: 'center' },
  padOn: { borderColor: colors.led, backgroundColor: colors.ledFundo },
  padNum: { color: colors.papel, fontSize: 24, fontWeight: '700' },
  padNumOn: { color: colors.led },
  padParts: { color: colors.grafite, fontSize: 13 },
})
