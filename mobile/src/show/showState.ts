import type { Song } from '../data/model'
import { songPath } from '../data/path'
import type { PedalAction } from '../pedal/pedal'

export interface ShowPosition {
  songIndex: number
  /** Trecho do caminho da música (`songPath`). */
  stepIndex: number
  /** Parte que está soando. Difere da do trecho quando se toca em um timbre fora do caminho. */
  partIndex: number
}

/** Começo de um trecho, com o timbre dele. */
export function positionAt(songs: Song[], songIndex: number, stepIndex: number): ShowPosition {
  const song = songs[songIndex]
  const partId = song && songPath(song)[stepIndex]?.partId
  return { songIndex, stepIndex, partIndex: Math.max(0, song?.parts.findIndex(p => p.id === partId) ?? 0) }
}

/** O timbre que está soando foi escolhido na tela e não faz parte do caminho da música. */
export function isOffPath(pos: ShowPosition, song: Song): boolean {
  return songPath(song)[pos.stepIndex]?.partId !== song.parts[pos.partIndex]?.id
}

export function step(pos: ShowPosition, action: PedalAction, songs: Song[]): ShowPosition {
  switch (action) {
    case 'nextPart': return goToStep(pos, pos.stepIndex + 1, songs)
    case 'prevPart': {
      const song = songs[pos.songIndex]
      return goToStep(pos, song && isOffPath(pos, song) ? pos.stepIndex : pos.stepIndex - 1, songs)
    }
    case 'nextSong': return goToSong(pos, pos.songIndex + 1, songs)
    case 'prevSong': return goToSong(pos, pos.songIndex - 1, songs)
  }
}

function goToStep(pos: ShowPosition, stepIndex: number, songs: Song[]): ShowPosition {
  const song = songs[pos.songIndex]
  if (!song || stepIndex < 0 || stepIndex >= songPath(song).length) return pos
  return positionAt(songs, pos.songIndex, stepIndex)
}

/** Toque em um timbre: vai para a próxima vez que ele aparece no caminho ou, se não houver, para a anterior mais próxima. */
export function goToPart(pos: ShowPosition, partIndex: number, songs: Song[]): ShowPosition {
  const song = songs[pos.songIndex]
  if (!song || partIndex < 0 || partIndex >= song.parts.length || partIndex === pos.partIndex) return pos
  const ids = songPath(song).map(p => p.partId)
  const { id } = song.parts[partIndex]
  const ahead = ids.indexOf(id, pos.stepIndex) // o trecho atual só pode ser achado se o que soa está fora do caminho
  const stepIndex = ahead >= 0 ? ahead : ids.lastIndexOf(id)
  return { ...pos, stepIndex: stepIndex >= 0 ? stepIndex : pos.stepIndex, partIndex }
}

export function goToSong(pos: ShowPosition, songIndex: number, songs: Song[]): ShowPosition {
  if (songIndex < 0 || songIndex >= songs.length) return pos
  return positionAt(songs, songIndex, 0)
}

/** Parte com o group dado mais próxima da atual (empate: a seguinte). */
export function partIndexForGroup(song: Song, group: number, currentPartIndex: number): number | null {
  let best: number | null = null
  song.parts.forEach((p, i) => {
    if (p.group !== group) return
    if (best === null) { best = i; return }
    const d = Math.abs(i - currentPartIndex)
    const bestD = Math.abs(best - currentPartIndex)
    if (d < bestD || (d === bestD && i > best)) best = i
  })
  return best
}
