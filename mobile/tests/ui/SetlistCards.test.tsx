import { fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { initStore } from '../../src/state/store'
import { SetlistCards } from '../../src/ui/SetlistCards'

jest.mock('expo-router', () => require('../helpers/router').routerMock)

beforeEach(async () => {
  const d = emptyData()
  d.songs = [{ id: 'a', title: 'Evidências', scene: 3, parts: [] }, { id: 'b', title: 'Sozinho', scene: 4, parts: [] }]
  d.setlists = [
    { id: 's', name: 'Sexta', songIds: ['a', 'b'] },
    { id: 'v', name: 'Vazia', songIds: ['apagada'] },
    { id: 'p', name: 'Pedidos', songIds: ['b'] },
  ]
  await initStore(d)
})

test('um cartão por setlist, na ordem da montagem; tocar escolhe', async () => {
  const onPick = jest.fn()
  await render(<SetlistCards onPick={onPick} />)
  expect(screen.getAllByRole('button').map(b => b.props.accessibilityLabel)).toEqual(['Sexta, 2 músicas', 'Vazia, sem músicas', 'Pedidos, 1 música'])
  expect(screen.queryByText('tocando')).toBeNull()
  await fireEvent.press(screen.getByRole('button', { name: /^Pedidos/ }))
  expect(onPick).toHaveBeenCalledTimes(1)
  expect(onPick).toHaveBeenCalledWith('p')
})

test('setlist sem músicas não pode ser escolhida', async () => {
  const onPick = jest.fn()
  await render(<SetlistCards onPick={onPick} />)
  expect(screen.getByRole('button', { name: /^Vazia/ })).toBeDisabled()
  await fireEvent.press(screen.getByRole('button', { name: /^Vazia/ }))
  expect(onPick).not.toHaveBeenCalled()
})

test('marca só a que está tocando', async () => {
  await render(<SetlistCards current="p" onPick={() => {}} />)
  expect(screen.getAllByText('tocando')).toHaveLength(1)
  expect(screen.getByRole('button', { name: /^Pedidos/ })).toBeSelected()
  expect(screen.getByRole('button', { name: /^Sexta/ })).not.toBeSelected()
})
