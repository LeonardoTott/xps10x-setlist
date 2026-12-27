import { act, renderHook } from '@testing-library/react-native'
import { emptyData, upsertSetlist } from '../../src/data/model'
import { FakeLink } from '../helpers/fakeLink'

const mockConnect = jest.fn()
jest.mock('../../src/midi/connection', () => ({ connectXps: () => mockConnect() }))

type Store = typeof import('../../src/state/store')
let store: Store

class ManagedFake extends FakeLink {
  error: string | null = null
  retry = jest.fn(async () => {})
}

beforeEach(() => {
  mockConnect.mockReset()
  store = require('../../src/state/store')
  store.resetStoreForTests()
})

test('updateData parte sempre da versão mais recente', async () => {
  await store.initStore(emptyData())
  void store.updateData(d => upsertSetlist(d, { id: 'a', name: 'A', songIds: [] }))
  await store.updateData(d => upsertSetlist(d, { id: 'b', name: 'B', songIds: [] }))
  expect(store.getData().setlists.map(s => s.id)).toEqual(['a', 'b'])
})

test('useAppData redesenha quando os dados mudam', async () => {
  await store.initStore(emptyData())
  const { result } = await renderHook(() => store.useAppData())
  await act(async () => { await store.updateData(d => upsertSetlist(d, { id: 'a', name: 'A', songIds: [] })) })
  expect(result.current[0].setlists).toHaveLength(1)
})

test('conexão automática sem teclado não mostra erro; pedida pelo usuário, mostra', async () => {
  const link = new ManagedFake()
  link.status = 'disconnected'
  mockConnect.mockResolvedValue(link)
  const { result } = await renderHook(() => store.useXps())
  await act(async () => { await store.connect({ quiet: true }) })
  expect(result.current).toMatchObject({ status: 'disconnected', error: null, link })
  await act(async () => { await store.connect() })
  expect(link.retry).toHaveBeenCalledTimes(1)
  expect(result.current.error).toBe('Teclado não encontrado. Confira o cabo USB e se o USB Driver está em GENERIC.')
})

test('cabo plugado depois: conecta sozinho e limpa o erro', async () => {
  const link = new ManagedFake()
  link.status = 'disconnected'
  mockConnect.mockResolvedValue(link)
  const { result } = await renderHook(() => store.useXps())
  await act(async () => { await store.connect() })
  await act(async () => link.setStatus('connected'))
  expect(result.current).toMatchObject({ status: 'connected', error: null })
})

test('erro ao abrir a porta aparece mesmo na conexão automática', async () => {
  const link = new ManagedFake()
  link.status = 'disconnected'
  link.error = 'porta ocupada'
  mockConnect.mockResolvedValue(link)
  const { result } = await renderHook(() => store.useXps())
  await act(async () => { await store.connect({ quiet: true }) })
  expect(result.current.error).toBe('porta ocupada')
})

test('duas chamadas ao mesmo tempo criam uma conexão só', async () => {
  mockConnect.mockResolvedValue(new ManagedFake())
  await Promise.all([store.connect({ quiet: true }), store.connect()])
  expect(mockConnect).toHaveBeenCalledTimes(1)
})

test('aparelho sem MIDI', async () => {
  mockConnect.mockRejectedValue(new Error('No MIDI access available'))
  const { result } = await renderHook(() => store.useXps())
  await act(async () => { await store.connect({ quiet: true }) })
  expect(result.current.error).toBe('Este aparelho não oferece MIDI por USB.')
})
