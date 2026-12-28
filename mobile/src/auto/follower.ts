// Acompanha a parte: compara o que está sendo tocado com a gravação, tolerando erros.

export interface Follower {
  hit(attack: number[]): void
  readonly state: 'following' | 'lost'
  /** Quanto da parte já foi tocado, de 0 a 1. */
  readonly progress: number
  /** Chegou ao fim com confiança: pode trocar assim que as teclas subirem. */
  readonly atEnd: boolean
}

/** Custo de um ataque a mais e de um ataque da gravação que não foi tocado. */
const EXTRA = -0.7
const MISSED = -0.7
/** A confiança vem dos últimos ataques. */
const WINDOW = 8
const MIN_MEAN = 0.3
const MIN_HITS_TO_BE_LOST = 4

/** De 1 (igual) a -0.5 (nada a ver). -1: tecla esbarrada, que não vale como o acorde gravado. */
function similarity(played: number[], recorded: number[]): number {
  const common = played.filter(n => recorded.includes(n)).length
  if (common === 0 && played.length * 2 <= recorded.length) return -1
  return 1.5 * ((2 * common) / (played.length + recorded.length)) - 0.5
}

/**
 * `seed`: ataques tocados logo antes de a parte começar, para o caso de a troca ter saído atrasada.
 * `take` tem ao menos um ataque.
 */
export function createFollower(take: number[][], seed: number[][] = []): Follower {
  const n = take.length
  const window = Math.min(WINDOW, n)
  /** scores[j]: quão bem o que foi tocado combina com os j primeiros ataques da gravação. */
  let scores = [0]
  for (let j = 1; j <= n; j++) scores[j] = scores[j - 1] + MISSED
  let pos = 0
  let gains: number[] = []

  function hit(attack: number[]) {
    const before = scores
    const best = before[pos]
    scores = [0] // o que veio antes do começo da parte não pesa
    let next = 0
    for (let j = 1; j <= n; j++) {
      scores[j] = Math.max(before[j - 1] + similarity(attack, take[j - 1]), before[j] + EXTRA, scores[j - 1] + MISSED)
      if (scores[j] > scores[next]) next = j
    }
    pos = next
    gains = [...gains, scores[pos] - best].slice(-window)
  }

  const mean = () => (gains.length ? gains.reduce((a, b) => a + b, 0) / gains.length : 1)

  seed.forEach(hit)
  if (pos === 0) gains = [] // eram só notas da parte anterior

  return {
    hit,
    get state() { return gains.length >= Math.min(MIN_HITS_TO_BE_LOST, window) && mean() < MIN_MEAN ? 'lost' : 'following' },
    get progress() { return pos / n },
    get atEnd() { return pos === n && mean() >= MIN_MEAN && scores[n] >= 0.5 * window },
  }
}
