import { createPedalInterpreter, DEFAULT_PEDAL, type PedalAction } from '../../src/pedal/pedal'

const opts = { holdMs: 700, repeatGapMs: 120 }

function setup(o = opts) {
  const out: PedalAction[] = []
  const p = createPedalInterpreter(o, a => out.push(a))
  return { p, out }
}

function holdWithRepeat(p: ReturnType<typeof setup>['p'], key: string, start: number, end: number) {
  p.keyDown(key, start, false)
  for (let t = start + 50; t < end; t += 50) { p.keyDown(key, t, true); p.tick(t) }
  p.keyUp(key, end)
}

test('padrões', () => expect(DEFAULT_PEDAL).toEqual({ holdMs: 700, repeatGapMs: 120 }))

test('toque direito → nextPart', () => {
  const { p, out } = setup()
  p.keyDown('ArrowRight', 0, false); p.keyUp('ArrowRight', 80); p.tick(300)
  expect(out).toEqual(['nextPart'])
})

test('toque esquerdo → prevPart', () => {
  const { p, out } = setup()
  p.keyDown('ArrowLeft', 0, false); p.keyUp('ArrowLeft', 80); p.tick(300)
  expect(out).toEqual(['prevPart'])
})

test('toque só é decidido depois do intervalo de repetição', () => {
  const { p, out } = setup()
  p.keyDown('ArrowRight', 0, false); p.keyUp('ArrowRight', 80); p.tick(150)
  expect(out).toEqual([])
  p.tick(201)
  expect(out).toEqual(['nextPart'])
})

test('segurar com repeat → nextSong uma vez', () => {
  const { p, out } = setup()
  holdWithRepeat(p, 'ArrowRight', 0, 1500); p.tick(2000)
  expect(out).toEqual(['nextSong'])
})

test('segurar esquerdo → prevSong', () => {
  const { p, out } = setup()
  holdWithRepeat(p, 'ArrowLeft', 0, 1500); p.tick(2000)
  expect(out).toEqual(['prevSong'])
})

test('segurar com pares down/up (Continue Sending) → nextSong uma vez', () => {
  const { p, out } = setup()
  for (let t = 0; t <= 1500; t += 60) { p.keyDown('ArrowRight', t, false); p.keyUp('ArrowRight', t + 20); p.tick(t + 20) }
  p.tick(2000)
  expect(out).toEqual(['nextSong'])
})

test('segurar dispara no limiar, não no soltar', () => {
  const { p, out } = setup()
  p.keyDown('ArrowRight', 0, false)
  for (let t = 50; t <= 750; t += 50) p.keyDown('ArrowRight', t, true)
  p.tick(750)
  expect(out).toEqual(['nextSong'])
})

test('dois toques separados → dois nextPart', () => {
  const { p, out } = setup()
  p.keyDown('ArrowRight', 0, false); p.keyUp('ArrowRight', 80); p.tick(300)
  p.keyDown('ArrowRight', 600, false); p.keyUp('ArrowRight', 680); p.tick(900)
  expect(out).toEqual(['nextPart', 'nextPart'])
})

test('outras teclas são ignoradas', () => {
  const { p, out } = setup()
  p.keyDown('a', 0, false); p.keyUp('a', 80); p.tick(1000)
  expect(out).toEqual([])
})

test('repeatGapMs 0: toque emite no keyUp', () => {
  const { p, out } = setup({ holdMs: 700, repeatGapMs: 0 })
  p.keyDown('ArrowRight', 0, false); p.keyUp('ArrowRight', 80)
  expect(out).toEqual(['nextPart'])
})
