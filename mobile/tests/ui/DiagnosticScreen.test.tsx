import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { applyGroupMessages, GROUP_SEND, sceneSelectMessages } from '../../src/midi/protocol'
import type { PedalAction } from '../../src/pedal/pedal'
import { DiagnosticScreen } from '../../src/ui/DiagnosticScreen'
import { FakeLink } from '../helpers/fakeLink'

let mockPedal: ((a: PedalAction) => void) | null = null
jest.mock('../../src/pedal/usePedalKeys', () => ({
  usePedalKeys: (_: object, cb: (a: PedalAction) => void) => { mockPedal = cb },
}))

const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }))
  await act(async () => { await jest.advanceTimersByTimeAsync(300) })
}

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

test('trocar cena envia a cena no canal escolhido e lê os groups', async () => {
  const link = new FakeLink()
  await render(<DiagnosticScreen link={link} error={null} onRetry={() => {}} />)
  await press('Canal: mais 1')
  await press('Cena: mais 10')
  await press('Trocar cena')
  expect(link.sent).toEqual(sceneSelectMessages(1, 11))
  expect(screen.getByRole('button', { name: 'Group 3, partes 1, 2' })).toBeOnTheScreen()
})

test('canal e cena param nos limites', async () => {
  const link = new FakeLink()
  await render(<DiagnosticScreen link={link} error={null} onRetry={() => {}} />)
  await press('Canal: menos 1')
  await press('Cena: menos 10')
  await press('Trocar cena')
  expect(link.sent).toEqual(sceneSelectMessages(0, 1))
})

test('tocar num group lido aplica o group', async () => {
  const link = new FakeLink()
  await render(<DiagnosticScreen link={link} error={null} onRetry={() => {}} />)
  await press('Ler groups')
  await press('Group 3, partes 1, 2')
  expect(link.sent).toEqual(applyGroupMessages(3))
})

test('group vazio não envia nada', async () => {
  const link = new FakeLink()
  link.autoMasks = [1, 0, 3, 8, 16, 32, 64, 128]
  await render(<DiagnosticScreen link={link} error={null} onRetry={() => {}} />)
  await press('Ler groups')
  await press('Group 2, vazio')
  expect(link.sent).toEqual([])
  expect(screen.getByText('O group 2 desta cena está vazio.')).toBeOnTheScreen()
})

test('teclado sem resposta mostra o que conferir', async () => {
  const link = new FakeLink()
  link.autoMasks = null
  await render(<DiagnosticScreen link={link} error={null} onRetry={() => {}} />)
  await press('Ler groups')
  expect(screen.getByText('O teclado não respondeu. Confira o cabo e se Rx Exclusive está ON.')).toBeOnTheScreen()
})

test('falha no envio aparece na tela', async () => {
  const link = new FakeLink()
  link.failNextSend = new Error('Teclado desconectado')
  await render(<DiagnosticScreen link={link} error={null} onRetry={() => {}} />)
  await press('Trocar cena')
  expect(screen.getByText('Teclado desconectado')).toBeOnTheScreen()
})

test('mostra a queda do cabo, o erro da porta e deixa tentar de novo', async () => {
  const link = new FakeLink()
  const retry = jest.fn()
  await render(<DiagnosticScreen link={link} error="porta ocupada" onRetry={retry} />)
  expect(screen.getByText('Teclado conectado')).toBeOnTheScreen()
  await act(async () => link.setStatus('disconnected'))
  expect(screen.getByText('Sem teclado')).toBeOnTheScreen()
  expect(screen.getByText('porta ocupada')).toBeOnTheScreen()
  await press('Tentar de novo')
  expect(retry).toHaveBeenCalledTimes(1)
})

test('mostra as ações do pedal', async () => {
  await render(<DiagnosticScreen link={new FakeLink()} error={null} onRetry={() => {}} />)
  await act(async () => { mockPedal!('nextPart'); mockPedal!('nextSong') })
  expect(screen.getByText('1. Próxima parte (toque)')).toBeOnTheScreen()
  expect(screen.getByText('2. Próxima música (segurar)')).toBeOnTheScreen()
})

test('registra em hexadecimal o que o teclado manda, sem o sinal de presença', async () => {
  const link = new FakeLink()
  await render(<DiagnosticScreen link={link} error={null} onRetry={() => {}} />)
  await act(async () => { link.receive([0xFE]); link.receive([0xF8]); link.receive([0x90, 60, 100]) })
  expect(screen.getByText('90 3C 64')).toBeOnTheScreen()
  expect(screen.queryByText('FE')).toBeNull()
  expect(screen.queryByText('F8')).toBeNull()
})

test('Voltar fecha a tela', async () => {
  const onBack = jest.fn()
  await render(<DiagnosticScreen link={null} error={null} onRetry={() => {}} onBack={onBack} />)
  await press('Voltar')
  expect(onBack).toHaveBeenCalledTimes(1)
})

test('velocidade da troca: usa o intervalo e a ordem escolhidos só nesta tela', async () => {
  const link = new FakeLink()
  const send = jest.spyOn(link, 'send')
  await render(<DiagnosticScreen link={link} error={null} onRetry={() => {}} />)
  await press('Ler groups')
  expect(screen.getByRole('button', { name: 'Intervalo 15 ms' })).toBeSelected()
  expect(screen.getByRole('button', { name: 'Ordem Atual' })).toBeSelected()
  await press('Intervalo 5 ms')
  await press('Ordem Rápida')
  await press('Group 3, partes 1, 2')
  expect(send).toHaveBeenLastCalledWith(applyGroupMessages(3, 'rapida'), 5)
  expect(GROUP_SEND).toEqual({ order: 'atual', gapMs: 15 })
})
