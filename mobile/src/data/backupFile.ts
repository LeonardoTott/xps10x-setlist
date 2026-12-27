import { getDocumentAsync } from 'expo-document-picker'
import { File, Paths } from 'expo-file-system'
import { shareAsync } from 'expo-sharing'

export function backupName(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `xps-setlist-backup-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`
}

/** Abre o seletor de arquivos do Android; devolve o texto, ou null se o usuário desistir. */
export async function pickBackup(): Promise<string | null> {
  // sem filtro de tipo: muitos Androids não reconhecem .json e o arquivo apareceria apagado
  const r = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
  return r.canceled ? null : new File(r.assets[0].uri).text()
}

/** Gera o arquivo e abre o "compartilhar" do Android, para salvar ou enviar. */
export async function shareBackup(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, name)
  file.create({ overwrite: true })
  await file.write(text)
  await shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Salvar backup' })
}
