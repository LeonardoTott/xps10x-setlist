import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { backupName, pickBackup, shareBackup } from '../../data/backupFile'
import type { Settings } from '../../data/model'
import { exportBackup, importBackup } from '../../data/storage'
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

export function SettingsScreen() {
  const [data] = useAppData()
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null)
  const st = data.settings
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
        <View style={s.channels}>
          {Array.from({ length: 16 }, (_, i) => {
            const on = i === st.sceneChannel
            return (
              <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Canal ${i + 1}`} accessibilityState={{ selected: on }}
                onPress={() => save({ sceneChannel: i })} style={[s.channel, on && s.channelOn]}>
                <Text style={[s.channelText, on && s.channelTextOn]}>{i + 1}</Text>
              </Pressable>
            )
          })}
        </View>
        <Hint>No XPS-10X: USB Driver em GENERIC e Rx Exclusive em ON.</Hint>
        <Button label="Testar teclado e pedal" icon={IconSpeaker} style={s.start} onPress={() => router.push('/diagnostic')} />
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
  channels: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  channel: { width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.fresta, backgroundColor: colors.chassiFundo, alignItems: 'center', justifyContent: 'center' },
  channelOn: { backgroundColor: colors.ledFundoOpaco, borderColor: colors.ledBorda },
  channelText: { color: colors.grafite, fontFamily: fonts.tituloForte, fontSize: 20 },
  channelTextOn: { color: colors.led },
})
