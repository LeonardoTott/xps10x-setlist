import { fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { withRecording } from '../../src/data/path'
import { initStore } from '../../src/state/store'
import { SongsScreen } from '../../src/ui/screens/SongsScreen'
import { matches } from '../../src/ui/search'
import { nav } from '../helpers/router'

jest.mock('expo-router', () => require('../helpers/router').routerMock)

test('busca ignora acento, maiúsculas e ordem das palavras', () => {
  expect(matches('evidencias', 'Evidências')).toBe(true)
  expect(matches('perdido tempo', 'Tempo Perdido')).toBe(true)
  expect(matches('', 'qualquer')).toBe(true)
  expect(matches('sozinho', 'Tempo Perdido')).toBe(false)
})

test('filtra a lista pelo nome e abre a música', async () => {
  const d = emptyData()
  d.songs = [
    { id: 'a', title: 'Evidências', scene: 3, parts: [] },
    { id: 'b', title: 'Sozinho', artist: 'Caetano Veloso', scene: 4, parts: [] },
  ]
  await initStore(d)
  await render(<SongsScreen />)
  const search = screen.getByLabelText('Buscar música')
  await fireEvent.changeText(search, 'evid')
  expect(screen.getByText('Evidências')).toBeOnTheScreen()
  expect(screen.queryByText('Sozinho')).toBeNull()
  await fireEvent.changeText(search, 'xyz')
  expect(screen.getByText('Nenhuma música encontrada para "xyz".')).toBeOnTheScreen()
  await fireEvent.press(screen.getByRole('button', { name: 'Limpar busca' }))
  await fireEvent.press(screen.getByText('Sozinho'))
  expect(nav.push).toHaveBeenCalledWith('/song/b')
})

test('mostra quais músicas estão gravadas', async () => {
  const d = emptyData()
  const parts = [{ id: 'x', name: 'Piano', group: 1 }, { id: 'y', name: 'Cordas', group: 2 }]
  d.songs = [
    withRecording({ id: 'a', title: 'A', scene: 1, parts }, [{ partId: 'x', notes: [[60]] }, { partId: 'y', notes: [] }]),
    { id: 'b', title: 'B', scene: 2, parts },
  ]
  await initStore(d)
  await render(<SongsScreen />)
  expect(screen.getByText('2 partes, gravada')).toBeOnTheScreen()
  expect(screen.getByText('2 partes')).toBeOnTheScreen()
})
