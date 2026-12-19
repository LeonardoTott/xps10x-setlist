import 'fake-indexeddb/auto'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/preact'
import { SetlistEditPage } from '../../src/ui/pages/SetlistEditPage'
import { initStore, getData } from '../../src/ui/store'
import { emptyData, type AppData } from '../../src/data/model'

function seed(): AppData {
  const d = emptyData()
  d.songs = [
    { id: 'a', title: 'Evidências', artist: 'Chitãozinho', scene: 3, parts: [] },
    { id: 'b', title: 'Sozinho', scene: 4, parts: [] },
    { id: 'c', title: 'Tempo Perdido', scene: 12, parts: [] },
  ]
  d.setlists = [{ id: 'l', name: 'Show', songIds: ['b'] }]
  return d
}

test('adiciona várias músicas pelo seletor, que continua aberto até "Pronto"', async () => {
  await initStore(seed())
  render(<SetlistEditPage id="l" />)
  fireEvent.click(screen.getByRole('button', { name: /Adicionar músicas/ }))
  const dialog = screen.getByRole('dialog', { name: 'Adicionar músicas' })
  // só aparece o que ainda não está na setlist
  expect(within(dialog).queryByText('Sozinho')).toBeNull()
  fireEvent.click(within(dialog).getByRole('button', { name: /Tempo Perdido/ }))
  await waitFor(() => expect(getData().setlists[0].songIds).toEqual(['b', 'c']))
  fireEvent.click(within(dialog).getByRole('button', { name: /Evidências/ }))
  await waitFor(() => expect(getData().setlists[0].songIds).toEqual(['b', 'c', 'a']))
  expect(within(dialog).getByText('Todas as músicas da biblioteca já estão nesta setlist.')).toBeTruthy()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Pronto' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('Esc fecha o seletor sem adicionar', async () => {
  await initStore(seed())
  render(<SetlistEditPage id="l" />)
  fireEvent.click(screen.getByRole('button', { name: /Adicionar músicas/ }))
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(getData().setlists[0].songIds).toEqual(['b'])
})
