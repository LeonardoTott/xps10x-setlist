import { createFollower } from '../../src/auto/follower'

const C = [60, 64, 67], F = [65, 69, 72], G = [67, 71, 74], A = [57, 60, 64], D = [62, 65, 69], E = [64, 68, 71], X = [61, 66, 70]
const SONG = [C, G, A, F, C, G, F, G, A, E, F, C, D, G, E, C]
const RIFF = [[40], [43], [45], [47]]
const times = (p: number[][], k: number) => Array.from({ length: k }, () => p).flat()
/** Em quais ataques (a partir de 1) a troca estaria liberada. */
function ends(take: number[][], live: number[][], seed?: number[][]) {
  const f = createFollower(take, seed)
  return live.flatMap((a, i) => { f.hit(a); return f.atEnd ? [i + 1] : [] })
}

test.each<[string, number[][], number[][], number[]]>([
  ['execução perfeita', SONG, SONG, [16]],
  ['acorde errado', SONG, SONG.with(5, X), [16]],
  ['uma nota errada no acorde', SONG, SONG.with(5, [67, 70, 74]), [16]],
  ['três acordes errados seguidos', SONG, SONG.with(5, X).with(6, X).with(7, X), [16]],
  ['acorde faltando', SONG, SONG.toSpliced(5, 1), [15]],
  ['tecla esbarrada', SONG, SONG.toSpliced(5, 0, [61]), [17]],
  ['tecla esbarrada antes do último', SONG, SONG.toSpliced(15, 0, [61]), [17]],
  ['último acorde errado', SONG, SONG.with(15, X), [16]],
  ['último acorde não tocado', SONG, SONG.slice(0, 15), []],
  ['riff quatro vezes', times(RIFF, 4), times(RIFF, 4), [16]],
  ['riff com nota errada', times(RIFF, 4), times(RIFF, 4).with(6, [50]), [16]],
  ['riff com nota faltando', times(RIFF, 4), times(RIFF, 4).toSpliced(6, 1), [15]],
  ['riff uma vez a menos', times(RIFF, 4), times(RIFF, 3), []],
  ['oito acordes iguais com um a menos', times([C], 8), times([C], 7), []],
  ['outra música', SONG, times([X, [63, 66, 70], [58, 61, 65], [56, 60, 63]], 8), []],
  ['mesmos acordes em outra ordem', SONG, times([F, C, E, A, G, D], 6), []],
  ['aquecimento antes da música', SONG, [...times([[48], [50], [52], [53], [55]], 3), ...SONG], [31]],
  ['parte de um acorde só', [C], [X, [61], C], [3]],
])('%s', (_, take, live, expected) => expect(ends(take, live)).toEqual(expected))

test('pisada atrasada: a semente recupera o começo da parte', () => {
  expect(ends(SONG, SONG.slice(1), [E, C])).toEqual([15])
})
test('avisa que se perdeu e volta a acompanhar', () => {
  const f = createFollower(SONG)
  SONG.slice(0, 4).forEach(f.hit)
  expect(f.state).toBe('following')
  expect(f.progress).toBe(0.25)
  times([X], 6).forEach(f.hit)
  expect(f.state).toBe('lost')
  expect(f.atEnd).toBe(false)
  SONG.slice(10).forEach(f.hit)
  expect(f.state).toBe('following')
})
