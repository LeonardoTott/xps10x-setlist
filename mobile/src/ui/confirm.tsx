import { useSyncExternalStore } from 'react'
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from './components'
import { IconExit, IconTrash, IconUpload } from './icons'
import { colors, fonts, useIsNarrow } from './theme'

export interface ConfirmOptions {
  title: string
  message?: string
  /** Texto do botão que confirma: diz o que acontece ("Apagar setlist"), nunca "OK". */
  confirmLabel: string
  tone?: 'danger' | 'primary'
  icon?: 'trash' | 'exit' | 'upload'
}

interface Pending extends ConfirmOptions { resolve: (ok: boolean) => void }

let current: Pending | null = null
const listeners = new Set<() => void>()
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
const set = (p: Pending | null) => { current = p; listeners.forEach(l => l()) }

/** Pergunta com o diálogo do app. Um por vez: abrir outro responde "não" ao anterior. */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise(resolve => {
    current?.resolve(false)
    set({ ...options, resolve })
  })
}

export function isConfirmOpen(): boolean {
  return current !== null
}

/** Enquanto o diálogo está aberto, o pedal não deve mexer no show por trás dele. */
export function useConfirmOpen(): boolean {
  return useSyncExternalStore(subscribe, isConfirmOpen)
}

const icons = { trash: IconTrash, exit: IconExit, upload: IconUpload }

/** Montado uma vez, no layout raiz, para cobrir também a tela do show. */
export function ConfirmHost() {
  const pending = useSyncExternalStore(subscribe, () => current)
  const narrow = useIsNarrow()
  const insets = useSafeAreaInsets()
  if (!pending) return null

  const close = (ok: boolean) => { set(null); pending.resolve(ok) }
  const danger = pending.tone === 'danger'
  const Icon = icons[pending.icon ?? (danger ? 'trash' : 'exit')]

  return (
    <Modal testID="confirm-modal" visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent
      onRequestClose={() => close(false)}>
      <View style={[s.layer, narrow && { justifyContent: 'flex-end', paddingBottom: 12 + insets.bottom }]}>
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={() => close(false)} />
        <View accessibilityViewIsModal style={s.dialog}>
          <View style={[s.icon, danger && { backgroundColor: colors.alertaFundo }]}>
            <Icon size={24} color={danger ? colors.alerta : colors.led} />
          </View>
          <Text accessibilityRole="header" style={s.title}>{pending.title}</Text>
          {pending.message && <Text style={s.message}>{pending.message}</Text>}
          <View style={[s.actions, narrow && s.actionsNarrow]}>
            <Button label="Cancelar" tone="quiet" onPress={() => close(false)} />
            <Button label={pending.confirmLabel} tone={danger ? 'solidDanger' : 'primary'} onPress={() => close(true)} />
          </View>
        </View>
      </View>
    </Modal>
  )
}

const s = StyleSheet.create({
  layer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: 'rgba(5, 7, 12, 0.72)' },
  dialog: { width: '100%', maxWidth: 440, gap: 10, padding: 24, borderRadius: 24, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassi },
  icon: { width: 48, height: 48, borderRadius: 14, marginBottom: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ledFundo },
  title: { color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 30, lineHeight: 34 },
  message: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 17, lineHeight: 24 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 16 },
  actionsNarrow: { flexDirection: 'column-reverse' },
})
