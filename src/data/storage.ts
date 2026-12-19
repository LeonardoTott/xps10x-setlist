import { get, set } from 'idb-keyval'
import { emptyData, validateAppData, type AppData } from './model'

const KEY = 'xps-data'

export async function loadData(): Promise<AppData> {
  const stored = await get(KEY)
  return stored === undefined ? emptyData() : validateAppData(stored)
}

export async function saveData(d: AppData): Promise<void> {
  await set(KEY, d)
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

/** Pede ao Android/Chrome para não apagar os dados do app (ex.: limpeza automática). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted?.()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
