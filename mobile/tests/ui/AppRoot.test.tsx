import { act, render, screen } from '@testing-library/react-native'
import { AppState, Text } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { resetStoreForTests } from '../../src/state/store'
import { AppRoot } from '../../src/ui/AppRoot'
import { FakeLink } from '../helpers/fakeLink'

const mockConnect = jest.fn()
jest.mock('../../src/midi/connection', () => ({ connectXps: () => mockConnect() }))
const flush = () => act(async () => { await new Promise(r => setTimeout(r, 20)) })

let link: FakeLink & { error: string | null; retry: jest.Mock }
beforeEach(async () => {
  resetStoreForTests()
  await AsyncStorage.clear()
  link = Object.assign(new FakeLink(), { error: null, retry: jest.fn(async () => {}) })
  mockConnect.mockReset().mockResolvedValue(link)
})
afterEach(() => jest.restoreAllMocks())

test('abre os dados, procura o teclado sozinho e mostra o app', async () => {
  await render(<AppRoot><Text>app</Text></AppRoot>)
  await flush()
  expect(screen.getByText('app')).toBeOnTheScreen()
  expect(mockConnect).toHaveBeenCalledTimes(1)
})

test('dados corrompidos: explica e não apaga nada', async () => {
  await AsyncStorage.setItem('xps-data', '{quebrado')
  await render(<AppRoot><Text>app</Text></AppRoot>)
  await flush()
  expect(screen.getByRole('alert')).toHaveTextContent(/^Não foi possível abrir os dados salvos: /)
  expect(screen.queryByText('app')).toBeNull()
  expect(await AsyncStorage.getItem('xps-data')).toBe('{quebrado')
})

test('sem MIDI no aparelho, o app abre do mesmo jeito', async () => {
  mockConnect.mockRejectedValue(new Error('No MIDI'))
  await render(<AppRoot><Text>app</Text></AppRoot>)
  await flush()
  expect(screen.getByText('app')).toBeOnTheScreen()
})

test('voltar do segundo plano confere a conexão de novo', async () => {
  const on = jest.spyOn(AppState, 'addEventListener')
  await render(<AppRoot><Text>app</Text></AppRoot>)
  await flush()
  const handler = on.mock.calls.find(c => c[0] === 'change')![1] as (s: string) => void
  await act(async () => handler('background'))
  expect(link.retry).not.toHaveBeenCalled()
  await act(async () => handler('active'))
  expect(link.retry).toHaveBeenCalledTimes(1)
})
