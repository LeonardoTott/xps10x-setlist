import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { deleteSetlist, resolveSetlist, upsertSetlist, type Setlist } from '../../data/model'
import { updateData, useAppData } from '../../state/store'
import { Actions, Button, Empty, Hint, Input, Page, partCount, RowMain, RowText, SceneTag, Screen } from '../components'
import { askConfirm } from '../confirm'
import { IconClose, IconPlay, IconPlus, IconTrash } from '../icons'
import { reorder, SortableList } from '../sortable'
import { SongPicker } from '../SongPicker'
import { colors, fonts, useIsNarrow } from '../theme'

export function SetlistEditScreen(props: { id: string }) {
  const [data] = useAppData()
  const setlist = data.setlists.find(s => s.id === props.id)
  const [name, setName] = useState(setlist?.name ?? '')
  const [picking, setPicking] = useState(false)
  const [removed, setRemoved] = useState(false)
  const narrow = useIsNarrow()

  /** Altera a setlist a partir da versão mais recente dela. */
  const edit = (f: (sl: Setlist) => Partial<Setlist>) => {
    void updateData(d => {
      const current = d.setlists.find(s => s.id === props.id)
      return current ? upsertSetlist(d, { ...current, ...f(current) }) : d
    })
  }

  if (removed) return <Screen>{null}</Screen> // a tela já está fechando
  if (!setlist) return <Screen><Page><Empty text="Esta setlist não existe mais." /></Page></Screen>

  const songs = resolveSetlist(data, setlist.id)
  const available = data.songs.filter(s => !setlist.songIds.includes(s.id))

  function move(from: number, to: number) {
    const fromId = songs[from].id
    const toId = songs[to].id
    // a posição na tela pode diferir da posição em songIds se houver id órfão; move pelos ids
    edit(sl => {
      const a = sl.songIds.indexOf(fromId)
      const b = sl.songIds.indexOf(toId)
      return a < 0 || b < 0 ? {} : { songIds: reorder(sl.songIds, a, b) }
    })
  }

  async function remove() {
    const ok = await askConfirm({
      title: `Apagar a setlist "${setlist!.name}"?`,
      message: 'As músicas continuam na biblioteca.',
      confirmLabel: 'Apagar setlist', tone: 'danger',
    })
    if (!ok) return
    setRemoved(true)
    await updateData(d => deleteSetlist(d, props.id))
    router.back()
  }

  return (
    <Screen>
      <Page>
        <View style={s.head}>
          <Input accessibilityLabel="Nome da setlist" value={name} style={[s.title, narrow && s.titleNarrow]} returnKeyType="done"
            onChangeText={t => { setName(t); const v = t.trim(); if (v) edit(() => ({ name: v })) }}
            onBlur={() => setName(setlist.name)} />
          {songs.length > 0 && <Button label="Iniciar show" icon={IconPlay} tone="primary" onPress={() => router.push(`/show/${setlist.id}`)} />}
        </View>

        {songs.length === 0 && <Empty text="A setlist está vazia. Adicione músicas da biblioteca abaixo." />}
        {songs.length > 1 && <Hint>Arraste pelos pontinhos à esquerda para mudar a ordem.</Hint>}
        {songs.length > 0 && (
          <SortableList items={songs} idOf={x => x.id} nameOf={x => x.title} onMove={move}
            renderRow={(song, i) => {
              const meta = song.artist || partCount(song.parts.length)
              return (
                <>
                  <View style={s.index}><Text style={s.indexText}>{i + 1}</Text></View>
                  <RowMain label={`${song.title}, ${meta}, cena ${song.scene}`} style={s.main} onPress={() => router.push(`/song/${song.id}`)}>
                    <RowText title={song.title} meta={meta} />
                    {!narrow && <SceneTag scene={song.scene} />}
                  </RowMain>
                  <Button label={`Tirar ${song.title} da setlist`} iconOnly icon={IconClose} tone="quiet"
                    onPress={() => edit(sl => ({ songIds: sl.songIds.filter(x => x !== song.id) }))} />
                </>
              )
            }} />
        )}

        {data.songs.length === 0 ? (
          <Empty text="A biblioteca está vazia.">
            <Button label="Cadastrar a primeira música" icon={IconPlus} onPress={() => router.push('/song/new')} />
          </Empty>
        ) : available.length > 0 && (
          <RowMain label={`Adicionar músicas, ${available.length === 1 ? '1 disponível' : `${available.length} disponíveis`}`}
            style={s.add} onPress={() => setPicking(true)}>
            <View style={s.addIcon}><IconPlus color={colors.led} /></View>
            <Text style={s.addText}>Adicionar músicas</Text>
            {!narrow && <Hint>{available.length === 1 ? '1 disponível' : `${available.length} disponíveis`}</Hint>}
          </RowMain>
        )}

        <Actions>
          <Button label="Apagar setlist" icon={IconTrash} tone="danger" style={s.delete} onPress={() => { void remove() }} />
        </Actions>
      </Page>
      {picking && (
        <SongPicker songs={available} onClose={() => setPicking(false)}
          onPick={x => edit(sl => (sl.songIds.includes(x.id) ? {} : { songIds: [...sl.songIds, x.id] }))} />
      )}
    </Screen>
  )
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 },
  title: { flex: 1, minWidth: 200, paddingHorizontal: 0, paddingVertical: 2, borderWidth: 0, borderBottomWidth: 2, borderRadius: 0, borderColor: colors.fresta, backgroundColor: 'transparent', fontFamily: fonts.tituloForte, fontSize: 42 },
  titleNarrow: { flexBasis: '100%', fontSize: 36 },
  index: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.chassiFundo, alignItems: 'center', justifyContent: 'center' },
  indexText: { color: colors.grafite, fontFamily: fonts.titulo, fontSize: 19 },
  main: { paddingHorizontal: 12 },
  add: { flex: 0, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.frestaForte },
  addIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.ledFundo, alignItems: 'center', justifyContent: 'center' },
  addText: { flex: 1, color: colors.papel, fontFamily: fonts.textoForte, fontSize: 18 },
  delete: { marginLeft: 'auto' },
})
