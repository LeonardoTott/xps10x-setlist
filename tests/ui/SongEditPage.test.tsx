import 'fake-indexeddb/auto'
import { render, screen, fireEvent, waitFor } from '@testing-library/preact'
import { SongEditPage } from '../../src/ui/pages/SongEditPage'
import { initStore, getData } from '../../src/ui/store'
import { emptyData } from '../../src/data/model'

beforeEach(async () => { await initStore(emptyData()) })

test('cria música com a parte Refrão no group 3', async () => {
  render(<SongEditPage id="new" />)
  fireEvent.input(screen.getByLabelText('Nome da música'), { target: { value: 'Evidências' } })
  fireEvent.input(screen.getByLabelText('Cena'), { target: { value: '12' } })
  fireEvent.click(screen.getByText('Adicionar parte'))
  fireEvent.input(screen.getByLabelText('Nome da parte 1'), { target: { value: 'Refrão' } })
  fireEvent.click(screen.getByRole('button', { name: 'Parte 1: group 3' }))
  fireEvent.click(screen.getByText('Salvar'))
  await waitFor(() => expect(getData().songs).toHaveLength(1))
  const s = getData().songs[0]
  expect(s.title).toBe('Evidências')
  expect(s.scene).toBe(12)
  expect(s.parts.map(p => [p.name, p.group])).toEqual([['Refrão', 3]])
})

test('cena 300 mostra erro e não salva', async () => {
  render(<SongEditPage id="new" />)
  fireEvent.input(screen.getByLabelText('Nome da música'), { target: { value: 'X' } })
  fireEvent.input(screen.getByLabelText('Cena'), { target: { value: '300' } })
  fireEvent.click(screen.getByText('Salvar'))
  expect(await screen.findByText('Cena deve ser entre 1 e 256')).toBeTruthy()
  expect(getData().songs).toHaveLength(0)
})

test('cliques rápidos em Adicionar parte não se perdem', async () => {
  render(<SongEditPage id="new" />)
  const add = screen.getByText('Adicionar parte')
  add.click(); add.click(); add.click()
  await waitFor(() => expect(screen.getAllByLabelText(/^Nome da parte/)).toHaveLength(3))
})
