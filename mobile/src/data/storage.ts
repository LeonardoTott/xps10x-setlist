import { validateAppData, type AppData } from './model'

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
