// Estado global simples: dados do app e conexão com o teclado.
import { useSyncExternalStore } from 'react'
import type { AppData } from '../data/model'
import { loadData, saveData } from '../data/storage'
import { connectXps, type ConnStatus, type XpsLink } from '../midi/connection'

function createEmitter() {
  const listeners = new Set<() => void>()
  return {
    emit: () => listeners.forEach(l => l()),
    subscribe: (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } },
  }
}

// ---- Dados ----

let data: AppData | null = null
const dataEvents = createEmitter()

/** Carrega os dados (ou usa `initial`) antes de desenhar o app. */
export async function initStore(initial?: AppData): Promise<void> {
  data = initial ?? (await loadData())
  dataEvents.emit()
}

export function getData(): AppData {
  if (!data) throw new Error('initStore() não foi chamado')
  return data
}

export function setData(next: AppData): Promise<void> {
  data = next
  dataEvents.emit()
  return saveData(next)
}

/** Altera os dados a partir da versão mais recente (evita perder toques rápidos). */
export function updateData(f: (d: AppData) => AppData): Promise<void> {
  return setData(f(getData()))
}

export function useAppData(): [AppData, (d: AppData) => Promise<void>] {
  return [useSyncExternalStore(dataEvents.subscribe, getData), setData]
}

// ---- Conexão ----

const MSG_NOT_FOUND = 'Teclado não encontrado. Confira o cabo USB e se o USB Driver está em GENERIC.'
const MSG_NO_MIDI = 'Este aparelho não oferece MIDI por USB.'

/** Conexão que sabe explicar por que a porta não abriu e tentar de novo. */
type ManagedLink = XpsLink & { error: string | null; retry(): Promise<void> }

interface XpsState { link: XpsLink | null; status: ConnStatus; error: string | null }
const INITIAL: XpsState = { link: null, status: 'disconnected', error: null }

let xps = INITIAL
let managed: ManagedLink | null = null
let connecting: Promise<void> | null = null
const xpsEvents = createEmitter()
const setXps = (patch: Partial<XpsState>) => { xps = { ...xps, ...patch }; xpsEvents.emit() }

/**
 * Procura o teclado. `quiet`: tentativa automática, em que não achar o teclado não é erro
 * (ele conecta sozinho quando o cabo for plugado).
 */
export async function connect({ quiet = false } = {}): Promise<void> {
  connecting ??= openLink().finally(() => { connecting = null })
  try {
    await connecting
  } catch {
    setXps({ error: MSG_NO_MIDI })
    return
  }
  const link = managed!
  const error = link.status === 'connected' ? null : link.error ?? (quiet ? null : MSG_NOT_FOUND)
  setXps({ link, status: link.status, error })
}

async function openLink(): Promise<void> {
  if (managed) { await managed.retry(); return }
  const link: ManagedLink = await connectXps()
  link.onStatus(status => setXps({ status, error: status === 'connected' ? null : link.error }))
  managed = link
}

export function useXps(): XpsState & { connect: typeof connect } {
  return { ...useSyncExternalStore(xpsEvents.subscribe, () => xps), connect }
}

export function resetStoreForTests(): void {
  data = null
  xps = INITIAL
  managed = null
  connecting = null
}
