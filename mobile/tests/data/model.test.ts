import {
  emptyData, upsertSong, deleteSong, upsertSetlist, deleteSetlist,
  resolveSetlist, validateAppData, applyTakes, type AppData, type Song,
} from '../../src/data/model'
import { exportBackup, importBackup } from '../../src/data/storage'

const song = (id: string, parts: [string, number][] = [['Intro', 1]]): Song => ({
  id, title: 'Música ' + id, scene: 1, parts: parts.map(([name, group], i) => ({ id: `${id}-p${i}`, name, group })),
})

function sample(): AppData {
  let d = emptyData()
  d = upsertSong(d, song('a'))
  d = upsertSong(d, song('b'))
  d = upsertSong(d, song('c'))
  d = upsertSetlist(d, { id: 's1', name: 'Sábado', songIds: ['a', 'b', 'c'] })
  d = upsertSetlist(d, { id: 's2', name: 'Domingo', songIds: ['b'] })
  return d
}

test('emptyData tem configurações padrão', () => {
  expect(emptyData()).toEqual({ version: 1, songs: [], setlists: [], settings: { sceneChannel: 0, holdMs: 700, repeatGapMs: 120 } })
})

test('upsertSong substitui pelo id', () => {
  const d = upsertSong(sample(), { ...song('a'), title: 'Nova' })
  expect(d.songs.map(s => s.title)).toEqual(['Nova', 'Música b', 'Música c'])
})

test('deleteSong remove da biblioteca e de todas as setlists', () => {
  const d = deleteSong(sample(), 'b')
  expect(d.songs.map(s => s.id)).toEqual(['a', 'c'])
  expect(d.setlists.map(s => s.songIds)).toEqual([['a', 'c'], []])
})

test('deleteSetlist mantém as músicas', () => {
  const d = deleteSetlist(sample(), 's1')
  expect(d.setlists.map(s => s.id)).toEqual(['s2'])
  expect(d.songs).toHaveLength(3)
})

test('resolveSetlist ignora ids inexistentes e mantém a ordem', () => {
  const d = upsertSetlist(sample(), { id: 's3', name: 'x', songIds: ['c', 'zzz', 'a'] })
  expect(resolveSetlist(d, 's3').map(s => s.id)).toEqual(['c', 'a'])
})

test('resolveSetlist com setlist vazia ou inexistente → []', () => {
  const d = upsertSetlist(sample(), { id: 'vazia', name: 'v', songIds: [] })
  expect(resolveSetlist(d, 'vazia')).toEqual([])
  expect(resolveSetlist(d, 'nao-existe')).toEqual([])
})

test('validateAppData aceita dados válidos, inclusive groups repetidos', () => {
  const d = upsertSong(sample(), song('r', [['Refrão', 3], ['Verso', 1], ['Refrão', 3]]))
  expect(validateAppData(JSON.parse(JSON.stringify(d)))).toEqual(d)
})

test.each([
  ['group 9', (d: any) => { d.songs[0].parts[0].group = 9 }],
  ['cena 0', (d: any) => { d.songs[0].scene = 0 }],
  ['cena 257', (d: any) => { d.songs[0].scene = 257 }],
  ['versão 2', (d: any) => { d.version = 2 }],
  ['canal 16', (d: any) => { d.settings.sceneChannel = 16 }],
  ['sem músicas', (d: any) => { delete d.songs }],
])('validateAppData rejeita %s', (_, mutate) => {
  const d: any = JSON.parse(JSON.stringify(sample()))
  mutate(d)
  expect(() => validateAppData(d)).toThrow()
})

test('backup: ida e volta', () => {
  const d = sample()
  expect(importBackup(exportBackup(d))).toEqual(d)
})

test('backup inválido lança erro', () => {
  expect(() => importBackup('{lixo')).toThrow()
  expect(() => importBackup('{"version":1}')).toThrow()
})

test('gravação e escolha do automático passam pelo backup', () => {
  const d = sample()
  d.songs[0].parts[0] = { ...d.songs[0].parts[0], take: [[60, 64], [67]], autoSwitch: true }
  d.settings.autoSwitch = false
  expect(importBackup(exportBackup(d))).toEqual(d)
})
test.each([
  ['nota 128', (p: any) => { p.take = [[128]] }],
  ['ataque vazio', (p: any) => { p.take = [[]] }],
  ['gravação que não é lista', (p: any) => { p.take = 'x' }],
  ['autoSwitch texto', (p: any) => { p.autoSwitch = 'sim' }],
])('validateAppData rejeita parte com %s', (_, mutate) => {
  const d: any = JSON.parse(JSON.stringify(sample()))
  mutate(d.songs[0].parts[0])
  expect(() => validateAppData(d)).toThrow('Backup inválido')
})
test('settings.autoSwitch precisa ser booleano', () => {
  const d: any = sample(); d.settings.autoSwitch = 1
  expect(() => validateAppData(d)).toThrow('Backup inválido')
})
test('applyTakes grava, liga a troca e não mexe nas outras partes', () => {
  const s = song('r', [['Intro', 1], ['Verso', 2]])
  const r = applyTakes(s, new Map([['r-p0', [[60]]]]))
  expect(r.parts[0]).toEqual({ ...s.parts[0], take: [[60]], autoSwitch: true })
  expect(r.parts[1]).toEqual(s.parts[1])
})

test('velocidade da troca passa pelo backup', () => {
  const d = sample()
  d.settings.groupSend = { order: 'rapida', gapMs: 0 }
  expect(importBackup(exportBackup(d))).toEqual(d)
})

test.each([
  ['intervalo negativo', { order: 'atual', gapMs: -1 }],
  ['intervalo enorme', { order: 'atual', gapMs: 1001 }],
  ['ordem desconhecida', { order: 'outra', gapMs: 5 }],
  ['sem ordem', { gapMs: 5 }],
  ['número solto', 5],
])('velocidade da troca inválida: %s', (_, groupSend) => {
  const d: any = sample(); d.settings.groupSend = groupSend
  expect(() => validateAppData(d)).toThrow('Backup inválido: velocidade da troca inválida')
})
