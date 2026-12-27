import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { applyGroupMessages, sceneSelectMessages } from '../../src/midi/protocol'
import { connect, getData, initStore, resetStoreForTests } from '../../src/state/store'
import { ConfirmHost } from '../../src/ui/confirm'
import { SongEditScreen } from '../../src/ui/screens/SongEditScreen'
import { FakeLink } from '../helpers/fakeLink'
import { nav } from '../helpers/router'

jest.mock('expo-router', () => require('../helpers/router').routerMock)
const mockLink = { current: null as unknown }
jest.mock('../../src/midi/connection', () => ({ connectXps: async () => mockLink.current }))

const show = (id = 'new') => render(<><SongEditScreen id={id} /><ConfirmHost /></>)
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text)
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))

beforeEach(async () => { nav.reset(); resetStoreForTests(); await initStore(emptyData()) })

test('cria música com a parte Refrão no group 3', async () => {
  await show()
  await type('Nome da música', 'Evidências')
  await type('Cena', '12')
  await press('Adicionar parte')
  await type('Nome da parte 1', 'Refrão')
  await press('Parte 1: group 3')
  await press('Salvar')
  await act(async () => {})
  const [s] = getData().songs
  expect(s).toMatchObject({ title: 'Evidências', scene: 12 })
  expect(s.parts.map(p => [p.name, p.group])).toEqual([['Refrão', 3]])
  expect(nav.allow).toHaveBeenCalled()
  expect(nav.back).toHaveBeenCalledTimes(1)
})

test('cena 300 mostra erro e não salva', async () => {
  await show()
  await type('Nome da música', 'X')
  await type('Cena', '300')
  await press('Salvar')
  expect(screen.getByText('Cena deve ser entre 1 e 256')).toBeOnTheScreen()
  expect(getData().songs).toHaveLength(0)
})

test('sem nome mostra erro e não salva', async () => {
  await show()
  await press('Salvar')
  expect(screen.getByText('Dê um nome à música')).toBeOnTheScreen()
  expect(getData().songs).toHaveLength(0)
})

test('voltar sem alterações sai direto', async () => {
  await show()
  expect(nav.pressBack()).toHaveBeenCalled()
})

test('voltar com alterações pergunta: cancelar fica, confirmar sai', async () => {
  await show()
  await type('Nome da música', 'Evidências')
  let left!: jest.Mock
  await act(async () => { left = nav.pressBack() })
  expect(screen.getByText('Sair sem salvar?')).toBeOnTheScreen()
  await fireEvent.press(screen.getAllByRole('button', { name: 'Cancelar' }).at(-1)!)
  await act(async () => {})
  expect(left).not.toHaveBeenCalled()
  await act(async () => { left = nav.pressBack() })
  await press('Sair sem salvar')
  await act(async () => {})
  expect(left).toHaveBeenCalledTimes(1)
  expect(getData().songs).toHaveLength(0)
})

test('Testar troca a cena, lê os groups e aplica o group da parte', async () => {
  const link = Object.assign(new FakeLink(), { error: null, retry: async () => {} })
  mockLink.current = link
  await connect()
  await show()
  await type('Cena', '5')
  link.autoMasks = null // ao adicionar a parte, o teclado ainda não responde
  await press('Adicionar parte')
  await act(async () => { await new Promise(r => setTimeout(r, 200)) })
  link.autoMasks = [1, 2, 3, 8, 16, 32, 64, 128]
  await press('Parte 1: group 3')
  link.sent = []
  await press('Testar parte 1')
  await act(async () => { await new Promise(r => setTimeout(r, 200)) })
  expect(link.sent).toEqual([...sceneSelectMessages(0, 5), ...applyGroupMessages(3)])
  expect(screen.getByText('Tocando "parte": group 3 (partes 1, 2).')).toBeOnTheScreen()
})

test('Testar com o cabo caindo mostra o erro', async () => {
  const link = Object.assign(new FakeLink(), { error: null, retry: async () => {} })
  mockLink.current = link
  const d = emptyData()
  d.songs = [{ id: 'a', title: 'A', scene: 1, parts: [{ id: 'p', name: 'Intro', group: 1 }] }]
  await initStore(d)
  await connect()
  await show('a')
  link.failNextSend = new Error('Teclado desconectado')
  await press('Testar parte 1')
  await act(async () => {})
  expect(screen.getByText('Teclado desconectado')).toBeOnTheScreen()
})

test('apagar pede confirmação e tira a música das setlists', async () => {
  const d = emptyData()
  d.songs = [{ id: 'a', title: 'Evidências', scene: 1, parts: [] }]
  d.setlists = [{ id: 's', name: 'S', songIds: ['a'] }]
  await initStore(d)
  await show('a')
  await press('Apagar música')
  expect(screen.getByText('Apagar "Evidências"?')).toBeOnTheScreen()
  await fireEvent.press(screen.getAllByRole('button', { name: 'Apagar música' }).at(-1)!)
  await act(async () => {})
  expect(getData().songs).toHaveLength(0)
  expect(getData().setlists[0].songIds).toEqual([])
  expect(nav.back).toHaveBeenCalledTimes(1)
})
