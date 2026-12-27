import { fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { connect, initStore, resetStoreForTests } from '../../src/state/store'
import { ConnectionError, ConnectionPill, GroupPads } from '../../src/ui/components'
import { act } from '@testing-library/react-native'
import { FakeLink } from '../helpers/fakeLink'

const mockLink = { current: null as unknown }
jest.mock('../../src/midi/connection', () => ({ connectXps: async () => mockLink.current }))

class ManagedFake extends FakeLink {
  error: string | null = null
  retry = jest.fn(async () => {})
}

beforeEach(async () => { resetStoreForTests(); await initStore(emptyData()) })

test('GroupPads marca o group atual, mostra as partes e avisa a escolha', async () => {
  const onChange = jest.fn()
  await render(<GroupPads label="Parte 1" value={3} masks={[1, 0, 3, 8, 16, 32, 64, 128]} onChange={onChange} />)
  expect(screen.getByRole('button', { name: 'Parte 1: group 3' })).toBeSelected()
  expect(screen.getByRole('button', { name: 'Parte 1: group 2' })).not.toBeSelected()
  expect(screen.getByText('1,2')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Parte 1: group 5' }))
  expect(onChange).toHaveBeenCalledWith(5)
})

test('o indicador acompanha o cabo, e o erro some ao conectar', async () => {
  const link = new ManagedFake()
  link.status = 'disconnected'
  mockLink.current = link
  await render(<><ConnectionPill /><ConnectionError /></>)
  await act(async () => { await connect() })
  expect(screen.getByRole('button', { name: 'Conectar teclado' })).toBeOnTheScreen()
  expect(screen.getByText(/^Teclado não encontrado/)).toBeOnTheScreen()
  await act(async () => link.setStatus('connected'))
  expect(screen.getByText('Teclado conectado')).toBeOnTheScreen()
  expect(screen.queryByText(/^Teclado não encontrado/)).toBeNull()
})
