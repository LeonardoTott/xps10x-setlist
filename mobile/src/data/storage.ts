import AsyncStorage from '@react-native-async-storage/async-storage'
import { emptyData, validateAppData, type AppData } from './model'

const KEY = 'xps-data'

/** Lê os dados salvos. Se estiverem corrompidos, lança erro sem apagar nada. */
export async function loadData(): Promise<AppData> {
  const stored = await AsyncStorage.getItem(KEY)
  return stored === null ? emptyData() : validateAppData(JSON.parse(stored))
}

let pending: AppData | null = null
let writing: Promise<void> | null = null

/** Grava uma versão por vez, sempre terminando na mais recente. */
export function saveData(d: AppData): Promise<void> {
  pending = d
  writing ??= (async () => {
    try {
      while (pending) {
        const next = pending
        pending = null
        await AsyncStorage.setItem(KEY, JSON.stringify(next))
      }
    } finally {
      writing = null
    }
  })()
  return writing
}

export function exportBackup(d: AppData): string {
  return JSON.stringify(d, null, 2)
}

export function importBackup(text: string): AppData {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Backup inválido: o arquivo não é um JSON.')
  }
  return validateAppData(parsed)
}
