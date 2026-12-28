// O caminho da música: a sequência de trechos tocados, com idas e voltas entre os timbres (partes).
import type { Passage, Song } from './model'

/** Trechos da música, na ordem. Sem caminho gravado, é a lista de partes, com as gravações antigas delas. */
export function songPath(song: Song): Passage[] {
  return song.path?.length ? song.path : song.parts.map(({ id, take, autoSwitch }) => ({
    partId: id, ...(take && { take }), ...(autoSwitch !== undefined && { autoSwitch }),
  }))
}

export function isRecorded(song: Song): boolean {
  return songPath(song).some(p => p.take?.length)
}

export function withoutRecording(song: Song): Song {
  const { path: _path, ...rest } = song
  return { ...rest, parts: song.parts.map(({ take: _take, autoSwitch: _auto, ...part }) => part) }
}

/** Troca a gravação inteira da música. As notas do último trecho não servem: não há troca depois dele. */
export function withRecording(song: Song, recorded: ReadonlyArray<{ partId: string; notes: number[][] }>): Song {
  return prunePath({
    ...withoutRecording(song),
    path: recorded.map(({ partId, notes }) => ({ partId, take: notes, autoSwitch: true })),
  })
}

/** Muda um trecho de `songPath`. Em gravação antiga, muda a própria parte, e a música continua seguindo a lista. */
export function patchPassage(song: Song, index: number, patch: Partial<Omit<Passage, 'partId'>>): Song {
  const change = <T,>(list: T[]) => list.map((x, i) => (i === index ? { ...x, ...patch } : x))
  return song.path ? { ...song, path: change(song.path) } : { ...song, parts: change(song.parts) }
}

/** Acerta o caminho depois de remover partes: tira os trechos delas e junta os vizinhos que ficaram iguais. */
export function prunePath(song: Song): Song {
  if (!song.path) return song
  const path: Passage[] = []
  for (const p of song.path) {
    if (!song.parts.some(x => x.id === p.partId)) continue
    const before = path.at(-1)
    if (before?.partId === p.partId) path[path.length - 1] = { ...p, take: [...(before.take ?? []), ...(p.take ?? [])] }
    else path.push(p)
  }
  if (path.length < 2) { // sem nenhuma troca não há caminho
    const { path: _path, ...rest } = song
    return rest
  }
  path[path.length - 1] = { partId: path[path.length - 1].partId }
  return { ...song, path }
}
