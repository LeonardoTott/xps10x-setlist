import 'fake-indexeddb/auto'
import { render, screen, fireEvent } from '@testing-library/preact'
import { SongsPage } from '../../src/ui/pages/SongsPage'
import { initStore } from '../../src/ui/store'
import { emptyData } from '../../src/data/model'
import { matches } from '../../src/ui/search'

test('busca ignora acento, maiúsculas e ordem das palavras', () => {
  expect(matches('evidencias', 'Evidências')).toBe(true)
  expect(matches('perdido tempo', 'Tempo Perdido')).toBe(true)
  expect(matches('', 'qualquer')).toBe(true)
  expect(matches('sozinho', 'Tempo Perdido')).toBe(false)
})

test('filtra a lista de músicas pelo nome', async () => {
  const d = emptyData()
  d.songs = [
    { id: 'a', title: 'Evidências', scene: 3, parts: [] },
    { id: 'b', title: 'Sozinho', artist: 'Caetano Veloso', scene: 4, parts: [] },
  ]
  await initStore(d)
  render(<SongsPage />)
  fireEvent.input(screen.getByLabelText('Buscar música'), { target: { value: 'evid' } })
  expect(screen.getByText('Evidências')).toBeTruthy()
  expect(screen.queryByText('Sozinho')).toBeNull()
  fireEvent.input(screen.getByLabelText('Buscar música'), { target: { value: 'xyz' } })
  expect(screen.getByText('Nenhuma música encontrada para "xyz".')).toBeTruthy()
  fireEvent.click(screen.getByText('Limpar busca'))
  expect(screen.getByText('Sozinho')).toBeTruthy()
})
