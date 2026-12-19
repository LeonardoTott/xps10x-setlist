/** Sem acento e minúsculo, para "evidencias" achar "Evidências". */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Verdadeiro se todas as palavras da busca aparecem no texto, em qualquer ordem. */
export function matches(query: string, text: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  const hay = fold(text)
  return words.every(w => hay.includes(w))
}
