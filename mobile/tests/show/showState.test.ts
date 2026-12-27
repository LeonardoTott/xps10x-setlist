import { step, goToPart, goToSong, partIndexForGroup } from '../../src/show/showState'
import type { Song } from '../../src/data/model'

const mk = (id: string, groups: number[]): Song => ({
  id, title: id, scene: 1, parts: groups.map((g, i) => ({ id: `${id}${i}`, name: `p${i}`, group: g })),
})
const songs = [mk('a', [1, 2, 3]), mk('b', []), mk('c', [3, 1, 3, 4])]

test('nextPart avança', () => expect(step({ songIndex: 0, partIndex: 0 }, 'nextPart', songs)).toEqual({ songIndex: 0, partIndex: 1 }))
test('nextPart na última parte não muda', () => expect(step({ songIndex: 0, partIndex: 2 }, 'nextPart', songs)).toEqual({ songIndex: 0, partIndex: 2 }))
test('prevPart na primeira parte não muda', () => expect(step({ songIndex: 0, partIndex: 0 }, 'prevPart', songs)).toEqual({ songIndex: 0, partIndex: 0 }))
test('nextSong vai para a parte 0 da seguinte', () => expect(step({ songIndex: 0, partIndex: 2 }, 'nextSong', songs)).toEqual({ songIndex: 1, partIndex: 0 }))
test('nextSong na última música não muda', () => expect(step({ songIndex: 2, partIndex: 1 }, 'nextSong', songs)).toEqual({ songIndex: 2, partIndex: 1 }))
test('prevSong na primeira música não muda', () => expect(step({ songIndex: 0, partIndex: 1 }, 'prevSong', songs)).toEqual({ songIndex: 0, partIndex: 1 }))
test('prevSong volta para a parte 0 da anterior', () => expect(step({ songIndex: 2, partIndex: 3 }, 'prevSong', songs)).toEqual({ songIndex: 1, partIndex: 0 }))
test('música sem partes: navegar partes não muda nada', () => {
  expect(step({ songIndex: 1, partIndex: 0 }, 'nextPart', songs)).toEqual({ songIndex: 1, partIndex: 0 })
  expect(step({ songIndex: 1, partIndex: 0 }, 'prevPart', songs)).toEqual({ songIndex: 1, partIndex: 0 })
  expect(step({ songIndex: 1, partIndex: 0 }, 'nextSong', songs)).toEqual({ songIndex: 2, partIndex: 0 })
})
test('setlist vazia não lança erro', () => {
  for (const a of ['nextPart', 'prevPart', 'nextSong', 'prevSong'] as const) {
    expect(step({ songIndex: 0, partIndex: 0 }, a, [])).toEqual({ songIndex: 0, partIndex: 0 })
  }
})
test('goToPart', () => {
  expect(goToPart({ songIndex: 2, partIndex: 0 }, 3, songs)).toEqual({ songIndex: 2, partIndex: 3 })
  expect(goToPart({ songIndex: 2, partIndex: 0 }, 4, songs)).toEqual({ songIndex: 2, partIndex: 0 })
})
test('goToSong', () => {
  expect(goToSong({ songIndex: 0, partIndex: 2 }, 2, songs)).toEqual({ songIndex: 2, partIndex: 0 })
  expect(goToSong({ songIndex: 0, partIndex: 2 }, 0, songs)).toEqual({ songIndex: 0, partIndex: 0 })
  expect(goToSong({ songIndex: 0, partIndex: 2 }, -1, songs)).toEqual({ songIndex: 0, partIndex: 2 })
  expect(goToSong({ songIndex: 0, partIndex: 2 }, 3, songs)).toEqual({ songIndex: 0, partIndex: 2 })
})
test('partIndexForGroup escolhe a mais próxima', () => {
  expect(partIndexForGroup(songs[2], 3, 1)).toBe(2)
  expect(partIndexForGroup(songs[2], 3, 0)).toBe(0)
  expect(partIndexForGroup(songs[2], 7, 1)).toBeNull()
})
