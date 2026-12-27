import type { Song } from '../data/model'
import type { PedalAction } from '../pedal/pedal'

export interface ShowPosition { songIndex: number; partIndex: number }

export function step(pos: ShowPosition, action: PedalAction, songs: Song[]): ShowPosition {
  switch (action) {
    case 'nextPart': return goToPart(pos, pos.partIndex + 1, songs)
    case 'prevPart': return goToPart(pos, pos.partIndex - 1, songs)
    case 'nextSong': return goToSong(pos, pos.songIndex + 1, songs)
    case 'prevSong': return goToSong(pos, pos.songIndex - 1, songs)
  }
}

export function goToPart(pos: ShowPosition, partIndex: number, songs: Song[]): ShowPosition {
  const song = songs[pos.songIndex]
  if (!song || partIndex < 0 || partIndex >= song.parts.length) return pos
  return { songIndex: pos.songIndex, partIndex }
}

export function goToSong(pos: ShowPosition, songIndex: number, songs: Song[]): ShowPosition {
  if (songIndex < 0 || songIndex >= songs.length) return pos
  return { songIndex, partIndex: 0 }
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
