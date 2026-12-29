import { fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { initStore } from '../../src/state/store'
import { HomeScreen } from '../../src/ui/screens/HomeScreen'
import { nav } from '../helpers/router'

jest.mock('expo-router', () => require('../helpers/router').routerMock)
beforeEach(() => nav.reset())

test('tocar no cartão entra direto no palco', async () => {
  const d = emptyData()
  d.songs = [{ id: 'a', title: 'Evidências', scene: 3, parts: [] }]
  d.setlists = [{ id: 's', name: 'Sexta', songIds: ['a'] }]
  await initStore(d)
  await render(<HomeScreen />)
  await fireEvent.press(screen.getByRole('button', { name: 'Sexta, 1 música' }))
  expect(nav.navigate).toHaveBeenCalledWith('/show/s')
})

test('Montar e ajustar abre a montagem', async () => {
  await initStore(emptyData())
  await render(<HomeScreen />)
  await fireEvent.press(screen.getByRole('button', { name: 'Montar e ajustar' }))
  expect(nav.navigate).toHaveBeenCalledWith('/setlists')
})

test('sem nenhuma setlist, explica e leva para a montagem', async () => {
  await initStore(emptyData())
  await render(<HomeScreen />)
  expect(screen.getByText(/^Nenhuma setlist ainda/)).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Criar a primeira setlist' }))
  expect(nav.navigate).toHaveBeenCalledWith('/setlists')
})
