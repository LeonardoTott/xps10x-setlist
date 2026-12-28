// Junta as notas de cada trecho durante a gravação: um trecho por passagem em um timbre, com idas e voltas.

export interface RecordedPassage { partIndex: number; notes: number[][] }

export interface Recorder {
  add(attack: number[]): void
  goTo(partIndex: number): void
  /** Apaga o trecho atual ou, se ele não tem notas, o anterior. Devolve o timbre em que se deve ficar. */
  redo(): number
  reset(): void
  /** O último é o trecho em andamento; todos os anteriores têm notas. */
  readonly passages: readonly RecordedPassage[]
}

/** `only`: grava só o primeiro trecho, até a troca. */
export function createRecorder({ start, only }: { start: number; only?: boolean }): Recorder {
  let passages: RecordedPassage[] = [{ partIndex: start, notes: [] }]
  /** Só com `only`: tocou depois da troca, então o trecho acabou. */
  let closed = false
  const current = () => passages[passages.length - 1]
  const clear = (kept: RecordedPassage[], partIndex: number) => { passages = [...kept, { partIndex, notes: [] }] }

  return {
    add(attack) {
      if (!only || (passages.length === 1 && current().partIndex === start)) current().notes.push(attack)
      else if (passages.length > 1) closed = true
    },
    goTo(partIndex) {
      if (closed || partIndex === current().partIndex) return
      if (current().notes.length === 0) passages.pop() // passou sem tocar
      if (passages.at(-1)?.partIndex === partIndex) return // foi sem querer e voltou: continua o trecho
      passages.push({ partIndex, notes: [] })
    },
    redo() {
      if (current().notes.length === 0 && passages.length > 1) passages.pop()
      clear(passages.slice(0, -1), current().partIndex)
      return current().partIndex
    },
    reset() { closed = false; clear([], start) },
    get passages() { return passages },
  }
}
