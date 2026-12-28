import { useRef, type ComponentRef } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { IconChevron } from './icons'
import { colors, fonts, radius } from './theme'

export interface PathItem { name: string; detail: string }

/** O caminho da música em uma faixa que rola: um cartão por trecho, na ordem tocada. */
export function PathStrip(props: {
  items: PathItem[]
  /** Trecho em destaque. */
  current?: number
  onPress?: (index: number) => void
  /** Mantém o fim da faixa à vista enquanto ela cresce. */
  follow?: boolean
}) {
  const { items, current, onPress, follow } = props
  const view = useRef<ComponentRef<typeof ScrollView>>(null)
  return (
    <ScrollView ref={view} horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={s.row}
      accessibilityLabel={`Caminho: ${items.map(x => x.name).join(', ')}`}
      onContentSizeChange={() => { if (follow) view.current?.scrollToEnd({ animated: true }) }}>
      {items.map((item, i) => {
        const on = i === current
        const text = (
          <>
            <Text style={[s.name, on && s.nameOn]}>{item.name}</Text>
            <Text style={s.detail}>{item.detail}</Text>
          </>
        )
        return (
          <View key={i} style={s.step}>
            {i > 0 && <IconChevron size={18} color={colors.grafiteEscuro} />}
            {onPress
              ? (
                <Pressable accessibilityRole="button" accessibilityLabel={`Trecho ${i + 1}, ${item.name}, ${item.detail}`} accessibilityState={{ selected: on }}
                  onPress={() => { onPress(i) }} style={({ pressed }) => [s.card, on && s.cardOn, pressed && s.pressed]}>{text}</Pressable>
              )
              : <View style={[s.card, on && s.cardOn]}>{text}</View>}
          </View>
        )
      })}
    </ScrollView>
  )
}

const s = StyleSheet.create({
  row: { alignItems: 'center', gap: 6 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  card: { minHeight: 58, minWidth: 76, paddingHorizontal: 14, paddingVertical: 6, alignItems: 'center', justifyContent: 'center', borderRadius: radius.ctl, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassiAlto },
  cardOn: { borderColor: colors.led, backgroundColor: colors.ledFundoOpaco },
  name: { color: colors.papel, fontFamily: fonts.titulo, fontSize: 21, lineHeight: 26 },
  nameOn: { color: colors.led },
  detail: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 14 },
  pressed: { opacity: 0.75 },
})
