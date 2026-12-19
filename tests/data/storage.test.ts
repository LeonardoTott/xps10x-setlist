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

test('pede ao navegador armazenamento persistente', async () => {
  const { requestPersistentStorage } = await import('../../src/data/storage')
  const persist = vi.fn().mockResolvedValue(true)
  Object.defineProperty(navigator, 'storage', { value: { persist, persisted: vi.fn().mockResolvedValue(false) }, configurable: true })
  expect(await requestPersistentStorage()).toBe(true)
  expect(persist).toHaveBeenCalledOnce()
})

test('sem suporte a armazenamento persistente não quebra', async () => {
  const { requestPersistentStorage } = await import('../../src/data/storage')
  Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true })
  expect(await requestPersistentStorage()).toBe(false)
})
