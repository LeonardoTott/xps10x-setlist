import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import { usePageScroll } from './components'
import { IconGrip } from './icons'
import { colors } from './theme'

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

const EDGE = 90 // distância da borda em que a página rola sozinha
const SPEED = 12

interface Session {
  from: number
  to: number
  mids: number[]
  startScroll: number
  translation: number
  fingerY: number
  bounds: { top: number; bottom: number } | null
  frame: number
}

interface SortableProps<T> {
  items: readonly T[]
  idOf: (item: T) => string
  nameOf: (item: T) => string
  onMove: (from: number, to: number) => void
  renderRow: (item: T, index: number) => ReactNode
}

/** Lista que se reordena arrastando pela alça; leitores de tela movem pelas ações da alça. */
export function SortableList<T>(props: SortableProps<T>) {
  const { items, idOf } = props
  const [drag, setDrag] = useState<{ from: number; to: number; height: number } | null>(null)
  const [dy] = useState(() => new Animated.Value(0))
  const layouts = useRef(new Map<string, { y: number; height: number }>())
  const session = useRef<Session | null>(null)
  const scroll = usePageScroll()

  function stop() {
    if (session.current) cancelAnimationFrame(session.current.frame)
    session.current = null
    setDrag(null)
    dy.setValue(0)
  }
  useEffect(() => () => { if (session.current) cancelAnimationFrame(session.current.frame) }, [])

  function update() {
    const s = session.current
    if (!s) return
    const move = s.translation + (scroll?.offset() ?? 0) - s.startScroll
    dy.setValue(move)
    const to = dropIndex(s.mids, s.from, s.mids[s.from] + move)
    if (to === s.to) return
    s.to = to
    setDrag(d => d && { ...d, to })
  }

  // rola a página enquanto o dedo fica parado perto da borda
  function autoScroll() {
    const s = session.current
    if (!s) return
    if (s.bounds) {
      const step = s.fingerY < s.bounds.top + EDGE ? -SPEED : s.fingerY > s.bounds.bottom - EDGE ? SPEED : 0
      if (step) { scroll?.scrollBy(step); update() }
    }
    s.frame = requestAnimationFrame(autoScroll)
  }

  function begin(from: number, fingerY: number) {
    const rows = items.map(it => layouts.current.get(idOf(it)))
    if (items.length < 2 || rows.some(r => !r)) return
    const s: Session = {
      from, to: from, mids: rows.map(r => r!.y + r!.height / 2),
      startScroll: scroll?.offset() ?? 0, translation: 0, fingerY, bounds: null, frame: 0,
    }
    session.current = s
    dy.setValue(0)
    setDrag({ from, to: from, height: rows[from]!.height })
    scroll?.measure((top, bottom) => { s.bounds = { top, bottom } })
    s.frame = requestAnimationFrame(autoScroll)
  }

  const gesture = (id: string, index: number) => Gesture.Pan().runOnJS(true).minDistance(0).withTestId(`drag-${id}`)
    .onStart(e => begin(index, e.absoluteY))
    .onUpdate(e => {
      const s = session.current
      if (!s) return
      s.translation = e.translationY
      s.fingerY = e.absoluteY
      update()
    })
    .onEnd(() => {
      const s = session.current
      stop()
      if (s && s.to !== s.from) props.onMove(s.from, s.to)
    })
    .onFinalize(() => { if (session.current) stop() })

  /** Quanto cada linha sai do lugar para abrir espaço. */
  function shift(i: number): number {
    if (!drag || i === drag.from) return 0
    if (i > drag.from && i <= drag.to) return -drag.height
    if (i < drag.from && i >= drag.to) return drag.height
    return 0
  }

  return (
    <View style={st.list}>
      {items.map((item, i) => {
        const id = idOf(item)
        const dragging = drag?.from === i
        return (
          <Row key={id} testID={`row-${id}`} dragging={dragging} dy={dy} shift={shift(i)} sorting={drag !== null} first={i === 0}
            onLayout={(y, height) => layouts.current.set(id, { y, height })}>
            <GestureDetector gesture={gesture(id, i)}>
              <View accessible accessibilityLabel={`Mover ${props.nameOf(item)}`} style={st.handle}
                accessibilityActions={[{ name: 'up', label: 'Mover para cima' }, { name: 'down', label: 'Mover para baixo' }]}
                onAccessibilityAction={e => {
                  const to = e.nativeEvent.actionName === 'up' ? i - 1 : i + 1
                  if (to >= 0 && to < items.length) props.onMove(i, to)
                }}>
                <IconGrip color={dragging ? colors.led : colors.grafite} />
              </View>
            </GestureDetector>
            {props.renderRow(item, i)}
          </Row>
        )
      })}
    </View>
  )
}

function Row(props: {
  children: ReactNode; testID: string; dragging: boolean; sorting: boolean; first: boolean
  dy: Animated.Value; shift: number; onLayout: (y: number, height: number) => void
}) {
  const [offset] = useState(() => new Animated.Value(0))
  const { shift, sorting } = props
  useEffect(() => {
    // ao soltar, a ordem nova já vem na lista: volta a zero sem animar
    if (!sorting) { offset.setValue(0); return }
    const a = Animated.timing(offset, { toValue: shift, duration: 160, useNativeDriver: false })
    a.start()
    return () => a.stop()
  }, [offset, shift, sorting])
  return (
    <Animated.View testID={props.testID}
      onLayout={e => props.onLayout(e.nativeEvent.layout.y, e.nativeEvent.layout.height)}
      style={[
        st.row, !props.first && !sorting && st.separator, props.dragging && st.dragging,
        { transform: [{ translateY: props.dragging ? props.dy : sorting ? offset : 0 }] },
      ]}>
      {props.children}
    </Animated.View>
  )
}

const st = StyleSheet.create({
  list: { backgroundColor: colors.chassi, borderColor: colors.fresta, borderWidth: 1, borderRadius: 20 },
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: 8, borderTopWidth: 1, borderColor: 'transparent' },
  separator: { borderColor: colors.fresta },
  dragging: { zIndex: 2, elevation: 8, backgroundColor: colors.chassiAlto, borderRadius: 16, outlineWidth: 1, outlineColor: colors.led },
  handle: { width: 52, minHeight: 64, alignItems: 'center', justifyContent: 'center' },
})
