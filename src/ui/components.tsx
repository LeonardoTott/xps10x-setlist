import { partsInMask } from '../midi/protocol'
import { useXps } from './store'

/** Fileira de 8 pads, como os do teclado, para escolher um group. */
export function GroupPads(props: { label: string; value: number; masks?: number[]; onChange: (g: number) => void }) {
  return (
    <div class="pads" role="group" aria-label={props.label}>
      {[1, 2, 3, 4, 5, 6, 7, 8].map(g => {
        const parts = props.masks ? partsInMask(props.masks[g - 1]) : null
        return (
          <button
            type="button"
            class={'pad' + (g === props.value ? ' pad--on' : '') + (parts && parts.length === 0 ? ' pad--empty' : '')}
            aria-label={`${props.label}: group ${g}`}
            aria-pressed={g === props.value}
            title={parts ? (parts.length ? `Partes ${parts.join(', ')}` : 'Group vazio') : undefined}
            onClick={() => props.onChange(g)}
          >
            <span class="pad__num">{g}</span>
            {parts && <span class="pad__parts">{parts.length ? parts.join(',') : '—'}</span>}
          </button>
        )
      })}
    </div>
  )
}

/** Número da cena como aparece no visor do teclado. */
export function SceneTag(props: { scene: number }) {
  return (
    <span class="scene" aria-label={`Cena ${props.scene}`}>
      <span class="scene__label" aria-hidden="true">cena</span>
      <span class="scene__num" aria-hidden="true">{props.scene}</span>
    </span>
  )
}

export function ConnectionPill() {
  const x = useXps()
  if (x.status === 'connected') return <span class="conn conn--ok">Teclado conectado</span>
  return (
    <button type="button" class="conn conn--off" onClick={() => x.connect()}>
      {x.link ? 'Teclado desconectado' : 'Conectar teclado'}
    </button>
  )
}

export function ConnectionError() {
  const x = useXps()
  return x.error && x.status !== 'connected' ? <p class="notice notice--error" role="alert">{x.error}</p> : null
}
