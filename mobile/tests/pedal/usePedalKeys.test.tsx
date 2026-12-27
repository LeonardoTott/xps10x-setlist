import { act, renderHook } from '@testing-library/react-native'
import type { PedalAction } from '../../src/pedal/pedal'
import { usePedalKeys } from '../../src/pedal/usePedalKeys'

type Key = 'ArrowLeft' | 'ArrowRight'
const mockNative = {
  listeners: new Set<(e: object) => void>(),
  start: jest.fn(),
  stop: jest.fn(),
  now: () => Date.now(),
  addListener(_: string, cb: (e: object) => void) {
    mockNative.listeners.add(cb)
    return { remove: () => { mockNative.listeners.delete(cb) } }
  },
}
jest.mock('../../modules/pedal-keys', () => ({ get PedalKeys() { return mockNative } }))

const emit = (key: Key, action: 'down' | 'up' | 'cancel', repeat = false) =>
  act(async () => { mockNative.listeners.forEach(l => l({ key, action, repeat, time: Date.now() })) })
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms) })

async function setup(enabled = true) {
  const actions: PedalAction[] = []
  const hook = await renderHook(
    (p: { enabled: boolean }) => usePedalKeys({ holdMs: 700, repeatGapMs: 120, enabled: p.enabled }, a => actions.push(a)),
    { initialProps: { enabled } },
  )
  return { actions, ...hook }
}

beforeEach(() => { jest.useFakeTimers(); jest.clearAllMocks(); mockNative.listeners.clear() })
afterEach(() => jest.useRealTimers())

test('toque no direito avança uma parte; no esquerdo, volta', async () => {
  const { actions } = await setup()
  await emit('ArrowRight', 'down'); await wait(80); await emit('ArrowRight', 'up'); await wait(300)
  await emit('ArrowLeft', 'down'); await wait(80); await emit('ArrowLeft', 'up'); await wait(300)
  expect(actions).toEqual(['nextPart', 'prevPart'])
})

test('segurar troca de música uma única vez', async () => {
  const { actions } = await setup()
  await emit('ArrowRight', 'down')
  for (let i = 0; i < 30; i++) { await wait(50); await emit('ArrowRight', 'down', true) }
  await emit('ArrowRight', 'up'); await wait(500)
  expect(actions).toEqual(['nextSong'])
})

test('Continue Sending em pares apertar/soltar também conta como segurar', async () => {
  const { actions } = await setup()
  for (let i = 0; i < 20; i++) { await emit('ArrowRight', 'down'); await wait(25); await emit('ArrowRight', 'up'); await wait(25) }
  await wait(500)
  expect(actions).toEqual(['nextSong'])
})

test('desligar com o pedal pressionado descarta a pisada', async () => {
  const { actions, rerender } = await setup()
  await emit('ArrowRight', 'down'); await wait(100)
  await rerender({ enabled: false })
  await wait(2000)
  await rerender({ enabled: true })
  await wait(2000)
  expect(actions).toEqual([])
})

test('janela perde o foco com o pedal pressionado: descarta, e a repetição que sobra não vira pisada nova', async () => {
  const { actions } = await setup()
  await emit('ArrowRight', 'down'); await wait(100)
  await emit('ArrowRight', 'cancel')
  for (let i = 0; i < 20; i++) { await wait(50); await emit('ArrowRight', 'down', true) }
  await emit('ArrowRight', 'up'); await wait(500)
  expect(actions).toEqual([])
  await emit('ArrowRight', 'down'); await wait(80); await emit('ArrowRight', 'up'); await wait(300)
  expect(actions).toEqual(['nextPart'])
})

test('liga a captura só enquanto está ativo', async () => {
  const { rerender, unmount } = await setup(false)
  expect(mockNative.start).not.toHaveBeenCalled()
  await rerender({ enabled: true })
  expect(mockNative.start).toHaveBeenCalledTimes(1)
  await unmount()
  expect(mockNative.stop).toHaveBeenCalledTimes(1)
  expect(mockNative.listeners.size).toBe(0)
})
