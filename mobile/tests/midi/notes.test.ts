import { createKeyTracker, parseNotes } from '../../src/midi/notes'

const on = (note: number, channel = 0) => ({ on: true, note, channel })
const off = (note: number, channel = 0) => ({ on: false, note, channel })
function setup() {
  const log: Array<number[] | 'soltou'> = []
  return { log, k: createKeyTracker({ onAttack: a => log.push(a), onAllUp: () => log.push('soltou') }) }
}

test('note on, note off e note on com velocidade 0', () => {
  expect(parseNotes([0x90, 60, 100])).toEqual([on(60)])
  expect(parseNotes([0x83, 60, 0])).toEqual([off(60, 3)])
  expect(parseNotes([0x93, 60, 0])).toEqual([off(60, 3)])
})
test('várias mensagens no pacote, com relógio no meio e status omitido', () => {
  expect(parseNotes([0x90, 60, 0xF8, 100, 64, 90, 0xB0, 64, 127, 0x80, 60, 0])).toEqual([on(60), on(64), off(60)])
})
test('SysEx, controles e pacote cortado não viram nota', () => {
  expect(parseNotes([0xF0, 0x41, 0x10, 0x60, 0xF7])).toEqual([])
  expect(parseNotes([0xB0, 64, 127])).toEqual([])
  expect(parseNotes([0x90, 60])).toEqual([])
})
test('acorde vira um ataque, em qualquer ordem', () => {
  const { log, k } = setup()
  k.receive([on(67)], 0); k.receive([on(60)], 20); k.receive([on(64)], 45)
  k.receive([off(60), off(64), off(67)], 300)
  expect(log).toEqual([[60, 64, 67], 'soltou'])
})
test('notas separadas são ataques separados', () => {
  const { log, k } = setup()
  k.receive([on(60)], 0); k.receive([on(62)], 90); k.receive([off(60), off(62)], 200)
  expect(log).toEqual([[60], [62], 'soltou'])
})
test('mesma tecla em dois canais conta uma vez', () => {
  const { log, k } = setup()
  k.receive([on(60, 0)], 0); k.receive([on(60, 1)], 2)
  k.receive([off(60, 0)], 100); k.receive([off(60, 1)], 101)
  expect(log).toEqual([[60], 'soltou'])
})
test('soltar em outro canal, depois de o timbre mudar, também solta a tecla', () => {
  const { log, k } = setup()
  k.receive([on(60, 0)], 0); k.receive([off(60, 3)], 200)
  expect(log).toEqual([[60], 'soltou'])
})
test('tecla que nunca avisou que soltou volta a contar quando é tocada de novo', () => {
  const { log, k } = setup()
  k.receive([on(60, 0)], 0)
  k.receive([on(60, 1)], 500); k.receive([off(60, 1)], 600)
  expect(log).toEqual([[60], [60], 'soltou'])
})
test('mesma tecla repetida depressa no mesmo canal são dois toques', () => {
  const { log, k } = setup()
  k.receive([on(60)], 0); k.receive([off(60)], 40); k.receive([on(60)], 80); k.receive([off(60)], 120)
  expect(log).toEqual([[60], 'soltou', [60], 'soltou'])
})
test('reset esquece a tecla presa; soltar tecla desconhecida não avisa', () => {
  const { log, k } = setup()
  k.receive([on(60)], 0); k.reset(); k.receive([off(60)], 10)
  expect(log).toEqual([])
})
