import 'fake-indexeddb/auto'
import { loadData, saveData } from '../../src/data/storage'
import { emptyData, upsertSong } from '../../src/data/model'

test('banco vazio devolve emptyData', async () => {
  expect(await loadData()).toEqual(emptyData())
})

test('salvar e carregar', async () => {
  const d = upsertSong(emptyData(), { id: 'x', title: 'X', scene: 5, parts: [] })
  await saveData(d)
  expect(await loadData()).toEqual(d)
})
