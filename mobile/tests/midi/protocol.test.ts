import {
  sceneSelectMessages, keySwGroupsRequest, parseKeySwGroups,
  applyGroupMessages, partsInMask, rolandChecksum,
} from '../../src/midi/protocol'

const hex = (a: number[]) => a.map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')
const bytes = (s: string) => s.split(' ').map(h => parseInt(h, 16))

test('checksum Roland', () => expect(rolandChecksum([0x01, 0x00, 0x21, 0x00, 0x01])).toBe(0x5D))
test('cena 1 no canal 1', () => expect(sceneSelectMessages(0, 1).map(hex)).toEqual(['B0 00 55', 'B0 20 00', 'C0 00']))
test('cena 130 no canal 3', () => expect(sceneSelectMessages(2, 130).map(hex)).toEqual(['B2 00 55', 'B2 20 01', 'C2 01']))
test('cena fora da faixa', () => {
  expect(() => sceneSelectMessages(0, 257)).toThrow(RangeError)
  expect(() => sceneSelectMessages(0, 0)).toThrow(RangeError)
})
test('canal fora da faixa', () => expect(() => sceneSelectMessages(16, 1)).toThrow(RangeError))
test('pedido de groups', () => expect(hex(keySwGroupsRequest())).toBe('F0 41 10 01 06 09 11 01 00 00 33 00 00 00 10 3C F7'))
test('resposta real do teclado', () => {
  const rx = bytes('F0 41 10 01 06 09 12 01 00 00 33 00 01 00 02 00 03 00 08 01 00 02 00 04 00 08 00 2F F7')
  expect(parseKeySwGroups(rx)).toEqual([1, 2, 3, 8, 16, 32, 64, 128])
})
test('aceita Uint8Array', () => {
  const rx = new Uint8Array(bytes('F0 41 10 01 06 09 12 01 00 00 33 00 01 00 02 00 03 00 08 01 00 02 00 04 00 08 00 2F F7'))
  expect(parseKeySwGroups(rx)).toEqual([1, 2, 3, 8, 16, 32, 64, 128])
})
test('ignora outras mensagens', () => {
  expect(parseKeySwGroups([0xB0, 0, 85])).toBeNull()
  expect(parseKeySwGroups(bytes('F0 41 10 01 06 09 12 01 00 21 00 01 5D F7'))).toBeNull()
})
test('aplicar group 1+2', () => {
  const m = applyGroupMessages(3).map(hex)
  expect(m).toHaveLength(9)
  expect(m[0]).toBe('F0 41 10 01 06 09 12 01 00 21 00 01 5D F7')
  expect(m[1]).toBe('F0 41 10 01 06 09 12 01 00 22 00 01 5C F7')
  expect(m[2]).toBe('F0 41 10 01 06 09 12 01 00 23 00 00 5C F7')
  expect(m[8]).toBe('F0 41 10 01 06 09 12 01 00 00 1E 00 61 F7')
})
test('current part = primeira ligada', () => expect(hex(applyGroupMessages(2)[8])).toBe('F0 41 10 01 06 09 12 01 00 00 1E 01 60 F7'))
test('ordem rápida: liga as partes novas e muda a atual antes de desligar as antigas', () => {
  const m = applyGroupMessages(0b00000110, 'rapida')
  expect(m.map(x => [x[9], x[10], x[11]])).toEqual([
    [0x22, 0x00, 1], [0x23, 0x00, 1],
    [0x00, 0x1E, 1],
    [0x21, 0x00, 0], [0x24, 0x00, 0], [0x25, 0x00, 0], [0x26, 0x00, 0], [0x27, 0x00, 0], [0x28, 0x00, 0],
  ])
  expect(m.map(hex).sort()).toEqual(applyGroupMessages(0b00000110).map(hex).sort())
})
test('máscara vazia não gera mensagens', () => expect(applyGroupMessages(0)).toEqual([]))
test('rótulos', () => expect(partsInMask(0b10000011)).toEqual(['1', '2', 'R']))
