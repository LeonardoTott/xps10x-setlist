import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Button } from './components'
import { IconClose } from './icons'
import { SetlistCards } from './SetlistCards'
import { colors, fonts, radius, useIsNarrow } from './theme'

/**
 * Lista de setlists por cima do palco, que continua funcionando atrás dela.
 * Não usa `Modal`: ele abre outra janela, e o pedal só é ouvido na janela principal.
 */
export function SetlistSwitcher(props: { current: string; alert: string | null; onPick: (setlistId: string) => void; onClose: () => void }) {
  const narrow = useIsNarrow()
  const insets = useSafeAreaInsets()
  const edge = narrow ? 12 : 28
  return (
    <View style={[s.layer, { paddingTop: edge + insets.top, paddingBottom: edge + insets.bottom, paddingLeft: edge + insets.left, paddingRight: edge + insets.right }]}>
      <Pressable testID="setlist-backdrop" style={StyleSheet.absoluteFill} accessible={false} onPress={() => { props.onClose() }} />
      <View accessibilityViewIsModal style={[s.panel, narrow && s.panelNarrow]}>
        <View style={s.head}>
          <Text accessibilityRole="header" style={s.title}>Trocar setlist</Text>
          <Button label="Fechar" icon={IconClose} onPress={props.onClose} />
        </View>
        {props.alert && <Text accessibilityRole="alert" style={s.alert}>{props.alert}</Text>}
        <ScrollView style={s.scroll}>
          <SetlistCards current={props.current} onPick={props.onPick} />
        </ScrollView>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0, 0, 0, 0.75)' },
  panel: { width: '100%', maxWidth: 1000, maxHeight: '100%', gap: 18, padding: 24, borderRadius: 24, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassi },
  panelNarrow: { padding: 16, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  title: { flexShrink: 1, color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 34, lineHeight: 41 },
  alert: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.ctl, overflow: 'hidden', backgroundColor: colors.alerta, color: colors.alertaTinta, fontFamily: fonts.textoForte, fontSize: 20 },
  scroll: { flexGrow: 0 },
})
