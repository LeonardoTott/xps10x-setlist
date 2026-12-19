import 'fake-indexeddb/auto'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/preact'
import { ConfirmHost } from '../../src/ui/confirm'
import { ShowPage } from '../../src/ui/pages/ShowPage'
import { initStore } from '../../src/ui/store'
import { emptyData, upsertSetlist, upsertSong, type AppData, type Song } from '../../src/data/model'
import { FakeLink } from '../helpers/fakeLink'

const mk = (id: string, title: string, parts: string[]): Song => ({
  id, title, scene: 1, parts: parts.map((name, i) => ({ id: `${id}${i}`, name, group: (i % 8) + 1 })),
})

function data(): AppData {
  let d = emptyData()
  d = upsertSong(d, mk('a', 'Evidências', ['Intro', 'Verso', 'Refrão']))
  d = upsertSong(d, mk('b', 'Fogo e Paixão', ['Intro', 'Refrão']))
  d = upsertSong(d, mk('c', 'Sozinho', ['Intro']))
  d = upsertSong(d, mk('d', 'Pais e Filhos', ['Intro']))
  return upsertSetlist(d, { id: 's', name: 'Sábado', songIds: ['a', 'b', 'c', 'd'] })
}

const current = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`), pressed: true })
const song = () => screen.getByRole('heading', { level: 1 }).textContent

beforeEach(async () => { sessionStorage.clear(); await initStore(data()) })

test('começa na primeira música e parte', async () => {
  render(<ShowPage setlistId="s" link={new FakeLink()} />)
  expect(song()).toBe('Evidências')
  await waitFor(() => current('Intro'))
})

test('pedal direito (toque) destaca a parte 2', async () => {
  render(<ShowPage setlistId="s" link={new FakeLink()} />)
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  fireEvent.keyUp(window, { key: 'ArrowRight' })
  await waitFor(() => current('Verso'), { timeout: 1000 })
})

test('tocar na parte 3 a destaca', async () => {
  render(<ShowPage setlistId="s" link={new FakeLink()} />)
  fireEvent.click(screen.getByRole('button', { name: /^Refrão/ }))
  await waitFor(() => current('Refrão'))
})

test('Próxima música mostra a música seguinte', async () => {
  render(<ShowPage setlistId="s" link={new FakeLink()} />)
  fireEvent.click(screen.getByRole('button', { name: /Próxima música/ }))
  expect(song()).toBe('Fogo e Paixão')
})

test('tocar na 4ª música da listagem vai direto para ela', async () => {
  render(<ShowPage setlistId="s" link={new FakeLink()} />)
  fireEvent.click(screen.getByRole('button', { name: /4\s*Pais e Filhos/ }))
  expect(song()).toBe('Pais e Filhos')
  expect(screen.getByRole('button', { name: /4\s*Pais e Filhos/ }).getAttribute('aria-current')).toBe('true')
})

test('aviso aparece em destaque', async () => {
  const link = new FakeLink()
  render(<ShowPage setlistId="s" link={link} />)
  link.setStatus('disconnected')
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Teclado desconectado')
})

test('sem botões de edição', () => {
  render(<ShowPage setlistId="s" link={new FakeLink()} />)
  expect(screen.queryByRole('button', { name: /Editar|Apagar/ })).toBeNull()
  expect(screen.queryByRole('link', { name: /Editar|Apagar/ })).toBeNull()
})

test('reabrir o show depois de sair sem querer retoma a música', async () => {
  const first = render(<ShowPage setlistId="s" link={new FakeLink()} />)
  fireEvent.click(screen.getByRole('button', { name: /3\s*Sozinho/ }))
  expect(song()).toBe('Sozinho')
  first.unmount()
  const link = new FakeLink()
  render(<ShowPage setlistId="s" link={link} />)
  expect(song()).toBe('Sozinho')
})

test('sair pelo botão (confirmado no diálogo) faz o próximo show começar do início', async () => {
  const first = render(<><ShowPage setlistId="s" link={new FakeLink()} /><ConfirmHost /></>)
  fireEvent.click(screen.getByRole('button', { name: /3\s*Sozinho/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Sair do show' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Sair do show?' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sair do show' }))
  await waitFor(() => expect(sessionStorage.getItem('xps-show:s')).toBeNull())
  first.unmount()
  render(<ShowPage setlistId="s" link={new FakeLink()} />)
  expect(song()).toBe('Evidências')
})

test('cancelar no diálogo continua no show, e o pedal não age com o diálogo aberto', async () => {
  render(<><ShowPage setlistId="s" link={new FakeLink()} /><ConfirmHost /></>)
  fireEvent.click(screen.getByRole('button', { name: 'Sair do show' }))
  const dialog = await screen.findByRole('alertdialog')
  fireEvent.keyDown(window, { key: 'ArrowRight' })
  fireEvent.keyUp(window, { key: 'ArrowRight' })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  await waitFor(() => current('Intro'))
  expect(song()).toBe('Evidências')
})

test('setlist que não existe neste navegador tem mensagem própria', () => {
  render(<ShowPage setlistId="nao-existe" link={new FakeLink()} />)
  expect(screen.getByText(/Esta setlist não existe neste navegador/)).toBeTruthy()
})

test('setlist vazia tem mensagem própria', async () => {
  await initStore(upsertSetlist(data(), { id: 'vazia', name: 'Vazia', songIds: [] }))
  render(<ShowPage setlistId="vazia" link={new FakeLink()} />)
  expect(screen.getByText('A setlist "Vazia" ainda não tem músicas. Adicione músicas a ela antes de iniciar o show.')).toBeTruthy()
})

test('sem músicas, sair não pede confirmação', async () => {
  const { useRoute } = await import('../../src/ui/router')
  let route: unknown = null
  const Probe = () => { route = useRoute(); return null }
  location.hash = '#/show/nao-existe'
  await new Promise(r => setTimeout(r, 30))
  const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false)
  render(<><Probe /><ShowPage setlistId="nao-existe" link={new FakeLink()} /></>)
  location.hash = '#/'
  await waitFor(() => expect(route).toEqual({ name: 'setlists' }))
  expect(confirmSpy).not.toHaveBeenCalled()
  confirmSpy.mockRestore()
})
