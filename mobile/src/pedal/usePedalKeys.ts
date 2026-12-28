import { useEffect, useRef } from 'react'
import { PedalKeys, type PedalKeyEvent } from '../../modules/pedal-keys'
import { createPedalInterpreter, type PedalAction, type PedalOptions } from './pedal'

const TICK_MS = 20

/** Escuta o pedal enquanto `enabled`; desligar no meio de uma pisada descarta essa pisada. */
export function usePedalKeys(opts: PedalOptions & { enabled: boolean }, onAction: (a: PedalAction) => void): void {
  const { holdMs, repeatGapMs, enabled } = opts
  const action = useRef(onAction)
  useEffect(() => { action.current = onAction })

  useEffect(() => {
    if (!enabled) return
    const create = () => createPedalInterpreter({ holdMs, repeatGapMs }, a => action.current(a))
    let pedal = create()
    let held: string | null = null

    const subscription = PedalKeys.addListener('onPedalKey', (e: PedalKeyEvent) => {
      if (e.action === 'cancel') { pedal = create(); held = null; return }
      if (e.action === 'down') {
        // repetição de uma pisada que começou antes de escutarmos, ou que foi descartada
        if (e.repeat && held !== e.key) return
        held = e.key
        pedal.keyDown(e.key, e.time, e.repeat)
        return
      }
      if (held === e.key) held = null
      pedal.keyUp(e.key, e.time)
    })
    const timer = setInterval(() => pedal.tick(PedalKeys.now()), TICK_MS)
    PedalKeys.start()
    return () => {
      PedalKeys.stop()
      clearInterval(timer)
      subscription.remove()
    }
  }, [holdMs, repeatGapMs, enabled])
}
