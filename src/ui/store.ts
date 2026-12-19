// Estado global simples: dados do app e conexão com o teclado.
import { useEffect, useState } from 'preact/hooks'
import type { AppData } from '../data/model'
import { loadData, saveData } from '../data/storage'
import { connectXps, type ConnStatus, type XpsLink } from '../midi/connection'

let data: AppData | null = null
const dataListeners = new Set<() => void>()

/** Carrega os dados (ou usa `initial`) antes de desenhar o app. */
export async function initStore(initial?: AppData): Promise<void> {
  data = initial ?? (await loadData())
  dataListeners.forEach(l => l())
}

export function getData(): AppData {
  if (!data) throw new Error('initStore() não foi chamado')
  return data
}

export function setData(next: AppData): Promise<void> {
  data = next
  dataListeners.forEach(l => l())
  return saveData(next)
}

/** Altera os dados a partir da versão mais recente (evita perder cliques rápidos). */
export function updateData(f: (d: AppData) => AppData): Promise<void> {
  return setData(f(getData()))
}

export function useAppData(): [AppData, (d: AppData) => Promise<void>] {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force(n => n + 1)
    dataListeners.add(l)
    return () => { dataListeners.delete(l) }
  }, [])
  return [getData(), setData]
}

// ---- Conexão ----

interface XpsState { link: XpsLink | null; status: ConnStatus; error: string | null }
let xps: XpsState = { link: null, status: 'disconnected', error: null }
const xpsListeners = new Set<() => void>()
const setXps = (patch: Partial<XpsState>) => { xps = { ...xps, ...patch }; xpsListeners.forEach(l => l()) }

export async function connect(): Promise<void> {
  if (xps.link) return
  try {
    const link = await connectXps()
    link.onStatus(status => setXps(status === 'connected' ? { status, error: null } : { status }))
    setXps({ link, status: link.status, error: link.status === 'connected' ? null : 'Teclado não encontrado. Confira o cabo USB e se o USB Driver está em GENERIC.' })
  } catch (e) {
    setXps({ error: e instanceof Error ? e.message : String(e) })
  }
}

export function useXps(): XpsState & { connect: () => Promise<void> } {
  const [, force] = useState(0)
  useEffect(() => {
    const l = () => force(n => n + 1)
    xpsListeners.add(l)
    return () => { xpsListeners.delete(l) }
  }, [])
  return { ...xps, connect }
}
