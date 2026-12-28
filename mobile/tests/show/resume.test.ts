import AsyncStorage from '@react-native-async-storage/async-storage'
import { clearPosition, loadResume, savedPosition, savePosition } from '../../src/show/resume'

const HOUR = 3_600_000
const pos = { songIndex: 2, stepIndex: 3, partIndex: 1 }

beforeEach(async () => { await AsyncStorage.clear(); await loadResume(0) })

test('guarda uma posição por setlist', async () => {
  await savePosition('s', pos, 0)
  expect(savedPosition('s')).toEqual(pos)
  expect(savedPosition('outra')).toBeNull()
})

test('se o Android encerrar o app, a posição volta do disco', async () => {
  await savePosition('s', pos, 0)
  await loadResume(5 * HOUR)
  expect(savedPosition('s')).toEqual(pos)
})

test('posição de outro dia não vale mais', async () => {
  await savePosition('s', pos, 0)
  await loadResume(7 * HOUR)
  expect(savedPosition('s')).toBeNull()
})

test('sair de propósito apaga também do disco', async () => {
  await savePosition('s', pos, 0)
  await clearPosition()
  await loadResume(1)
  expect(savedPosition('s')).toBeNull()
})

test.each(['lixo', 'null', '{"setlistId":"s"}', '{"setlistId":"s","at":0,"position":{"songIndex":"a","stepIndex":0,"partIndex":0}}',
  '{"setlistId":"s","at":0,"position":{"songIndex":1,"partIndex":0}}'])(
  'registro inválido (%s) é ignorado', async text => {
    await AsyncStorage.setItem('xps-show', text)
    await loadResume(1)
    expect(savedPosition('s')).toBeNull()
  })
