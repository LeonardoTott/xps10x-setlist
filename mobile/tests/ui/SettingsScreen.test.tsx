import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { emptyData } from '../../src/data/model'
import { getData, initStore } from '../../src/state/store'
import { ConfirmHost } from '../../src/ui/confirm'
import { SettingsScreen } from '../../src/ui/screens/SettingsScreen'
import { nav } from '../helpers/router'

jest.mock('expo-router', () => require('../helpers/router').routerMock)
const mockFiles = { pick: jest.fn(), share: jest.fn() }
jest.mock('../../src/data/backupFile', () => ({
  ...jest.requireActual('../../src/data/backupFile'),
  pickBackup: () => mockFiles.pick(),
  shareBackup: (name: string, text: string) => mockFiles.share(name, text),
}))
jest.mock('expo-document-picker', () => ({}))
jest.mock('expo-file-system', () => ({}))
jest.mock('expo-sharing', () => ({}))

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const backup = () => JSON.stringify({ ...emptyData(), songs: [{ id: 'n', title: 'Nova', scene: 2, parts: [] }], setlists: [{ id: 'x', name: 'X', songIds: ['n'] }] })
const flush = () => act(async () => { await Promise.resolve() })

beforeEach(async () => {
  mockFiles.pick.mockReset(); mockFiles.share.mockReset(); nav.reset()
  await initStore({ ...emptyData(), songs: [{ id: 'a', title: 'Antiga', scene: 1, parts: [] }] })
  await render(<><SettingsScreen /><ConfirmHost /></>)
})

test('importar um backup válido pergunta e substitui os dados', async () => {
  mockFiles.pick.mockResolvedValue(backup())
  await press('Importar backup')
  await flush()
  expect(screen.getByText('Substituir os dados atuais?')).toBeOnTheScreen()
  expect(screen.getByText(/O backup tem 1 música e 1 setlist\./)).toBeOnTheScreen()
  expect(getData().songs[0].id).toBe('a')
  await press('Substituir dados')
  await flush()
  expect(getData().songs.map(s => s.id)).toEqual(['n'])
  expect(screen.getByText('Backup importado.')).toBeOnTheScreen()
})

test('desistir na pergunta mantém os dados', async () => {
  mockFiles.pick.mockResolvedValue(backup())
  await press('Importar backup')
  await flush()
  await press('Cancelar')
  await flush()
  expect(getData().songs[0].id).toBe('a')
})

test('arquivo inválido explica o problema e mantém os dados', async () => {
  mockFiles.pick.mockResolvedValue('não é json')
  await press('Importar backup')
  await flush()
  expect(screen.getByRole('alert')).toHaveTextContent('Backup inválido: o arquivo não é um JSON.')
  expect(getData().songs[0].id).toBe('a')
})

test('fechar o seletor de arquivos não muda nada', async () => {
  mockFiles.pick.mockResolvedValue(null)
  await press('Importar backup')
  await flush()
  expect(screen.queryByText('Substituir os dados atuais?')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(getData().songs[0].id).toBe('a')
})

test('exportar gera um arquivo com a data e os dados', async () => {
  mockFiles.share.mockResolvedValue(undefined)
  await press('Exportar backup')
  await flush()
  const [name, text] = mockFiles.share.mock.calls[0]
  expect(name).toMatch(/^xps-setlist-backup-\d{4}-\d\d-\d\d\.json$/)
  expect(JSON.parse(text)).toEqual(getData())
})

test('canal e tempos do pedal são gravados; valor inválido volta ao anterior', async () => {
  await press('Canal 16')
  expect(getData().settings.sceneChannel).toBe(15)
  const hold = screen.getByLabelText('Tempo para "segurar" (ms)')
  await fireEvent.changeText(hold, '650')
  expect(getData().settings.holdMs).toBe(650)
  await fireEvent.changeText(hold, '99999')
  await fireEvent(hold, 'blur')
  expect(getData().settings.holdMs).toBe(650)
  expect(hold).toHaveProp('value', '650')
})

test('abre a tela de teste', async () => {
  await press('Testar teclado e pedal')
  expect(nav.push).toHaveBeenCalledWith('/diagnostic')
})

test('velocidade da troca: começa em 15 ms e Atual, e grava a escolha', async () => {
  const button = (name: string) => screen.getByRole('button', { name })
  expect(button('Intervalo 15 ms')).toBeSelected()
  expect(button('Ordem Atual')).toBeSelected()
  await press('Intervalo 5 ms')
  await press('Ordem Rápida')
  expect(getData().settings.groupSend).toEqual({ order: 'rapida', gapMs: 5 })
  expect(button('Intervalo 5 ms')).toBeSelected()
  expect(button('Intervalo 15 ms')).not.toBeSelected()
  expect(button('Ordem Rápida')).toBeSelected()
})
