import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { isRecorded } from '../../data/path'
import { useAppData } from '../../state/store'
import { Button, Empty, ListBox, Page, PageHead, partCount, RowMain, RowText, SceneTag, SearchInput, songCount } from '../components'
import { IconChevron, IconPlus } from '../icons'
import { matches } from '../search'
import { colors } from '../theme'

export function SongsScreen() {
  const [data] = useAppData()
  const [query, setQuery] = useState('')
  const songs = [...data.songs].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  const shown = songs.filter(s => matches(query, `${s.title} ${s.artist ?? ''}`))
  return (
    <Page>
      <PageHead title="Músicas" sub={`${songCount(songs.length)} na biblioteca`}>
        <Button label="Nova música" icon={IconPlus} tone="primary" onPress={() => router.push('/song/new')} />
      </PageHead>
      {songs.length > 0 && <SearchInput placeholder="Buscar pelo nome da música ou artista" value={query} onChangeText={setQuery} />}
      {songs.length > 0 && shown.length === 0 && (
        <Empty text={`Nenhuma música encontrada para "${query.trim()}".`}>
          <Button label="Limpar busca" small onPress={() => setQuery('')} />
        </Empty>
      )}
      {songs.length === 0 && <Empty text="Cadastre cada música com a cena dela no teclado e as partes (Intro, Verso, Refrão…)." />}
      {shown.length > 0 && (
        <ListBox>
          {shown.map((s, i) => {
            const meta = `${s.artist ? `${s.artist}, ` : ''}${partCount(s.parts.length)}${isRecorded(s) ? ', gravada' : ''}`
            return (
              <View key={s.id} style={i > 0 && st.separator}>
                <RowMain label={`${s.title}, cena ${s.scene}, ${meta}`} onPress={() => router.push(`/song/${s.id}`)}>
                  <SceneTag scene={s.scene} />
                  <RowText title={s.title} meta={meta} />
                  <IconChevron size={20} color={colors.grafiteEscuro} />
                </RowMain>
              </View>
            )
          })}
        </ListBox>
      )}
    </Page>
  )
}

const st = StyleSheet.create({ separator: { borderTopWidth: 1, borderColor: colors.fresta } })
