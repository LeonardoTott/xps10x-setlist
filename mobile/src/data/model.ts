import { randomUUID } from 'expo-crypto'
import { GROUP_ORDERS, type GroupSend } from '../midi/protocol'
import { DEFAULT_PEDAL } from '../pedal/pedal'

export interface Part {
  id: string
  name: string
  group: number
  /** Gravação antiga, de antes de `Song.path`: só vale em música sem caminho. */
  take?: number[][]
  autoSwitch?: boolean
}
/** Uma passagem por um timbre (parte) durante a música. */
export interface Passage {
  partId: string
  /** Notas gravadas: um item por ataque (acorde ou nota), na ordem tocada. */
  take?: number[][]
  /** Troca sozinha para o próximo trecho no fim da gravação. */
  autoSwitch?: boolean
}
export interface Song {
  id: string
  title: string
  artist?: string
  scene: number
  parts: Part[]
  /** Caminho gravado, com idas e voltas entre as partes. Ausente: segue a lista (ver `songPath`). */
  path?: Passage[]
  /** Última leitura dos 8 groups da cena (máscaras de partes). */
  groupMasks?: number[]
}
export interface Setlist { id: string; name: string; songIds: string[] }
export interface Settings {
  sceneChannel: number
  holdMs: number
  repeatGapMs: number
  /** Última escolha do botão Automático no show; ausente = ligado. */
  autoSwitch?: boolean
  /** Velocidade da troca de group; ausente = GROUP_SEND. */
  groupSend?: GroupSend
}
export interface AppData { version: 1; songs: Song[]; setlists: Setlist[]; settings: Settings }

export function emptyData(): AppData {
  return { version: 1, songs: [], setlists: [], settings: { sceneChannel: 0, ...DEFAULT_PEDAL } }
}

export function newId(): string {
  return randomUUID()
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some(x => x.id === item.id) ? list.map(x => (x.id === item.id ? item : x)) : [...list, item]
}

export function upsertSong(d: AppData, s: Song): AppData {
  return { ...d, songs: upsert(d.songs, s) }
}

export function deleteSong(d: AppData, id: string): AppData {
  return {
    ...d,
    songs: d.songs.filter(s => s.id !== id),
    setlists: d.setlists.map(sl => ({ ...sl, songIds: sl.songIds.filter(x => x !== id) })),
  }
}

export function upsertSetlist(d: AppData, s: Setlist): AppData {
  return { ...d, setlists: upsert(d.setlists, s) }
}

export function deleteSetlist(d: AppData, id: string): AppData {
  return { ...d, setlists: d.setlists.filter(s => s.id !== id) }
}

export function resolveSetlist(d: AppData, setlistId: string): Song[] {
  const setlist = d.setlists.find(s => s.id === setlistId)
  if (!setlist) return []
  return setlist.songIds.flatMap(id => d.songs.filter(s => s.id === id))
}

// ---- Validação (usada no backup) ----

function fail(msg: string): never {
  throw new Error(`Backup inválido: ${msg}`)
}
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const isInt = (x: unknown, min: number, max: number) => Number.isInteger(x) && (x as number) >= min && (x as number) <= max
const isStr = (x: unknown) => typeof x === 'string'
const isOptBool = (x: unknown) => x === undefined || typeof x === 'boolean'
const isGroupSend = (x: unknown) => isObj(x) && isInt(x.gapMs, 0, 1000) && GROUP_ORDERS.some(o => o.order === x.order)
const isTake = (x: unknown) => Array.isArray(x) && x.every(a => Array.isArray(a) && a.length > 0 && a.every(n => isInt(n, 0, 127)))
const isRecording = (x: Record<string, unknown>) => (x.take === undefined || isTake(x.take)) && isOptBool(x.autoSwitch)

export function validateAppData(x: unknown): AppData {
  if (!isObj(x)) fail('não é um objeto')
  if (x.version !== 1) fail('versão desconhecida')
  if (!Array.isArray(x.songs) || !Array.isArray(x.setlists) || !isObj(x.settings)) fail('estrutura incompleta')
  const st = x.settings
  if (!isInt(st.sceneChannel, 0, 15)) fail('canal de controle deve ser 1–16')
  if (!isInt(st.holdMs, 0, 10000) || !isInt(st.repeatGapMs, 0, 10000)) fail('tempos do pedal inválidos')
  if (!isOptBool(st.autoSwitch)) fail('escolha da troca automática inválida')
  if (st.groupSend !== undefined && !isGroupSend(st.groupSend)) fail('velocidade da troca inválida')
  for (const s of x.songs as unknown[]) {
    if (!isObj(s) || !isStr(s.id) || !isStr(s.title)) fail('música sem id ou título')
    if (s.artist !== undefined && !isStr(s.artist)) fail(`artista inválido em "${s.title}"`)
    if (!isInt(s.scene, 1, 256)) fail(`cena deve ser 1–256 em "${s.title}"`)
    if (!Array.isArray(s.parts)) fail(`partes ausentes em "${s.title}"`)
    for (const p of s.parts as unknown[]) {
      if (!isObj(p) || !isStr(p.id) || !isStr(p.name) || !isInt(p.group, 1, 8)) fail(`parte inválida em "${s.title}"`)
      if (!isRecording(p)) fail(`gravação inválida em "${s.title}"`)
    }
    const partIds = new Set((s.parts as Part[]).map(p => p.id))
    const isPassage = (p: unknown) => isObj(p) && partIds.has(p.partId as string) && isRecording(p)
    if (s.path !== undefined && !(Array.isArray(s.path) && s.path.every(isPassage))) fail(`caminho gravado inválido em "${s.title}"`)
    if (s.groupMasks !== undefined && (!Array.isArray(s.groupMasks) || s.groupMasks.length !== 8 || !s.groupMasks.every(m => isInt(m, 0, 255)))) {
      fail(`groups lidos inválidos em "${s.title}"`)
    }
  }
  for (const sl of x.setlists as unknown[]) {
    if (!isObj(sl) || !isStr(sl.id) || !isStr(sl.name) || !Array.isArray(sl.songIds) || !sl.songIds.every(isStr)) fail('setlist inválida')
  }
  return x as unknown as AppData
}
