import type { Song } from '../../src/data/model'
import { isRecorded, patchPassage, prunePath, songPath, withoutRecording, withRecording } from '../../src/data/path'
import { exportBackup, importBackup } from '../../src/data/storage'
import { emptyData } from '../../src/data/model'

const song = (extra: Partial<Song> = {}): Song => ({
  id: 'a', title: 'A', scene: 1,
  parts: ['Piano', 'Cordas', 'Solo'].map((name, i) => ({ id: `p${i}`, name, group: i + 1 })),
  ...extra,
})
/** Gravada do jeito antigo: as notas ficam na parte. */
const old = () => {
  const s = song()
  s.parts[0] = { ...s.parts[0], take: [[60]], autoSwitch: true }
  return s
}
const recorded = () => withRecording(song(), [
  { partId: 'p0', notes: [[60]] }, { partId: 'p1', notes: [[62]] }, { partId: 'p0', notes: [[64]] }, { partId: 'p2', notes: [[65]] },
])

test('guarda o caminho com idas e voltas; o último trecho fica sem notas', () => {
  expect(recorded().path).toEqual([
    { partId: 'p0', take: [[60]], autoSwitch: true },
    { partId: 'p1', take: [[62]], autoSwitch: true },
    { partId: 'p0', take: [[64]], autoSwitch: true },
    { partId: 'p2' },
  ])
})

test('gravar de novo retira as gravações antigas das partes', () => {
  const r = withRecording(old(), [{ partId: 'p1', notes: [[62]] }, { partId: 'p0', notes: [] }])
  expect(r.parts).toEqual(song().parts)
  expect(songPath(r).map(p => p.partId)).toEqual(['p1', 'p0'])
})

test('sem caminho gravado, vale a lista de partes com as gravações antigas', () => {
  expect(songPath(song())).toEqual([{ partId: 'p0' }, { partId: 'p1' }, { partId: 'p2' }])
  expect(songPath(old())[0]).toEqual({ partId: 'p0', take: [[60]], autoSwitch: true })
})

test('isRecorded', () => {
  expect([song(), old(), recorded()].map(isRecorded)).toEqual([false, true, true])
})

test('withoutRecording tira o caminho e as notas', () => {
  expect(withoutRecording(old())).toEqual(song())
  expect(withoutRecording(recorded())).toEqual(song())
})

test('patchPassage muda só o trecho pedido', () => {
  const r = patchPassage(recorded(), 2, { autoSwitch: false })
  expect(r.path!.map(p => p.autoSwitch)).toEqual([true, true, false, undefined])
  expect(r.path![0].partId).toBe(r.path![2].partId)
})

test('patchPassage em gravação antiga muda a parte e não cria caminho', () => {
  const r = patchPassage(old(), 1, { take: [[70]], autoSwitch: true })
  expect(r.path).toBeUndefined()
  expect(r.parts.map(p => p.take)).toEqual([[[60]], [[70]], undefined])
})

describe('remover um timbre', () => {
  const remove = (s: Song, id: string) => prunePath({ ...s, parts: s.parts.filter(p => p.id !== id) })

  test('trechos vizinhos do mesmo timbre viram um só', () => {
    const s = patchPassage(recorded(), 2, { autoSwitch: false })
    expect(remove(s, 'p1').path).toEqual([{ partId: 'p0', take: [[60], [64]], autoSwitch: false }, { partId: 'p2' }])
  })

  test('se o último trecho entra na junção, ele continua sem notas', () => {
    const s = withRecording(song(), [
      { partId: 'p1', notes: [[59]] }, { partId: 'p0', notes: [[60]] }, { partId: 'p2', notes: [[62]] }, { partId: 'p0', notes: [] },
    ])
    expect(remove(s, 'p2').path).toEqual([{ partId: 'p1', take: [[59]], autoSwitch: true }, { partId: 'p0' }])
  })

  test('o novo último trecho perde as notas, porque não há troca depois', () => {
    expect(remove(recorded(), 'p2').path!.at(-1)).toEqual({ partId: 'p0' })
  })

  test('sobrando um trecho só, a música volta a seguir a lista', () => {
    const s = withRecording(song(), [{ partId: 'p0', notes: [[60]] }, { partId: 'p1', notes: [] }])
    expect(remove(s, 'p1')).toEqual({ ...song(), parts: song().parts.filter(p => p.id !== 'p1') })
  })

  test('sem caminho gravado, nada muda', () => {
    const s = old()
    expect(prunePath(s)).toBe(s)
  })
})

test('o caminho passa pelo backup', () => {
  const d = { ...emptyData(), songs: [recorded()] }
  expect(importBackup(exportBackup(d))).toEqual(d)
})

test.each([
  ['que não é lista', 'x'],
  ['com um item que não é trecho', [1]],
  ['com parte que não existe', [{ partId: 'zzz' }]],
  ['com nota 128', [{ partId: 'p0', take: [[128]] }]],
  ['com "troca sozinha" em texto', [{ partId: 'p0', autoSwitch: 'sim' }]],
])('backup com caminho %s é recusado', (_, path) => {
  const text = JSON.stringify({ ...emptyData(), songs: [{ ...song(), path }] })
  expect(() => importBackup(text)).toThrow('Backup inválido: caminho gravado inválido em "A"')
})
