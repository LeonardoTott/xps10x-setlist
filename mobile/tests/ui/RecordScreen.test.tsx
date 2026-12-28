import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { applyGroupMessages } from '../../src/midi/protocol'
import type { PedalAction } from '../../src/pedal/pedal'
import { connect, getData, initStore, resetStoreForTests, updateData } from '../../src/state/store'
import { ConfirmHost } from '../../src/ui/confirm'
import { RecordScreen } from '../../src/ui/screens/RecordScreen'
import { FakeLink } from '../helpers/fakeLink'
import { play, press as pressKeys, release } from '../helpers/play'
import { nav } from '../helpers/router'

jest.mock('expo-router', () => require('../helpers/router').routerMock)
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }))
const mockLink = { current: null as unknown }
jest.mock('../../src/midi/connection', () => ({ connectXps: async () => mockLink.current }))
const mockPedal = { act: (_: PedalAction) => {} }
jest.mock('../../src/pedal/usePedalKeys', () => ({
  usePedalKeys: (_: object, cb: (a: PedalAction) => void) => { mockPedal.act = cb },
}))

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const parts = () => getData().songs[0].parts
let link: FakeLink
const hit = (...notes: number[]) => act(async () => play(link, notes))
const next = () => act(async () => mockPedal.act('nextPart'))

async function show(part?: number) {
  const r = await render(<><RecordScreen songId="a" part={part} /><ConfirmHost /></>)
  await act(async () => {})
  return r
}

beforeEach(async () => {
  nav.reset()
  resetStoreForTests()
  const d = emptyData()
  d.songs = [{ id: 'a', title: 'Evidências', scene: 1, parts: ['Intro', 'Verso', 'Refrão'].map((name, i) => ({ id: `p${i}`, name, group: i + 1 })) }]
  await initStore(d)
  link = new FakeLink()
  mockLink.current = Object.assign(link, { error: null, retry: async () => {} })
  await connect()
})

test('grava as partes que terminaram com uma troca e salva', async () => {
  await show()
  await hit(60)
  expect(screen.getByText('1 toque gravado')).toBeOnTheScreen()
  await next()
  await hit(62); await hit(64, 67)
  expect(screen.getByText('2 toques gravados')).toBeOnTheScreen()
  await next()
  expect(screen.getByText('Esta é a última parte. Não precisa gravar.')).toBeOnTheScreen()
  await press('Salvar gravação')
  await act(async () => {})
  expect(parts()[0]).toMatchObject({ take: [[60]], autoSwitch: true })
  expect(parts()[1]).toMatchObject({ take: [[62], [64, 67]], autoSwitch: true })
  expect(parts()[2].take).toBeUndefined()
  expect(nav.allow).toHaveBeenCalled()
  expect(nav.back).toHaveBeenCalledTimes(1)
})

test('tocar na próxima parte da tela também encerra a gravação da atual', async () => {
  await show()
  await hit(60)
  await press(/^Verso/)
  await press('Salvar gravação')
  await act(async () => {})
  expect(parts()[0].take).toEqual([[60]])
})

test('voltar uma parte recomeça a gravação dela', async () => {
  await show()
  await hit(60); await next()
  await act(async () => mockPedal.act('prevPart'))
  await hit(61); await next()
  await press('Salvar gravação')
  await act(async () => {})
  expect(parts()[0].take).toEqual([[61]])
})

test('sem nenhuma parte encerrada não há o que salvar', async () => {
  await show()
  await hit(60)
  expect(screen.getByRole('button', { name: 'Salvar gravação' })).toBeDisabled()
})

test('Descartar não muda nada', async () => {
  const before = getData()
  await show()
  await hit(60); await next()
  await press('Descartar')
  expect(nav.back).toHaveBeenCalledTimes(1)
  expect(getData()).toEqual(before)
})

test('sair com notas gravadas pergunta antes', async () => {
  await show()
  expect(nav.prevent).toBe(false)
  await hit(60)
  let left!: jest.Mock
  await act(async () => { left = nav.pressBack() })
  expect(screen.getByText('Descartar a gravação?')).toBeOnTheScreen()
  await press('Cancelar')
  await act(async () => {})
  expect(left).not.toHaveBeenCalled()
  await act(async () => { left = nav.pressBack() })
  await press('Descartar gravação')
  await act(async () => {})
  expect(left).toHaveBeenCalledTimes(1)
})

test('regravar uma parte só mexe nela', async () => {
  await show(1)
  expect(screen.getByRole('button', { name: /^Verso/ })).toBeSelected()
  await hit(62); await next(); await hit(65)
  await press('Salvar gravação')
  await act(async () => {})
  expect(parts().map(p => p.take)).toEqual([undefined, [[62]], undefined])
})

test('a gravação não troca de parte sozinha', async () => {
  await initStore({ ...getData(), songs: [{ ...getData().songs[0], parts: parts().map(p => ({ ...p, take: [[60]], autoSwitch: true })) }] })
  await show()
  await hit(60)
  expect(screen.getByRole('button', { name: /^Intro/ })).toBeSelected()
})

test('cabo cai: avisa, e o que já foi gravado pode ser salvo', async () => {
  await show()
  await hit(60); await next()
  await act(async () => link.setStatus('disconnected'))
  expect(screen.getByText('Conecte o teclado para gravar.')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Salvar gravação' })).toBeEnabled()
})

test('sem teclado: avisa e não deixa salvar', async () => {
  resetStoreForTests()
  const d = emptyData()
  d.songs = [{ id: 'a', title: 'Evidências', scene: 1, parts: [{ id: 'p0', name: 'Intro', group: 1 }, { id: 'p1', name: 'Verso', group: 2 }] }]
  await initStore(d)
  await show()
  expect(screen.getByText('Conecte o teclado para gravar.')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Salvar gravação' })).toBeDisabled()
})

test('música que não existe mais', async () => {
  await render(<RecordScreen songId="zzz" />)
  expect(screen.getByText('Esta música não existe mais.')).toBeOnTheScreen()
})

test('um aviso do teclado no meio do acorde não divide o acorde', async () => {
  await show()
  await act(async () => { pressKeys(link, [60]); link.setStatus('connected'); pressKeys(link, [64]); release(link, [60, 64]) })
  await next()
  await press('Salvar gravação')
  await act(async () => {})
  expect(parts()[0].take).toEqual([[60, 64]])
})

test('a gravação troca de group na velocidade escolhida nos Ajustes', async () => {
  await updateData(d => ({ ...d, settings: { ...d.settings, groupSend: { order: 'rapida', gapMs: 2 } } }))
  const send = jest.spyOn(link, 'send')
  await show()
  await act(async () => { await new Promise(r => setTimeout(r, 200)) })
  expect(send).toHaveBeenLastCalledWith(applyGroupMessages(1, 'rapida'), 2)
})
