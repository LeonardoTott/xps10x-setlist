// Interpreta as pisadas do pedal (teclado Bluetooth): toque = parte, segurar = música.

export type PedalAction = 'nextPart' | 'prevPart' | 'nextSong' | 'prevSong'

export interface PedalOptions {
  /** Tempo pisado a partir do qual a pisada vira "segurar". */
  holdMs: number
  /** Maior intervalo entre eventos da mesma tecla que ainda conta como a mesma pisada. */
  repeatGapMs: number
}

export const DEFAULT_PEDAL: PedalOptions = { holdMs: 700, repeatGapMs: 120 }

const KEYS: Record<string, { tap: PedalAction; hold: PedalAction }> = {
  ArrowRight: { tap: 'nextPart', hold: 'nextSong' },
  ArrowLeft: { tap: 'prevPart', hold: 'prevSong' },
}

interface Press { key: string; start: number; last: number; released: boolean; fired: boolean }

export function createPedalInterpreter(opts: PedalOptions, emit: (a: PedalAction) => void) {
  let press: Press | null = null

  function finish() {
    if (press && !press.fired) emit(KEYS[press.key].tap)
    press = null
  }

  function tick(t: number) {
    if (!press) return
    if (press.released && t - press.last > opts.repeatGapMs) { finish(); return }
    if (!press.fired && t - press.start >= opts.holdMs) {
      press.fired = true
      emit(KEYS[press.key].hold)
    }
  }

  function keyDown(key: string, t: number, _repeat: boolean) {
    if (!KEYS[key]) return
    tick(t)
    if (press && press.key === key && (!press.released || t - press.last <= opts.repeatGapMs)) {
      press.last = t
      press.released = false
      tick(t)
      return
    }
    if (press) finish()
    press = { key, start: t, last: t, released: false, fired: false }
  }

  function keyUp(key: string, t: number) {
    if (!press || press.key !== key) return
    tick(t)
    if (!press) return
    press.released = true
    press.last = t
    if (opts.repeatGapMs === 0) finish()
  }

  return { keyDown, keyUp, tick }
}
