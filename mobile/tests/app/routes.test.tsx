import AsyncStorage from '@react-native-async-storage/async-storage'
import { router } from 'expo-router'
import { act, fireEvent, renderRouter, screen, type RenderRouterResult } from 'expo-router/testing-library'
import { emptyData } from '../../src/data/model'
import { resetStoreForTests } from '../../src/state/store'

// módulo nativo: só existe no aparelho
jest.mock('../../modules/pedal-keys', () => ({ PedalKeys: {} }))

/** Rotas de verdade (src/app). Sem MIDI no teste, o palco mostra "Conecte o teclado", que sai sem perguntar. */
const flush = () => act(async () => { await jest.advanceTimersByTimeAsync(500) }) // renderRouter liga os relógios falsos
const go = async (f: () => void) => { await act(async () => f()); await flush() }

let app: RenderRouterResult
beforeEach(async () => {
  resetStoreForTests()
  await AsyncStorage.clear()
  const d = emptyData()
  d.songs = [{ id: 'a', title: 'Evidências', scene: 3, parts: [] }]
  d.setlists = [{ id: 's', name: 'Sexta', songIds: ['a'] }]
  await AsyncStorage.setItem('xps-data', JSON.stringify(d))
  app = await renderRouter('./src/app', { initialUrl: '/' })
  await flush()
})

test('o app abre nos cartões', () => {
  expect(app.getPathname()).toBe('/')
  expect(screen.getByText('Escolha a setlist')).toBeOnTheScreen()
})

test('dois toques rápidos no cartão abrem um palco só', async () => {
  const card = screen.getByRole('button', { name: 'Sexta, 1 música' })
  await fireEvent.press(card)
  await fireEvent.press(card)
  await flush()
  expect(app.getPathname()).toBe('/show/s')
  await go(() => router.back())
  expect(app.getPathname()).toBe('/')
})

test('de qualquer aba da montagem, voltar leva direto aos cartões', async () => {
  await fireEvent.press(screen.getByRole('button', { name: 'Montar e ajustar' }))
  await flush()
  expect(app.getPathname()).toBe('/setlists')
  await go(() => router.navigate('/songs'))
  await go(() => router.navigate('/settings'))
  expect(app.getPathname()).toBe('/settings')
  await go(() => router.back())
  expect(app.getPathname()).toBe('/')
})

test('o botão Voltar do topo da montagem leva aos cartões', async () => {
  await fireEvent.press(screen.getByRole('button', { name: 'Montar e ajustar' }))
  await flush()
  await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
  await flush()
  expect(app.getPathname()).toBe('/')
})

afterEach(() => jest.useRealTimers())
