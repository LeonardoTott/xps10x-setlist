import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { backupName, pickBackup, shareBackup } from '../../data/backupFile'
import type { Settings } from '../../data/model'
import { exportBackup, importBackup } from '../../data/storage'
import { GROUP_GAPS, GROUP_ORDERS, GROUP_SEND } from '../../midi/protocol'
import { getData, setData, updateData, useAppData } from '../../state/store'
import { Button, Field, H2, Hint, Notice, Page, PageHead, Panel, songCount } from '../components'
import { askConfirm } from '../confirm'
import { IconDownload, IconSpeaker, IconUpload } from '../icons'
import { colors, fonts } from '../theme'

/** Campo de milissegundos: grava enquanto o valor é válido; ao sair, mostra o que ficou gravado. */
function MsField(props: { label: string; value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  return (
    <Field label={props.label} value={text ?? String(props.value)} keyboardType="number-pad" selectTextOnFocus style={s.short}
      onChangeText={t => {
        setText(t)
        const n = Number(t)
        if (t.trim() && Number.isInteger(n) && n >= 0 && n <= 10000) props.onChange(n)
      }}
      onBlur={() => setText(null)} />
  )
}

function Choice(props: { label: string; name: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={props.name} accessibilityState={{ selected: props.on }}
      onPress={props.onPress} style={[s.choice, props.on && s.choiceOn]}>
      <Text style={[s.choiceText, props.on && s.choiceTextOn]}>{props.label}</Text>
    </Pressable>
  )
}

export function SettingsScreen() {
  const [data] = useAppData()
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null)
  const st = data.settings
  const send = st.groupSend ?? GROUP_SEND
  const save = (patch: Partial<Settings>) => { void updateData(d => ({ ...d, settings: { ...d.settings, ...patch } })) }

  const attempt = async (f: () => Promise<string | null>) => {
    setMsg(null)
    try {
      const text = await f()
      if (text) setMsg({ text, error: false })
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), error: true })
    }
  }

  const exportFile = () => attempt(async () => {
    const name = backupName()
    await shareBackup(name, exportBackup(getData()))
    return `Backup gerado: ${name}`
  })

  const importFile = () => attempt(async () => {
    const text = await pickBackup()
    if (text === null) return null
    const imported = importBackup(text)
    const lists = imported.setlists.length
    const ok = await askConfirm({
      title: 'Substituir os dados atuais?',
      message: `O backup tem ${songCount(imported.songs.length)} e ${lists === 1 ? '1 setlist' : `${lists} setlists`}. As músicas e setlists de agora serão trocadas por ele.`,
      confirmLabel: 'Substituir dados', tone: 'danger', icon: 'upload',
    })
    if (!ok) return null
    await setData(imported)
    return 'Backup importado.'
  })

  return (
    <Page>
      <PageHead title="Ajustes" />

      <Panel>
        <H2>Teclado</H2>
        <Text style={s.label}>Canal de controle das cenas (Scene Control Channel)</Text>
        <View style={s.choices}>
          {Array.from({ length: 16 }, (_, i) => (
            <Choice key={i} label={String(i + 1)} name={`Canal ${i + 1}`} on={i === st.sceneChannel} onPress={() => save({ sceneChannel: i })} />
          ))}
        </View>
        <Hint>No XPS-10X: USB Driver em GENERIC e Rx Exclusive em ON.</Hint>
        <Button label="Testar teclado e pedal" icon={IconSpeaker} style={s.start} onPress={() => router.push('/diagnostic')} />
      </Panel>

      <Panel>
        <H2>Velocidade da troca</H2>
        <Text style={s.label}>Intervalo entre mensagens (ms)</Text>
        <View style={s.choices}>
          {GROUP_GAPS.map(g => (
            <Choice key={g} label={String(g)} name={`Intervalo ${g} ms`} on={g === send.gapMs} onPress={() => save({ groupSend: { ...send, gapMs: g } })} />
          ))}
        </View>
        <Text style={s.label}>Ordem das mensagens</Text>
        <View style={s.choices}>
          {GROUP_ORDERS.map(o => (
            <Choice key={o.order} label={o.label} name={`Ordem ${o.label}`} on={o.order === send.order} onPress={() => save({ groupSend: { ...send, order: o.order } })} />
          ))}
        </View>
        <Hint>Vale no show e na gravação. Menor é mais rápido, mas pode falhar: confira antes em "Testar teclado e pedal". O padrão é 15 e Atual.</Hint>
      </Panel>

      <Panel>
        <H2>Pedal</H2>
        <MsField label={'Tempo para "segurar" (ms)'} value={st.holdMs} onChange={holdMs => save({ holdMs })} />
        <MsField label="Intervalo máximo entre repetições (ms)" value={st.repeatGapMs} onChange={repeatGapMs => save({ repeatGapMs })} />
        <Hint>Pedal no modo setas ← →, com Continue Sending ligado.</Hint>
      </Panel>

      <Panel>
        <H2>Backup</H2>
        <View style={s.buttons}>
          <Button label="Exportar backup" icon={IconDownload} onPress={() => { void exportFile() }} />
          <Button label="Importar backup" icon={IconUpload} tone="quiet" onPress={() => { void importFile() }} />
        </View>
        {msg && <Notice text={msg.text} error={msg.error} />}
      </Panel>
    </Page>
  )
}

const s = StyleSheet.create({
  label: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 15 },
  short: { maxWidth: 360 },
  start: { alignSelf: 'flex-start' },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minWidth: 48, height: 48, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.fresta, backgroundColor: colors.chassiFundo, alignItems: 'center', justifyContent: 'center' },
  choiceOn: { backgroundColor: colors.ledFundoOpaco, borderColor: colors.ledBorda },
  choiceText: { color: colors.grafite, fontFamily: fonts.tituloForte, fontSize: 20 },
  choiceTextOn: { color: colors.led },
})
