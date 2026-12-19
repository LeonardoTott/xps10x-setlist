import 'fake-indexeddb/auto'
import { render, screen, fireEvent, waitFor } from '@testing-library/preact'
import { dropIndex, reorder } from '../../src/ui/sortable'
import { SetlistEditPage } from '../../src/ui/pages/SetlistEditPage'
import { initStore, getData } from '../../src/ui/store'
import { emptyData, type AppData } from '../../src/data/model'

test('reorder move o item e desloca os do meio', () => {
  expect(reorder(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd'])
  expect(reorder(['a', 'b', 'c', 'd'], 3, 1)).toEqual(['a', 'd', 'b', 'c'])
  expect(reorder(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
})

test('dropIndex passa de uma linha quando o centro cruza o centro dela', () => {
  const mids = [50, 150, 250, 350] // linhas de 100px
  expect(dropIndex(mids, 0, 50)).toBe(0)
  expect(dropIndex(mids, 0, 149)).toBe(0)
  expect(dropIndex(mids, 0, 151)).toBe(1)
  expect(dropIndex(mids, 0, 400)).toBe(3)
  expect(dropIndex(mids, 3, 249)).toBe(2)
  expect(dropIndex(mids, 3, -20)).toBe(0)
})

function seed(): AppData {
  const d = emptyData()
  d.songs = ['A', 'B', 'C'].map(t => ({ id: t, title: `Música ${t}`, scene: 1, parts: [] }))
  d.setlists = [{ id: 'l', name: 'Show', songIds: ['A', 'B', 'C'] }]
  return d
}

test('setas na alça mudam a ordem da setlist', async () => {
  await initStore(seed())
  render(<SetlistEditPage id="l" />)
  fireEvent.keyDown(screen.getByRole('button', { name: /^Mover Música A/ }), { key: 'ArrowDown' })
  await waitFor(() => expect(getData().setlists[0].songIds).toEqual(['B', 'A', 'C']))
})

test('arrastar a primeira música para baixo da segunda', async () => {
  await initStore(seed())
  const { container } = render(<SetlistEditPage id="l" />)
  // jsdom não tem layout: cada linha tem 100px de altura
  container.querySelectorAll('ol > li').forEach((li, i) => {
    li.getBoundingClientRect = () => ({ top: i * 100, height: 100, bottom: i * 100 + 100, left: 0, right: 0, width: 0, x: 0, y: i * 100, toJSON() {} })
  })
  const handle = screen.getByRole('button', { name: /^Mover Música A/ })
  fireEvent.pointerDown(handle, { button: 0, clientY: 50, pointerId: 1 })
  fireEvent.pointerMove(handle, { clientY: 170, pointerId: 1 })
  fireEvent.pointerUp(handle, { clientY: 170, pointerId: 1 })
  await waitFor(() => expect(getData().setlists[0].songIds).toEqual(['B', 'A', 'C']))
})
