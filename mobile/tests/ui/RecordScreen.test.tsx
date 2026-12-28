import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { patchPassage, songPath, withRecording } from '../../src/data/path'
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
const saved = () => getData().songs[0]
/** O caminho salvo: nome do timbre e notas de cada trecho. */
const path = () => songPath(saved()).map(p => [saved().parts.find(x => x.id === p.partId)!.name, p.take])
const strip = () => screen.getByLabelText(/^Caminho:/).props.accessibilityLabel
const save = async () => { await press('Salvar gravação'); await act(async () => {}) }
const settle = () => act(async () => { await new Promise(r => setTimeout(r, 200)) })
/** Responde ao diálogo aberto; o botão dele é o último com esse nome. */
const answer = async (name: string) => { await fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!); await act(async () => {}) }
let link: FakeLink
const hit = (...notes: number[]) => act(async () => play(link, notes))
const next = () => act(async () => mockPedal.act('nextPart'))

async function show(passage?: number) {
  const r = await render(<><RecordScreen songId="a" passage={passage} /><ConfirmHost /></>)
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

test('grava a música com idas e voltas e salva o caminho', async () => {
  await show()
  expect(screen.getByText('Pronto. Toque para começar a gravar.')).toBeOnTheScreen()
  await hit(60)
  expect(screen.getByText('Gravando')).toBeOnTheScreen()
  expect(screen.getByText('1 toque')).toBeOnTheScreen()
  await next()
  await hit(62); await hit(64, 67)
  expect(screen.getByText('2 toques')).toBeOnTheScreen()
  expect(screen.getByText('2º trecho')).toBeOnTheScreen()
  await press(/^Intro/)
  await hit(65)
  await press(/^Refrão/)
  await hit(69)
  await press(/^Intro/)
  expect(strip()).toBe('Caminho: Intro, Verso, Intro, Refrão, Intro')
  await save()
  expect(path()).toEqual([['Intro', [[60]]], ['Verso', [[62], [64, 67]]], ['Intro', [[65]]], ['Refrão', [[69]]], ['Intro', undefined]])
  expect(saved().path!.map(p => p.autoSwitch)).toEqual([true, true, true, true, undefined])
  expect(nav.allow).toHaveBeenCalled()
  expect(nav.back).toHaveBeenCalledTimes(1)
})

test('o pedal passa por um timbre sem gravá-lo', async () => {
  await show()
  await press(/^Refrão/)
  await hit(60)
  await act(async () => mockPedal.act('prevPart'))
  await act(async () => mockPedal.act('prevPart'))
  expect(strip()).toBe('Caminho: Refrão, Intro')
})

test('na música já gravada, o pedal da gravação anda pela lista', async () => {
  await initStore({ ...getData(), songs: [withRecording(saved(), [{ partId: 'p2', notes: [[60]] }, { partId: 'p0', notes: [] }])] })
  await show()
  expect(screen.getByRole('button', { name: /^Intro/ })).toBeSelected()
  await next()
  expect(screen.getByRole('button', { name: /^Verso/ })).toBeSelected()
})

test('Refazer trecho apaga as notas do trecho atual; sem notas, volta ao anterior', async () => {
  await show()
  expect(screen.getByRole('button', { name: 'Refazer trecho' })).toBeDisabled()
  await hit(60); await next(); await hit(62)
  await press('Refazer trecho')
  expect(screen.getByText('0 toques')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: /^Verso/ })).toBeSelected()
  await settle()
  link.sent = []
  await press('Refazer trecho')
  await settle()
  expect(screen.getByRole('button', { name: /^Intro/ })).toBeSelected()
  expect(link.sent).toEqual(applyGroupMessages(1))
  await hit(61); await next()
  await save()
  expect(path()).toEqual([['Intro', [[61]]], ['Verso', undefined]])
})

describe('Resetar gravação', () => {
  test('pergunta, apaga tudo e volta ao começo; a gravação salva fica', async () => {
    await initStore({ ...getData(), songs: [withRecording(saved(), [{ partId: 'p1', notes: [[50]] }, { partId: 'p0', notes: [] }])] })
    const before = getData()
    await show()
    expect(screen.getByRole('button', { name: 'Resetar gravação' })).toBeDisabled()
    await hit(60); await next(); await hit(62)
    await press('Resetar gravação')
    expect(screen.getByText('Resetar a gravação?')).toBeOnTheScreen()
    await answer('Resetar')
    expect(screen.getByRole('button', { name: /^Intro/ })).toBeSelected()
    expect(screen.getByText('Pronto. Toque para começar a gravar.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Salvar gravação' })).toBeDisabled()
    expect(getData()).toEqual(before)
    await hit(70); await next()
    await save()
    expect(path()).toEqual([['Intro', [[70]]], ['Verso', undefined]])
  })

  test('cancelar mantém tudo', async () => {
    await show()
    await hit(60); await next()
    await press('Resetar gravação')
    await answer('Cancelar')
    expect(strip()).toBe('Caminho: Intro, Verso')
  })

  test('uma tecla ainda apertada não entra na gravação nova', async () => {
    await show()
    await hit(60); await next()
    await act(async () => pressKeys(link, [62]))
    await press('Resetar gravação')
    await answer('Resetar')
    await act(async () => release(link, [62]))
    await hit(70); await next()
    await save()
    expect(path()).toEqual([['Intro', [[70]]], ['Verso', undefined]])
  })
})

test('avisa os timbres que ficaram fora da gravação', async () => {
  await show()
  await hit(60); await next()
  expect(screen.getByText('Fora da gravação até agora: Refrão. No show, troque para ele pela tela.')).toBeOnTheScreen()
  await hit(62); await next()
  expect(screen.queryByText(/^Fora da gravação/)).toBeNull()
})

describe('regravar um trecho', () => {
  test('só mexe nele e termina na troca', async () => {
    await initStore({ ...getData(), songs: [withRecording(saved(), [
      { partId: 'p0', notes: [[60]] }, { partId: 'p1', notes: [[62]] }, { partId: 'p0', notes: [[64]] }, { partId: 'p2', notes: [] },
    ])] })
    await show(2)
    expect(screen.getByText('Regravar trecho 3')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: /^Intro/ })).toBeSelected()
    await hit(70); await next(); await hit(71)
    expect(screen.getByText('Trecho regravado. Agora é só salvar.')).toBeOnTheScreen()
    await save()
    expect(path()).toEqual([['Intro', [[60]]], ['Verso', [[62]]], ['Intro', [[70]]], ['Refrão', undefined]])
  })

  test('em gravação antiga, muda só a parte', async () => {
    await initStore({ ...getData(), songs: [patchPassage(saved(), 0, { take: [[60]], autoSwitch: true })] })
    await show(1)
    await hit(62); await next()
    await save()
    expect(saved().path).toBeUndefined()
    expect(path()).toEqual([['Intro', [[60]]], ['Verso', [[62]]], ['Refrão', undefined]])
  })
})

test('sem nenhuma troca não há o que salvar', async () => {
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

test('a gravação não troca de parte sozinha', async () => {
  await initStore({ ...getData(), songs: [{ ...getData().songs[0], parts: saved().parts.map(p => ({ ...p, take: [[60]], autoSwitch: true })) }] })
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

test('se a conexão for refeita no meio, o teclado continua no timbre da gravação', async () => {
  await show()
  await hit(60); await next()
  const again = new FakeLink()
  mockLink.current = Object.assign(again, { error: null, retry: async () => {} })
  const data = getData()
  await act(async () => { resetStoreForTests(); await initStore(data); await connect() })
  await settle()
  expect(screen.getByRole('button', { name: /^Verso/ })).toBeSelected()
  expect(again.sent.slice(-applyGroupMessages(2).length)).toEqual(applyGroupMessages(2))
  await act(async () => play(again, [62]))
  await press(/^Intro/)
  await save()
  expect(path()).toEqual([['Intro', [[60]]], ['Verso', [[62]]], ['Intro', undefined]])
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
  await save()
  expect(path()[0]).toEqual(['Intro', [[60, 64]]])
})

test('a gravação troca de group na velocidade escolhida nos Ajustes', async () => {
  await updateData(d => ({ ...d, settings: { ...d.settings, groupSend: { order: 'rapida', gapMs: 2 } } }))
  const send = jest.spyOn(link, 'send')
  await show()
  await act(async () => { await new Promise(r => setTimeout(r, 200)) })
  expect(send).toHaveBeenLastCalledWith(applyGroupMessages(1, 'rapida'), 2)
})
