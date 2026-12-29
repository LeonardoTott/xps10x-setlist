import { Pressable, StyleSheet, Text, View } from 'react-native'
import { resolveSetlist } from '../data/model'
import { useAppData } from '../state/store'
import { songCount } from './components'
import { colors, fonts, radius, useIsNarrow } from './theme'

/** Setlists em cartões grandes, para escolher de relance. Sem músicas, a setlist não pode ser escolhida. */
export function SetlistCards(props: { current?: string; onPick: (setlistId: string) => void }) {
  const [data] = useAppData()
  const narrow = useIsNarrow()
  return (
    <View style={s.grid}>
      {data.setlists.map(sl => {
        const count = resolveSetlist(data, sl.id).length
        const meta = count === 0 ? 'sem músicas' : songCount(count)
        const on = sl.id === props.current
        return (
          <Pressable key={sl.id} accessibilityRole="button" accessibilityLabel={`${sl.name}, ${meta}`} accessibilityState={{ selected: on }}
            disabled={count === 0} onPress={() => { props.onPick(sl.id) }}
            style={({ pressed }) => [s.card, narrow && s.cardNarrow, on && s.cardOn, count === 0 && s.empty, pressed && s.pressed]}>
            <Text numberOfLines={2} style={[s.name, narrow && s.nameNarrow]}>{sl.name}</Text>
            <View style={s.foot}>
              <Text style={s.meta}>{meta}</Text>
              {on && <View style={s.now}><View style={s.led} /><Text style={s.nowText}>tocando</Text></View>}
            </View>
          </Pressable>
        )
      })}
    </View>
  )
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  card: { width: '49%', minHeight: 168, justifyContent: 'space-between', gap: 14, padding: 24, borderRadius: radius.bloco, borderWidth: 2, borderColor: colors.frestaForte, backgroundColor: colors.chassiMedio },
  cardNarrow: { width: '100%', minHeight: 120, padding: 18 },
  cardOn: { borderColor: colors.led, backgroundColor: colors.ledFundoOpaco },
  empty: { opacity: 0.4 },
  pressed: { opacity: 0.75 },
  name: { color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 46, lineHeight: 55 },
  nameNarrow: { fontSize: 36, lineHeight: 43 },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  meta: { color: colors.grafite, fontFamily: fonts.textoForte, fontSize: 19 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  led: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.led },
  nowText: { color: colors.led, fontFamily: fonts.textoForte, fontSize: 18 },
})
