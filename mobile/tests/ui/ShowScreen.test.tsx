import { act, fireEvent, render, screen } from '@testing-library/react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { emptyData, upsertSetlist, upsertSong, type AppData, type Song } from '../../src/data/model'
import { patchPassage, withRecording } from '../../src/data/path'
import { applyGroupMessages, sceneSelectMessages } from '../../src/midi/protocol'
import type { PedalAction } from '../../src/pedal/pedal'
import { loadResume } from '../../src/show/resume'
import { getData, initStore } from '../../src/state/store'
import { ConfirmHost } from '../../src/ui/confirm'
import { ShowScreen } from '../../src/ui/screens/ShowScreen'
import { FakeLink } from '../helpers/fakeLink'
import { play } from '../helpers/play'
import { nav } from '../helpers/router'

jest.mock('expo-router', () => require('../helpers/router').routerMock)
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }))
const mockScreen = { narrow: false }
jest.mock('../../src/ui/theme', () => ({ ...jest.requireActual('../../src/ui/theme'), useIsNarrow: () => mockScreen.narrow }))
const mockPedal = { enabled: false, act: (_: PedalAction) => {} }
jest.mock('../../src/pedal/usePedalKeys', () => ({
  usePedalKeys: (o: { enabled: boolean }, cb: (a: PedalAction) => void) => { mockPedal.enabled = o.enabled; mockPedal.act = cb },
}))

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

const show = (id = 's', link = new FakeLink()) => render(<><ShowScreen setlistId={id} link={link} /><ConfirmHost /></>)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => fireEvent.press(button(name))
const song = () => screen.getByTestId('show-title').props.children
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 200)) })

beforeEach(async () => {
  mockScreen.narrow = false
  nav.reset()
  await AsyncStorage.clear()
  await loadResume()
  await initStore(data())
})

test('começa na primeira música e parte', async () => {
  await show()
  expect(song()).toBe('Evidências')
  expect(button(/^Intro/)).toBeSelected()
})

test('o pedal muda de parte e de música', async () => {
  await show()
  await act(async () => mockPedal.act('nextPart'))
  expect(button(/^Verso/)).toBeSelected()
  await act(async () => mockPedal.act('nextSong'))
  expect(song()).toBe('Fogo e Paixão')
})

test('tocar na parte 3 a destaca', async () => {
  await show()
  await press(/^Refrão/)
  expect(button(/^Refrão/)).toBeSelected()
  expect(button(/^Intro/)).not.toBeSelected()
})

test('Próxima música e Música anterior', async () => {
  await show()
  expect(button('Música anterior')).toBeDisabled()
  await press(/^Próxima música/)
  expect(song()).toBe('Fogo e Paixão')
  await press('Música anterior')
  expect(song()).toBe('Evidências')
})

test('tocar na 4ª música da listagem vai direto para ela', async () => {
  await show()
  await press('4, Pais e Filhos')
  expect(song()).toBe('Pais e Filhos')
  expect(button('4, Pais e Filhos')).toBeSelected()
  expect(button('Próxima música')).toBeDisabled()
})

test('avisa quando o cabo cai e para de avisar quando volta', async () => {
  const link = new FakeLink()
  await show('s', link)
  await act(async () => link.setStatus('disconnected'))
  expect(screen.getByRole('alert')).toHaveTextContent('Teclado desconectado')
  await act(async () => link.setStatus('connected'))
  await settle()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('sem botões de edição', async () => {
  await show()
  expect(screen.queryByRole('button', { name: /Editar|Apagar/ })).toBeNull()
})

test('reabrir o show depois de fechar sem querer retoma a música', async () => {
  const first = await show()
  await press('3, Sozinho')
  await first.unmount()
  await show()
  expect(song()).toBe('Sozinho')
})

test('sair pelo botão (confirmado) fecha e o próximo show começa do início', async () => {
  const first = await show()
  await press('3, Sozinho')
  await press('Sair do show')
  await fireEvent.press(screen.getAllByRole('button', { name: 'Sair do show' }).at(-1)!)
  await act(async () => {})
  expect(nav.allow).toHaveBeenCalled()
  expect(nav.back).toHaveBeenCalledTimes(1)
  await first.unmount()
  await show()
  expect(song()).toBe('Evidências')
})

test('o voltar do Android pergunta; cancelar continua no show', async () => {
  await show()
  let left!: jest.Mock
  await act(async () => { left = nav.pressBack() })
  expect(screen.getByText('Sair do show?')).toBeOnTheScreen()
  await press('Cancelar')
  await act(async () => {})
  expect(left).not.toHaveBeenCalled()
  expect(song()).toBe('Evidências')
  await act(async () => { left = nav.pressBack() })
  await fireEvent.press(screen.getAllByRole('button', { name: 'Sair do show' }).at(-1)!)
  await act(async () => {})
  expect(left).toHaveBeenCalledTimes(1)
})

test('o pedal fica desligado com o diálogo aberto', async () => {
  await show()
  expect(mockPedal.enabled).toBe(true)
  await act(async () => { nav.pressBack() })
  expect(mockPedal.enabled).toBe(false)
  await press('Cancelar')
  expect(mockPedal.enabled).toBe(true)
})

test('setlist que não existe e setlist vazia têm mensagens próprias e saem sem perguntar', async () => {
  const first = await show('nao-existe')
  expect(screen.getByText('Esta setlist não existe mais.')).toBeOnTheScreen()
  expect(nav.pressBack()).toHaveBeenCalled()
  await first.unmount()
  await initStore(upsertSetlist(data(), { id: 'vazia', name: 'Vazia', songIds: [] }))
  await show('vazia')
  expect(screen.getByText('A setlist "Vazia" ainda não tem músicas. Adicione músicas a ela antes de iniciar o show.')).toBeOnTheScreen()
})

describe('troca automática', () => {
  let link: FakeLink
  const hit = (...notes: number[]) => act(async () => notes.forEach(n => play(link, [n])))
  const toggle = () => screen.getByRole('switch', { name: 'Automático' })
  const bar = () => screen.queryByRole('progressbar', { name: 'Acompanhando' })

  beforeEach(async () => {
    link = new FakeLink()
    const d = data()
    await initStore(upsertSong(d, patchPassage(d.songs[0], 0, { take: [[60], [62], [64]], autoSwitch: true })))
  })

  test('começa ligada, mostra o andamento e troca no fim da parte', async () => {
    await show('s', link)
    expect(toggle()).toBeChecked()
    expect(screen.getByTestId('auto-status')).toBeOnTheScreen()
    expect(bar()).toBeOnTheScreen()
    await hit(60, 62)
    expect(bar()).toHaveAccessibilityValue({ now: 65 })
    expect(button(/^Intro/)).toBeSelected()
    await hit(64)
    expect(button(/^Verso/)).toBeSelected()
  })

  test('parte sem gravação não mostra barra nem aviso', async () => {
    await show('s', link)
    await press(/^Verso/)
    expect(bar()).toBeNull()
    expect(screen.queryByText('Use o pedal')).toBeNull()
    expect(toggle()).toBeChecked()
  })

  test('perdida, manda usar o pedal', async () => {
    await show('s', link)
    await hit(20, 30, 20, 30)
    expect(screen.getByText('Use o pedal')).toBeOnTheScreen()
  })

  test('desligada, não troca, nem depois de mudar de música ou reabrir o show', async () => {
    const first = await show('s', link)
    await fireEvent.press(toggle())
    expect(toggle()).not.toBeChecked()
    expect(screen.queryByText('Automático desligado')).toBeNull()
    expect(screen.queryByTestId('auto-status')).toBeNull() // não ocupa espaço
    expect(getData().settings.autoSwitch).toBe(false)
    await hit(60, 62, 64)
    expect(button(/^Intro/)).toBeSelected()
    await press(/^Próxima música/)
    expect(toggle()).not.toBeChecked()
    await first.unmount()
    await show('s', link)
    expect(toggle()).not.toBeChecked()
  })

  test('Recomeçar no meio do primeiro trecho zera o andamento e não mexe no Automático', async () => {
    await show('s', link)
    await hit(60, 62)
    expect(bar()).toHaveAccessibilityValue({ now: 65 })
    await press('Recomeçar música')
    expect(bar()).toHaveAccessibilityValue({ now: 0 })
    expect(toggle()).toBeChecked()
    await hit(60, 62)
    expect(button(/^Intro/)).toBeSelected()
    await hit(64)
    expect(button(/^Verso/)).toBeSelected()
  })

  test('Recomeçar continua na mesma música', async () => {
    await show('s', link)
    await press(/^Próxima música/)
    await press(/^Refrão/)
    await press('Recomeçar música')
    expect(song()).toBe('Fogo e Paixão')
    expect(button(/^Intro/)).toBeSelected()
  })

  test('ligar e desligar não reenvia nada ao teclado', async () => {
    await show('s', link)
    await settle()
    link.sent = []
    await fireEvent.press(toggle())
    await fireEvent.press(toggle())
    await settle()
    expect(link.sent).toEqual([])
    await hit(60, 62, 64)
    expect(button(/^Verso/)).toBeSelected()
  })
})

describe('música com o caminho gravado', () => {
  beforeEach(async () => {
    const d = data()
    await initStore(upsertSong(d, withRecording(d.songs[0], ['a0', 'a1', 'a0'].map(partId => ({ partId, notes: [[60]] })))))
  })

  test('mostra o ponto da música e o próximo timbre', async () => {
    await show()
    expect(screen.getByText('Agora: Intro (1 de 3)')).toBeOnTheScreen()
    expect(screen.getByText('Depois: Verso')).toBeOnTheScreen()
    await act(async () => mockPedal.act('nextPart'))
    await act(async () => mockPedal.act('nextPart'))
    expect(button(/^Intro/)).toBeSelected()
    expect(screen.getByText('Agora: Intro (3 de 3)')).toBeOnTheScreen()
    expect(screen.getByText('Fim da gravação')).toBeOnTheScreen()
  })

  test('timbre fora da gravação', async () => {
    await show()
    await press(/^Refrão/)
    expect(screen.getByText('Agora: Refrão (fora da gravação)')).toBeOnTheScreen()
    expect(screen.getByText('Depois: Verso')).toBeOnTheScreen()
  })

  test('reabrir o show retoma o mesmo trecho', async () => {
    const first = await show()
    await act(async () => mockPedal.act('nextPart'))
    await act(async () => mockPedal.act('nextPart'))
    await first.unmount()
    await show()
    expect(screen.getByText('Agora: Intro (3 de 3)')).toBeOnTheScreen()
  })

  test('Recomeçar volta ao primeiro trecho, como ao trocar de música, sem mudar a gravação', async () => {
    const link = new FakeLink()
    await show('s', link)
    const before = getData().songs[0].path
    await act(async () => play(link, [60]))
    await act(async () => play(link, [60]))
    expect(screen.getByText('Agora: Intro (3 de 3)')).toBeOnTheScreen()
    await settle()
    link.sent = []
    await press('Recomeçar música')
    await settle()
    expect(screen.getByText('Agora: Intro (1 de 3)')).toBeOnTheScreen()
    expect(link.sent).toEqual([...sceneSelectMessages(0, 1), ...applyGroupMessages(1)])
    expect(getData().songs[0].path).toEqual(before)
    await act(async () => play(link, [60]))
    expect(button(/^Verso/)).toBeSelected()
  })

  test('música sem caminho não mostra essa linha', async () => {
    await show()
    await press(/^Próxima música/)
    expect(screen.queryByText(/^Agora:/)).toBeNull()
  })
})

test('no celular em pé, o estado do teclado encurta para caber junto do Automático e do Sair', async () => {
  mockScreen.narrow = true
  const link = new FakeLink()
  await show('s', link)
  expect(screen.getByText('Conectado')).toBeOnTheScreen()
  expect(screen.queryByText('Teclado conectado')).toBeNull()
  expect(button('Sair do show')).toBeOnTheScreen()
  await act(async () => link.setStatus('disconnected'))
  expect(screen.getByText('Sem teclado')).toBeOnTheScreen()
})

test('o show troca de group na velocidade escolhida nos Ajustes', async () => {
  const d = data()
  await initStore({ ...d, settings: { ...d.settings, groupSend: { order: 'rapida', gapMs: 2 } } })
  const link = new FakeLink()
  const send = jest.spyOn(link, 'send')
  await show('s', link)
  await settle()
  await press(/^Refrão/)
  await settle()
  expect(send).toHaveBeenLastCalledWith(applyGroupMessages(3, 'rapida'), 2)
})

describe('trocar de setlist no palco', () => {
  let link: FakeLink
  const hidden = { includeHiddenElements: true } // o palco fica atrás da lista
  const title = () => screen.getByTestId('show-title', hidden).props.children
  const list = () => screen.queryByRole('header', { name: 'Trocar setlist' })
  const open = async () => { await press('Trocar setlist'); expect(list()).toBeOnTheScreen() }

  beforeEach(async () => {
    link = new FakeLink()
    let d = data()
    d.songs = d.songs.map((x, i) => ({ ...x, scene: i + 1 }))
    d = upsertSetlist(d, { id: 'p', name: 'Pedidos', songIds: ['c', 'b'] })
    await initStore(upsertSetlist(d, { id: 'v', name: 'Vazia', songIds: [] }))
  })

  test('com uma setlist só, não há o que trocar', async () => {
    await initStore(data())
    await show()
    expect(screen.queryByRole('button', { name: 'Trocar setlist' })).toBeNull()
  })

  test('abrir e fechar não mexe no teclado, na música nem no pedal', async () => {
    await show('s', link)
    await press(/^Próxima música/)
    await settle()
    await settle() // a cena da abertura e a da música tocada
    link.sent = []
    const closes: Array<() => unknown> = [
      () => press('Fechar'),
      () => press(/^Sábado/),
      () => fireEvent.press(screen.getByTestId('setlist-backdrop', hidden)),
      () => act(async () => { expect(nav.pressBack()).not.toHaveBeenCalled() }),
    ]
    for (const close of closes) {
      await open()
      expect(mockPedal.enabled).toBe(true)
      expect(button(/^Sábado/)).toBeSelected()
      await close()
      expect(list()).toBeNull()
      expect(screen.queryByText('Sair do show?')).toBeNull()
      expect(song()).toBe('Fogo e Paixão')
      expect(mockPedal.enabled).toBe(true)
    }
    await settle()
    expect(link.sent).toEqual([])
  })

  test('com a lista fechada, o voltar do Android pergunta se quer sair', async () => {
    await show('s', link)
    await open()
    await act(async () => { nav.pressBack() })
    await act(async () => { nav.pressBack() })
    expect(screen.getByText('Sair do show?')).toBeOnTheScreen()
  })

  test('o pedal continua valendo com a lista aberta', async () => {
    await show('s', link)
    await open()
    await act(async () => mockPedal.act('nextSong'))
    expect(title()).toBe('Fogo e Paixão')
    expect(list()).toBeOnTheScreen()
  })

  test('escolher outra abre na primeira música dela, também na volta', async () => {
    await show('s', link)
    await press('3, Sozinho')
    await settle()
    await settle() // a cena da abertura e a da música tocada
    link.sent = []
    await open()
    expect(button(/^Vazia/)).toBeDisabled()
    await press(/^Pedidos/)
    expect(list()).toBeNull()
    expect(song()).toBe('Sozinho')
    expect(button('1, Sozinho')).toBeSelected()
    expect(button('2, Fogo e Paixão')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: /Evidências/ })).toBeNull()
    expect(screen.getByText('Pedidos')).toBeOnTheScreen()
    await settle()
    expect(link.sent).toEqual([...sceneSelectMessages(0, 3), ...applyGroupMessages(1)])
    await press(/^Próxima música/)
    await open()
    await press(/^Sábado/)
    expect(song()).toBe('Evidências')
  })

  test('se o app fechar depois da troca, só a setlist do palco é retomada', async () => {
    const first = await show('s', link)
    await press('3, Sozinho')
    await open()
    await press(/^Pedidos/)
    await press(/^Próxima música/)
    await first.unmount()
    const second = await show('p', link)
    expect(song()).toBe('Fogo e Paixão')
    await second.unmount()
    await show('s', link)
    expect(song()).toBe('Evidências')
  })

  test('cabo solto com a lista aberta: o aviso aparece nela', async () => {
    await show('s', link)
    await open()
    await act(async () => link.setStatus('disconnected'))
    expect(screen.getByRole('alert')).toHaveTextContent('Teclado desconectado')
  })

  test('o Automático desligado continua desligado na outra setlist', async () => {
    await show('s', link)
    await fireEvent.press(screen.getByRole('switch', { name: 'Automático' }))
    await open()
    await press(/^Pedidos/)
    expect(screen.getByRole('switch', { name: 'Automático' })).not.toBeChecked()
  })
})
