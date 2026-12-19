import 'fake-indexeddb/auto'
import { initStore, getData, updateData } from '../../src/ui/store'
import { emptyData, upsertSong } from '../../src/data/model'

test('updateData encadeia alterações seguidas sem perder nenhuma', async () => {
  await initStore(emptyData())
  void updateData(d => upsertSong(d, { id: 'a', title: 'A', scene: 1, parts: [] }))
  void updateData(d => upsertSong(d, { id: 'b', title: 'B', scene: 2, parts: [] }))
  expect(getData().songs.map(s => s.id)).toEqual(['a', 'b'])
})
