import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData, upsertSong } from '../../src/data/model'
import { patchPassage, withRecording } from '../../src/data/path'
import { applyGroupMessages, sceneSelectMessages } from '../../src/midi/protocol'
import { connect, getData, initStore, resetStoreForTests, updateData } from '../../src/state/store'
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

describe('gravação da música', () => {
  /** `path`: índices das partes, na ordem gravada; cada trecho tem uma nota. `old`: gravação antiga na parte 1. */
  async function open({ parts = 3, path, old, connected = true }: { parts?: number; path?: number[]; old?: boolean; connected?: boolean } = {}) {
    const d = emptyData()
    let song = { id: 'a', title: 'A', scene: 1, parts: Array.from({ length: parts }, (_, i) => ({ id: `p${i}`, name: `Timbre ${i}`, group: i + 1 })) }
    if (path) song = withRecording(song, path.map((i, n) => ({ partId: `p${i}`, notes: [[60 + n]] })))
    if (old) song = patchPassage(song, 0, { take: [[60]], autoSwitch: true })
    d.songs = [song]
    await initStore(d)
    if (connected) {
      mockLink.current = Object.assign(new FakeLink(), { error: null, retry: async () => {} })
      await connect()
    }
    await show('a')
  }
  const song = () => getData().songs[0]
  const record = (name = 'Gravar música') => screen.getByRole('button', { name })
  const toggle = () => screen.getByRole('switch', { name: 'Troca sozinha' })
  const save = async () => { await press('Salvar'); await act(async () => {}) }

  test('Gravar música abre a gravação', async () => {
    await open()
    expect(screen.getByText('Ainda não gravada')).toBeOnTheScreen()
    await press('Gravar música')
    expect(nav.push).toHaveBeenCalledWith('/record/a')
  })

  test('o botão vem antes das partes', async () => {
    await open()
    const names = screen.getAllByRole('button').map(b => b.props.accessibilityLabel)
    expect(names.indexOf('Gravar música')).toBeGreaterThan(-1)
    expect(names.indexOf('Gravar música')).toBeLessThan(names.indexOf('Subir parte 1'))
  })

  test('quando não dá para gravar, diz o motivo', async () => {
    const first = await show()
    expect(record()).toBeDisabled()
    expect(screen.getByText('Salve a música para poder gravar.')).toBeOnTheScreen()
    await first.unmount()
    const few = await open({ parts: 1 }).then(() => screen)
    expect(few.getByText('Cadastre ao menos duas partes para gravar.')).toBeOnTheScreen()
    expect(record()).toBeDisabled()
  })

  test('com mudanças pendentes pede para salvar antes', async () => {
    await open()
    await type('Nome da música', 'B')
    expect(screen.getByText('Salve as mudanças antes de gravar.')).toBeOnTheScreen()
    expect(record()).toBeDisabled()
  })

  test('sem teclado não grava', async () => {
    await open({ connected: false })
    expect(screen.getByText('Conecte o teclado para gravar.')).toBeOnTheScreen()
    expect(record()).toBeDisabled()
  })

  test('mostra o caminho gravado e deixa gravar de novo', async () => {
    await open({ path: [0, 1, 0] })
    expect(screen.getByText('Gravada: 3 trechos')).toBeOnTheScreen()
    expect(screen.getByLabelText('Caminho: Timbre 0, Timbre 1, Timbre 0')).toBeOnTheScreen()
    await press('Gravar de novo')
    expect(nav.push).toHaveBeenCalledWith('/record/a')
  })

  test('tocar em um trecho permite regravar só ele', async () => {
    await open({ path: [0, 1, 0, 2] })
    expect(screen.queryByRole('button', { name: 'Regravar trecho 3' })).toBeNull()
    await press(/^Trecho 3, Timbre 0/)
    await press('Regravar trecho 3')
    expect(nav.push).toHaveBeenCalledWith('/record/a?passage=2')
  })

  test('desligar a troca de um trecho não muda o outro do mesmo timbre', async () => {
    await open({ path: [0, 1, 0, 2] })
    await press(/^Trecho 3, Timbre 0/)
    expect(toggle()).toBeChecked()
    await fireEvent.press(toggle())
    expect(toggle()).not.toBeChecked()
    await save()
    expect(song().path!.map(p => p.autoSwitch)).toEqual([true, true, false, undefined])
    expect(song().path![2].take).toEqual([[62]])
  })

  test('o último trecho não tem o que ajustar', async () => {
    await open({ path: [0, 1] })
    await press(/^Trecho 2, Timbre 1/)
    expect(screen.queryByRole('switch', { name: 'Troca sozinha' })).toBeNull()
    expect(screen.getByText('Último trecho: não há troca depois dele.')).toBeOnTheScreen()
  })

  test('gravação antiga continua valendo e pode ser ajustada', async () => {
    await open({ old: true })
    expect(screen.getByText('Gravada: 3 trechos')).toBeOnTheScreen()
    await press(/^Trecho 1, Timbre 0/)
    await fireEvent.press(toggle())
    await save()
    expect(song().path).toBeUndefined()
    expect(song().parts[0]).toMatchObject({ take: [[60]], autoSwitch: false })
  })

  test('trecho sem gravação, em gravação antiga, só pode ser gravado', async () => {
    await open({ old: true })
    await press(/^Trecho 2, Timbre 1/)
    expect(screen.queryByRole('switch', { name: 'Troca sozinha' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Regravar trecho 2' })).toBeEnabled()
  })

  test('gravação feita com a tela aberta sobrevive ao Salvar', async () => {
    await open({ old: true })
    await act(async () => { await updateData(d => upsertSong(d, withRecording(d.songs[0], [{ partId: 'p1', notes: [[70]] }, { partId: 'p0', notes: [] }]))) })
    expect(nav.pressBack()).toHaveBeenCalled() // gravar não conta como mudança pendente
    expect(screen.getByText('Gravada: 2 trechos')).toBeOnTheScreen()
    await type('Nome da música', 'Outro nome')
    await save()
    expect(song()).toMatchObject({ title: 'Outro nome', path: [{ partId: 'p1', take: [[70]], autoSwitch: true }, { partId: 'p0' }] })
    expect(song().parts[0].take).toBeUndefined()
  })

  test('mudar a ordem das partes mantém o caminho; remover uma parte tira os trechos dela', async () => {
    await open({ path: [0, 1, 0, 2] })
    await press('Descer parte 1')
    expect(screen.getByLabelText('Caminho: Timbre 0, Timbre 1, Timbre 0, Timbre 2')).toBeOnTheScreen()
    await press('Remover parte 1') // agora é o Timbre 1
    expect(screen.getByLabelText('Caminho: Timbre 0, Timbre 2')).toBeOnTheScreen()
    await save()
    expect(song().path).toEqual([{ partId: 'p0', take: [[60], [62]], autoSwitch: true }, { partId: 'p2' }])
  })
})
