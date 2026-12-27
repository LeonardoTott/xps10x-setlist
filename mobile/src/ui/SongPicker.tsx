import { useState } from 'react'
import { FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { Song } from '../data/model'
import { Button, Hint, partCount, RowText, SceneTag, SearchInput } from './components'
import { IconClose, IconPlus } from './icons'
import { matches } from './search'
import { colors, fonts } from './theme'

/**
 * Painel para escolher músicas da biblioteca. Cada toque adiciona uma música e o painel
 * continua aberto, para montar a setlist de uma vez; "Pronto" fecha.
 */
export function SongPicker(props: { songs: Song[]; onPick: (song: Song) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [added, setAdded] = useState(0)
  const insets = useSafeAreaInsets()

  const shown = [...props.songs]
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
    .filter(s => matches(query, `${s.title} ${s.artist ?? ''} ${s.scene}`))

  return (
    <Modal testID="song-picker" visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent
      onRequestClose={props.onClose}>
      <KeyboardAvoidingView behavior="padding" style={[s.layer, { paddingTop: 12 + insets.top, paddingBottom: 12 + insets.bottom }]}>
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={props.onClose} />
        <View accessibilityViewIsModal style={s.panel}>
          <View style={s.head}>
            <Text accessibilityRole="header" style={s.title}>Adicionar músicas</Text>
            <Button label="Fechar" iconOnly icon={IconClose} tone="quiet" onPress={props.onClose} />
          </View>

          {props.songs.length > 5 && <SearchInput placeholder="Buscar por nome, artista ou cena" value={query} onChangeText={setQuery} />}

          <FlatList data={shown} keyExtractor={x => x.id} style={s.list} keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={s.empty}>
                {props.songs.length === 0
                  ? 'Todas as músicas da biblioteca já estão nesta setlist.'
                  : `Nenhuma música encontrada para "${query.trim()}".`}
              </Text>
            }
            renderItem={({ item }) => {
              const meta = `${item.artist ? `${item.artist}, ` : ''}${partCount(item.parts.length)}`
              return (
                <Pressable accessibilityRole="button" accessibilityLabel={`${item.title}, cena ${item.scene}, ${meta}`}
                  onPress={() => { props.onPick(item); setAdded(n => n + 1); setQuery('') }}
                  style={({ pressed }) => [s.item, pressed && s.itemPressed]}>
                  <SceneTag scene={item.scene} />
                  <RowText title={item.title} meta={meta} />
                  <View style={s.add}><IconPlus size={20} color={colors.grafite} /></View>
                </Pressable>
              )
            }} />

          <View style={s.foot}>
            <View style={s.footText}>
              <Hint>
                {added === 0 ? 'Toque em uma música para colocá-la no fim da setlist.' : added === 1 ? '1 música adicionada.' : `${added} músicas adicionadas.`}
              </Hint>
            </View>
            <Button label="Pronto" tone="primary" onPress={props.onClose} style={s.done} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const s = StyleSheet.create({
  layer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, backgroundColor: 'rgba(5, 7, 12, 0.72)' },
  panel: { width: '100%', maxWidth: 560, maxHeight: 720, flexShrink: 1, gap: 14, padding: 20, borderRadius: 24, borderWidth: 1, borderColor: colors.frestaForte, backgroundColor: colors.chassi },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { color: colors.papel, fontFamily: fonts.tituloForte, fontSize: 30 },
  list: { flexGrow: 0, flexShrink: 1 },
  empty: { color: colors.grafite, fontFamily: fonts.texto, fontSize: 16, textAlign: 'center', paddingVertical: 28, paddingHorizontal: 8 },
  item: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 14, borderWidth: 1, borderColor: 'transparent' },
  itemPressed: { backgroundColor: colors.ledFundo, borderColor: colors.ledBorda },
  add: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: colors.frestaForte, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, borderTopWidth: 1, borderColor: colors.fresta },
  footText: { flex: 1 },
  done: { minWidth: 120 },
})
