import AsyncStorage from '@react-native-async-storage/async-storage'
import type { ShowPosition } from './showState'

const KEY = 'xps-show'
/** O Android pode encerrar o app no meio do show; depois disso, já é outro show. */
const VALID_MS = 6 * 3_600_000

interface Saved { setlistId: string; position: ShowPosition; at: number }
let saved: Saved | null = null

/** Traz do disco a posição do show que estava aberto. Um registro inválido é ignorado. */
export async function loadResume(now = Date.now()): Promise<void> {
  saved = null
  try {
    const s = JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') as Saved | null
    const ok = s && typeof s.setlistId === 'string' && Number.isFinite(s.at) && now - s.at <= VALID_MS
      && Number.isInteger(s.position?.songIndex) && Number.isInteger(s.position?.stepIndex) && Number.isInteger(s.position?.partIndex)
    if (ok) saved = s
  } catch {
    // sem posição salva: o show começa do início
  }
}

export function savedPosition(setlistId: string): ShowPosition | null {
  return saved?.setlistId === setlistId ? saved.position : null
}

export async function savePosition(setlistId: string, position: ShowPosition, now = Date.now()): Promise<void> {
  saved = { setlistId, position, at: now }
  await AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {})
}

/** Saída de propósito: o próximo show começa do início. */
export async function clearPosition(): Promise<void> {
  saved = null
  await AsyncStorage.removeItem(KEY).catch(() => {})
}
