import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { getData, initStore } from '../../src/state/store'
import { SetlistsScreen } from '../../src/ui/screens/SetlistsScreen'
import { nav } from '../helpers/router'

jest.mock('expo-router', () => require('../helpers/router').routerMock)
beforeEach(() => nav.reset())

test('cria uma setlist e abre para montar', async () => {
  await initStore(emptyData())
  await render(<SetlistsScreen />)
  await fireEvent.changeText(screen.getByLabelText('Nome da nova setlist'), '  Sábado ')
  await fireEvent.press(screen.getByRole('button', { name: 'Criar setlist' }))
  await act(async () => {})
  const [sl] = getData().setlists
  expect(sl).toMatchObject({ name: 'Sábado', songIds: [] })
  expect(nav.push).toHaveBeenCalledWith(`/setlist/${sl.id}`)
})

test('setlist sem músicas não inicia o show; com músicas, inicia', async () => {
  const d = emptyData()
  d.songs = [{ id: 'a', title: 'Evidências', scene: 3, parts: [] }]
  d.setlists = [{ id: 'v', name: 'Vazia', songIds: ['apagada'] }, { id: 's', name: 'Sexta', songIds: ['a'] }]
  await initStore(d)
  await render(<SetlistsScreen />)
  const [vazia, sexta] = screen.getAllByRole('button', { name: /^Iniciar show/ })
  expect(vazia).toBeDisabled()
  await fireEvent.press(sexta)
  expect(nav.push).toHaveBeenCalledWith('/show/s')
})
