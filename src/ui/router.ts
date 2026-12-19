import { useEffect, useState } from 'preact/hooks'

export type Route =
  | { name: 'setlists' }
  | { name: 'setlist'; id: string }
  | { name: 'songs' }
  | { name: 'song'; id: string }
  | { name: 'settings' }
  | { name: 'show'; setlistId: string }

export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  const [head, arg] = parts
  if (head === 'setlist' && arg) return { name: 'setlist', id: arg }
  if (head === 'songs' && !arg) return { name: 'songs' }
  if (head === 'song' && arg) return { name: 'song', id: arg }
  if (head === 'settings' && !arg) return { name: 'settings' }
  if (head === 'show' && arg) return { name: 'show', setlistId: arg }
  return { name: 'setlists' }
}

export function navigate(path: string) {
  location.hash = '#' + path
}

type LeaveGuard = () => boolean | Promise<boolean>

let leaveGuard: LeaveGuard | null = null
let acceptedHash = typeof location !== 'undefined' ? location.hash : ''
let restoring = false
/** Endereço que o usuário já confirmou que quer abrir: passa pela guarda sem perguntar de novo. */
let approvedHash: string | null = null

/**
 * Enquanto ativa, cada saída da tela atual (inclusive o "voltar" do Android) pergunta antes.
 * A guarda pode responder na hora ou depois (diálogo do app); enquanto pergunta, a tela não muda.
 */
export function setLeaveGuard(guard: LeaveGuard): () => void {
  leaveGuard = guard
  acceptedHash = location.hash
  return () => { if (leaveGuard === guard) leaveGuard = null }
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  useEffect(() => {
    const accept = () => {
      acceptedHash = location.hash
      setRoute(parseRoute(location.hash))
    }
    const on = () => {
      if (restoring) { restoring = false; return }
      if (approvedHash !== null && location.hash === approvedHash) { approvedHash = null; accept(); return }
      if (!leaveGuard || location.hash === acceptedHash) { accept(); return }
      const target = location.hash
      const answer = leaveGuard()
      if (answer === true) { accept(); return }
      // volta o endereço para a tela atual enquanto pergunta (ou de vez, se recusou)
      restoring = true
      location.hash = acceptedHash
      if (answer === false) return
      void answer.then(ok => {
        if (!ok) return
        approvedHash = target
        location.hash = target
      })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
