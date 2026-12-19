import { useEffect, useRef, useState } from 'preact/hooks'
import { IconTrash, IconExit, IconUpload } from './icons'

export interface ConfirmOptions {
  title: string
  message?: string
  /** Texto do botão que confirma: diz o que acontece ("Apagar setlist"), nunca "OK". */
  confirmLabel: string
  cancelLabel?: string
  tone?: 'danger' | 'primary'
  icon?: 'trash' | 'exit' | 'upload'
}

interface Pending extends ConfirmOptions { resolve: (ok: boolean) => void }

let show: ((p: Pending | null) => void) | null = null
let current: Pending | null = null

/** Pergunta com o diálogo do app no lugar do confirm() do navegador. */
export function askConfirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise(resolve => {
    if (!show) { resolve(window.confirm([options.title, options.message].filter(Boolean).join('\n\n'))); return }
    current?.resolve(false) // só um diálogo por vez
    current = { ...options, resolve }
    show(current)
  })
}

/** Enquanto o diálogo está aberto, o pedal não deve mexer no show por trás dele. */
export function isConfirmOpen(): boolean {
  return current !== null
}

const icons = { trash: IconTrash, exit: IconExit, upload: IconUpload }

/** Montado uma vez, fora das rotas, para cobrir também a tela do show. */
export function ConfirmHost() {
  const [pending, setPending] = useState<Pending | null>(null)
  const cancelRef = useRef<HTMLButtonElement | null>(null)
  const confirmRef = useRef<HTMLButtonElement | null>(null)
  const returnFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    show = setPending
    return () => { if (show === setPending) show = null }
  }, [])

  useEffect(() => {
    if (!pending) return
    returnFocus.current = document.activeElement as HTMLElement | null
    // foco no botão que não muda nada: um toque ou Enter sem querer não apaga dados nem encerra o show
    cancelRef.current?.focus()
  }, [pending])

  if (!pending) return null

  const close = (ok: boolean) => {
    const p = pending
    current = null
    setPending(null)
    returnFocus.current?.focus?.()
    p.resolve(ok)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); close(false); return }
    if (e.key === 'Tab') {
      // mantém o foco entre os dois botões
      e.preventDefault()
      const next = document.activeElement === cancelRef.current ? confirmRef.current : cancelRef.current
      next?.focus()
    }
    e.stopPropagation()
  }

  const Icon = icons[pending.icon ?? (pending.tone === 'danger' ? 'trash' : 'exit')]
  const tone = pending.tone ?? 'primary'

  return (
    <div class="dialog-layer" onKeyDown={onKeyDown}>
      <div class="dialog-backdrop" onClick={() => close(false)} />
      <div class={`dialog dialog--${tone}`} role="alertdialog" aria-modal="true"
        aria-labelledby="confirm-title" aria-describedby={pending.message ? 'confirm-msg' : undefined}>
        <span class="dialog__icon" aria-hidden="true"><Icon size={24} /></span>
        <h2 id="confirm-title" class="dialog__title">{pending.title}</h2>
        {pending.message && <p id="confirm-msg" class="dialog__msg">{pending.message}</p>}
        <div class="dialog__actions">
          <button type="button" class="btn btn--quiet" ref={cancelRef} onClick={() => close(false)}>
            {pending.cancelLabel ?? 'Cancelar'}
          </button>
          <button type="button" ref={confirmRef} onClick={() => close(true)}
            class={'btn ' + (tone === 'danger' ? 'btn--solid-danger' : 'btn--primary')}>
            {pending.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
