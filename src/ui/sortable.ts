import { useEffect, useRef, useState } from 'preact/hooks'

/** Move o item de `from` para `to`, deslocando os do meio. */
export function reorder<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/**
 * Para onde o item arrastado vai, dado o centro dele agora e o centro original de cada linha.
 * Passa por uma linha quando o centro do item cruza o centro dela.
 */
export function dropIndex(mids: readonly number[], from: number, center: number): number {
  let to = from
  for (let j = from + 1; j < mids.length; j++) if (center > mids[j]) to = j
  for (let j = from - 1; j >= 0; j--) if (center < mids[j]) to = j
  return to
}

interface Drag { from: number; to: number; dy: number; height: number }

const EDGE = 90         // px da borda (topo, ou acima da barra de abas) onde a página rola sozinha
const BOTTOM_BAR = 90
const SPEED = 12

/**
 * Arrastar e soltar por uma alça, com dedo ou mouse (pointer events: funciona no Chrome do Android,
 * onde o drag and drop do HTML não funciona). A alça também aceita ↑ ↓ pelo teclado.
 */
export function useSortable(count: number, onMove: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<Drag | null>(null)
  const listRef = useRef<HTMLOListElement | null>(null)
  const session = useRef<{ from: number; startY: number; startScroll: number; mids: number[]; height: number; y: number; to: number } | null>(null)
  const frame = useRef(0)

  const stop = () => { cancelAnimationFrame(frame.current); session.current = null; setDrag(null) }
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function update() {
    const s = session.current
    if (!s) return
    const dy = s.y - s.startY + (window.scrollY - s.startScroll)
    const center = s.mids[s.from] + dy
    s.to = dropIndex(s.mids, s.from, center)
    setDrag({ from: s.from, to: s.to, dy, height: s.height })
  }

  // rola a página enquanto o dedo fica parado perto da borda
  function autoScroll() {
    const s = session.current
    if (!s) return
    const bottom = window.innerHeight - BOTTOM_BAR
    const step = s.y < EDGE ? -SPEED : s.y > bottom - EDGE ? SPEED : 0
    if (step) { window.scrollBy(0, step); update() }
    frame.current = requestAnimationFrame(autoScroll)
  }

  function handleProps(i: number) {
    return {
      onPointerDown(e: PointerEvent) {
        if (e.button !== 0 || count < 2) return
        const rows = Array.from(listRef.current?.children ?? []) as HTMLElement[]
        if (!rows[i]) return
        e.preventDefault()
        ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
        const rects = rows.map(r => r.getBoundingClientRect())
        // centros em coordenadas da página, para não mudarem quando a página rola
        const mids = rects.map(r => r.top + window.scrollY + r.height / 2)
        session.current = { from: i, startY: e.clientY, startScroll: window.scrollY, mids, height: rects[i].height, y: e.clientY, to: i }
        setDrag({ from: i, to: i, dy: 0, height: rects[i].height })
        frame.current = requestAnimationFrame(autoScroll)
      },
      onPointerMove(e: PointerEvent) {
        if (!session.current) return
        session.current.y = e.clientY
        update()
      },
      onPointerUp() {
        const s = session.current
        stop()
        if (s && s.to !== s.from) onMove(s.from, s.to)
      },
      onPointerCancel: stop,
      onKeyDown(e: KeyboardEvent) {
        const to = e.key === 'ArrowUp' ? i - 1 : e.key === 'ArrowDown' ? i + 1 : -1
        if (to < 0 || to >= count) return
        e.preventDefault()
        onMove(i, to)
        // mantém o foco na alça da música que foi movida
        requestAnimationFrame(() => (listRef.current?.children[to]?.querySelector('.drag-handle') as HTMLElement | null)?.focus())
      },
    }
  }

  /** Deslocamento de cada linha durante o arraste. */
  function rowStyle(i: number): string | undefined {
    if (!drag) return undefined
    const { from, to, dy, height } = drag
    if (i === from) return `transform: translateY(${dy}px)`
    if (from < to && i > from && i <= to) return `transform: translateY(${-height}px)`
    if (to < from && i >= to && i < from) return `transform: translateY(${height}px)`
    return 'transform: none'
  }

  return { listRef, handleProps, rowStyle, dragging: drag?.from ?? null }
}
