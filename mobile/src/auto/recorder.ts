// Junta as notas de cada parte durante a gravação das trocas.

export interface Recorder {
  add(attack: number[]): void
  goTo(partIndex: number): void
  /** Ataques já gravados na parte atual. */
  readonly count: number
  /** Partes encerradas por um avanço e com notas. A que está em andamento fica de fora: não se sabe onde ela troca. */
  takes(): Map<number, number[][]>
}

/** `last`: índice da última parte, que não é gravada. `only`: grava só a parte `start`. */
export function createRecorder(o: { start: number; last: number; only?: boolean }): Recorder {
  const done = new Map<number, number[][]>()
  let current = o.start
  let take: number[][] = []
  const recording = () => current < o.last && (!o.only || current === o.start)

  return {
    add(attack) { if (recording()) take.push(attack) },
    goTo(partIndex) {
      if (partIndex === current) return
      if (partIndex > current && take.length > 0) done.set(current, take)
      if (partIndex < current) done.delete(partIndex) // voltou para refazer
      take = []
      current = partIndex
    },
    get count() { return take.length },
    takes: () => new Map(done),
  }
}
