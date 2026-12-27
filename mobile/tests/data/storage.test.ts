import AsyncStorage from '@react-native-async-storage/async-storage'
import { emptyData, type AppData } from '../../src/data/model'
import { exportBackup, importBackup, loadData, saveData } from '../../src/data/storage'

const withSong = (title: string): AppData => ({
  ...emptyData(),
  songs: [{ id: 's1', title, scene: 7, parts: [{ id: 'p1', name: 'Intro', group: 2 }] }],
  setlists: [{ id: 'l1', name: 'Sexta', songIds: ['s1'] }],
})

beforeEach(async () => { jest.restoreAllMocks(); await AsyncStorage.clear() })

test('sem nada salvo, começa vazio', async () => {
  expect(await loadData()).toEqual(emptyData())
})

test('salva e carrega', async () => {
  await saveData(withSong('Evidências'))
  expect(await loadData()).toEqual(withSong('Evidências'))
})

test('dado salvo corrompido vira erro e continua guardado', async () => {
  await AsyncStorage.setItem('xps-data', '{"version":1,"songs":')
  await expect(loadData()).rejects.toThrow()
  expect(await AsyncStorage.getItem('xps-data')).toBe('{"version":1,"songs":')
})

test('gravações rápidas terminam na última versão, mesmo com o disco lento', async () => {
  const original = AsyncStorage.setItem.bind(AsyncStorage)
  let delay = 30
  jest.spyOn(AsyncStorage, 'setItem').mockImplementation(async (k: string, v: string) => {
    const d = delay
    delay = 0 // a primeira gravação é a mais lenta
    await new Promise(r => setTimeout(r, d))
    await original(k, v)
  })
  await Promise.all([saveData(withSong('A')), saveData(withSong('B')), saveData(withSong('C'))])
  expect((await loadData()).songs[0].title).toBe('C')
})

test('depois de uma falha, a próxima gravação funciona', async () => {
  jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disco cheio'))
  await expect(saveData(withSong('A'))).rejects.toThrow('disco cheio')
  await saveData(withSong('B'))
  expect((await loadData()).songs[0].title).toBe('B')
})

test('backup exportado pelo PWA importa sem conversão', () => {
  const data = withSong('Evidências')
  data.songs[0].groupMasks = [1, 2, 3, 8, 16, 32, 64, 128]
  data.songs[0].artist = 'Chitãozinho & Xororó'
  expect(importBackup(JSON.stringify(data, null, 2))).toEqual(data)
  expect(importBackup(exportBackup(data))).toEqual(data)
})

test('arquivo que não é JSON é recusado com mensagem clara', () => {
  expect(() => importBackup('oi')).toThrow('Backup inválido: o arquivo não é um JSON.')
})
