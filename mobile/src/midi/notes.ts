// Bytes MIDI do teclado → notas → ataques (notas quase simultâneas, como um acorde).

export interface NoteEvent { on: boolean; note: number; channel: number }

/** Quantos bytes de dados cada mensagem de canal leva (0x8n a 0xEn). */
const DATA_BYTES: Record<number, number> = { 0x80: 2, 0x90: 2, 0xA0: 2, 0xB0: 2, 0xC0: 1, 0xD0: 1, 0xE0: 2 }

/** Notas de um pacote, que pode ter várias mensagens, status omitido e relógio no meio. */
export function parseNotes(data: ArrayLike<number>): NoteEvent[] {
  const events: NoteEvent[] = []
  let status = 0
  let args: number[] = []
  for (let i = 0; i < data.length; i++) {
    const b = data[i]
    if (b >= 0xF8) continue // relógio e sinal de presença podem cair no meio de outra mensagem
    if (b >= 0x80) {
      status = b < 0xF0 ? b : 0 // SysEx: os dados dela são ignorados
      args = []
      continue
    }
    if (!status) continue
    args.push(b)
    const kind = status & 0xF0
    if (args.length < DATA_BYTES[kind]) continue
    if (kind === 0x90 || kind === 0x80) events.push({ on: kind === 0x90 && args[1] > 0, note: args[0], channel: status & 0x0F })
    args = []
  }
  return events
}

export interface KeyTracker {
  receive(events: NoteEvent[], t: number): void
  /** Encerra o ataque aberto. */
  flush(): void
  /** Esquece as teclas apertadas e o ataque aberto, sem avisar (ex.: o cabo caiu, a parte mudou). */
  reset(): void
}

/** Uma nota entra no acorde até este tempo depois da nota anterior… */
const NOTE_GAP_MS = 40
/** …e até este tempo depois da primeira. */
const ATTACK_MS = 100

export function createKeyTracker(cb: { onAttack(notes: number[]): void; onAllUp?(): void }): KeyTracker {
  /**
   * Teclas apertadas. Um group com vários timbres envia a mesma tecla em vários canais, e trocar de group
   * com ela apertada pode mudar o canal do "soltar": por isso o primeiro "soltar", em qualquer canal, vale.
   */
  const held = new Map<number, { channels: Set<number>; since: number }>()
  let attack: { notes: Set<number>; first: number; last: number } | null = null

  function flush() {
    if (!attack) return
    const notes = [...attack.notes].sort((a, b) => a - b)
    attack = null
    cb.onAttack(notes)
  }

  function keyDown({ note, channel }: NoteEvent, t: number) {
    const key = held.get(note)
    if (key && !key.channels.has(channel) && t - key.since <= ATTACK_MS) { key.channels.add(channel); return }
    // já constava apertada: o "soltar" dela se perdeu, e este é um toque novo
    held.set(note, { channels: new Set([channel]), since: t })
    if (attack && (t - attack.last > NOTE_GAP_MS || t - attack.first > ATTACK_MS)) flush()
    attack ??= { notes: new Set(), first: t, last: t }
    attack.notes.add(note)
    attack.last = t
  }

  function keyUp({ note }: NoteEvent) {
    if (!held.delete(note) || held.size > 0) return
    flush()
    cb.onAllUp?.()
  }

  return {
    receive(events, t) { events.forEach(e => { if (e.on) keyDown(e, t); else keyUp(e) }) },
    flush,
    reset() { held.clear(); attack = null },
  }
}
