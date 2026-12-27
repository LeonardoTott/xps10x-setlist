import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { newId, resolveSetlist, upsertSetlist } from '../../data/model'
import { updateData, useAppData } from '../../state/store'
import { Button, Empty, Input, ListBox, Page, PageHead, RowMain, RowText, songCount } from '../components'
import { IconPlay, IconPlus } from '../icons'
import { colors } from '../theme'

export function SetlistsScreen() {
  const [data] = useAppData()
  const [name, setName] = useState('')

  async function create() {
    const n = name.trim()
    if (!n) return
    const id = newId()
    setName('')
    await updateData(d => upsertSetlist(d, { id, name: n, songIds: [] }))
    router.push(`/setlist/${id}`)
  }

  return (
    <Page>
      <PageHead title="Setlists" sub="Toque em uma setlist para montar a ordem; inicie o show quando estiver no palco." />
      {data.setlists.length === 0 && <Empty text="Nenhuma setlist ainda. Crie uma para o próximo show e adicione as músicas da biblioteca." />}
      {data.setlists.length > 0 && (
        <ListBox>
          {data.setlists.map((sl, i) => {
            const count = resolveSetlist(data, sl.id).length
            return (
              <View key={sl.id} style={[s.row, i > 0 && s.separator]}>
                <RowMain label={`${sl.name}, ${songCount(count)}`} onPress={() => router.push(`/setlist/${sl.id}`)}>
                  <RowText title={sl.name} meta={songCount(count)} />
                </RowMain>
                <Button label="Iniciar show" icon={IconPlay} tone="primary" small disabled={count === 0} onPress={() => router.push(`/show/${sl.id}`)} />
              </View>
            )
          })}
        </ListBox>
      )}
      <View style={s.form}>
        <Input accessibilityLabel="Nome da nova setlist" placeholder="Nome da nova setlist" value={name} onChangeText={setName}
          returnKeyType="done" onSubmitEditing={() => { void create() }} style={s.input} />
        <Button label="Criar setlist" icon={IconPlus} disabled={!name.trim()} onPress={() => { void create() }} />
      </View>
    </Page>
  )
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 12 },
  separator: { borderTopWidth: 1, borderColor: colors.fresta },
  form: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  input: { flexGrow: 1, flexBasis: 220 },
})
