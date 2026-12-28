import { step, goToPart, goToSong, isOffPath, partIndexForGroup, type ShowPosition } from '../../src/show/showState'
import type { Song } from '../../src/data/model'

const mk = (id: string, groups: number[]): Song => ({
  id, title: id, scene: 1, parts: groups.map((g, i) => ({ id: `${id}${i}`, name: `p${i}`, group: g })),
})
/** Sem caminho gravado, o trecho e a parte são o mesmo número. */
const at = (songIndex: number, partIndex: number): ShowPosition => ({ songIndex, stepIndex: partIndex, partIndex })
const songs = [mk('a', [1, 2, 3]), mk('b', []), mk('c', [3, 1, 3, 4])]

test('nextPart avança', () => expect(step(at(0, 0), 'nextPart', songs)).toEqual(at(0, 1)))
test('nextPart na última parte não muda', () => expect(step(at(0, 2), 'nextPart', songs)).toEqual(at(0, 2)))
test('prevPart na primeira parte não muda', () => expect(step(at(0, 0), 'prevPart', songs)).toEqual(at(0, 0)))
test('nextSong vai para a parte 0 da seguinte', () => expect(step(at(0, 2), 'nextSong', songs)).toEqual(at(1, 0)))
test('nextSong na última música não muda', () => expect(step(at(2, 1), 'nextSong', songs)).toEqual(at(2, 1)))
test('prevSong na primeira música não muda', () => expect(step(at(0, 1), 'prevSong', songs)).toEqual(at(0, 1)))
test('prevSong volta para a parte 0 da anterior', () => expect(step(at(2, 3), 'prevSong', songs)).toEqual(at(1, 0)))
test('música sem partes: navegar partes não muda nada', () => {
  expect(step(at(1, 0), 'nextPart', songs)).toEqual(at(1, 0))
  expect(step(at(1, 0), 'prevPart', songs)).toEqual(at(1, 0))
  expect(step(at(1, 0), 'nextSong', songs)).toEqual(at(2, 0))
})
test('setlist vazia não lança erro', () => {
  for (const a of ['nextPart', 'prevPart', 'nextSong', 'prevSong'] as const) {
    expect(step(at(0, 0), a, [])).toEqual(at(0, 0))
  }
})
test('goToPart', () => {
  expect(goToPart(at(2, 0), 3, songs)).toEqual(at(2, 3))
  expect(goToPart(at(2, 0), 4, songs)).toEqual(at(2, 0))
})
test('goToSong', () => {
  expect(goToSong(at(0, 2), 2, songs)).toEqual(at(2, 0))
  expect(goToSong(at(0, 2), 0, songs)).toEqual(at(0, 0))
  expect(goToSong(at(0, 2), -1, songs)).toEqual(at(0, 2))
  expect(goToSong(at(0, 2), 3, songs)).toEqual(at(0, 2))
})
test('partIndexForGroup escolhe a mais próxima', () => {
  expect(partIndexForGroup(songs[2], 3, 1)).toBe(2)
  expect(partIndexForGroup(songs[2], 3, 0)).toBe(0)
  expect(partIndexForGroup(songs[2], 7, 1)).toBeNull()
})

describe('com o caminho gravado', () => {
  // Piano, Cordas, Piano, Solo, Piano; o Pad (3) ficou fora
  const s = mk('g', [1, 2, 3, 4])
  s.path = [0, 1, 0, 2, 0].map(i => ({ partId: `g${i}` }))
  const list = [s, mk('h', [1, 2])]
  const pos = (stepIndex: number, partIndex: number): ShowPosition => ({ songIndex: 0, stepIndex, partIndex })
  const walk = (from: ShowPosition, a: 'nextPart' | 'prevPart', n: number) => {
    const seen: number[] = []
    for (let i = 0, p = from; i < n; i++) { p = step(p, a, list); seen.push(p.partIndex) }
    return seen
  }

  test('o pedal segue o caminho nos dois sentidos e para nas pontas', () => {
    expect(walk(pos(0, 0), 'nextPart', 5)).toEqual([1, 0, 2, 0, 0])
    expect(walk(pos(4, 0), 'prevPart', 5)).toEqual([2, 0, 1, 0, 0])
  })
  test('a música começa no timbre do primeiro trecho', () => {
    const t = mk('t', [1, 2])
    t.path = [{ partId: 't1' }, { partId: 't0' }]
    expect(goToSong(at(0, 0), 1, [s, t])).toEqual({ songIndex: 1, stepIndex: 0, partIndex: 1 })
  })
  test('tocar em um timbre vai para a próxima vez que ele aparece', () => {
    expect(goToPart(pos(1, 1), 0, list)).toEqual(pos(2, 0))
    expect(goToPart(pos(0, 0), 2, list)).toEqual(pos(3, 2))
  })
  test('se ele não aparece mais, vai para a vez anterior mais próxima', () => {
    expect(goToPart(pos(4, 0), 1, list)).toEqual(pos(1, 1))
  })
  test('tocar no timbre ativo não muda nada', () => {
    expect(goToPart(pos(0, 0), 0, list)).toEqual(pos(0, 0))
  })
  test('timbre fora do caminho: o pedal volta para o caminho', () => {
    const off = goToPart(pos(1, 1), 3, list)
    expect(off).toEqual(pos(1, 3))
    expect([isOffPath(off, s), isOffPath(pos(1, 1), s)]).toEqual([true, false])
    expect(step(off, 'nextPart', list)).toEqual(pos(2, 0))
    expect(step(off, 'prevPart', list)).toEqual(pos(1, 1))
  })
  test('fora do caminho, tocar no timbre de onde saiu volta ao mesmo trecho', () => {
    expect(goToPart(pos(0, 3), 0, list)).toEqual(pos(0, 0))
  })
})
