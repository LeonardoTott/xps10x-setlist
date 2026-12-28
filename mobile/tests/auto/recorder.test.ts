import { createRecorder, type Recorder } from '../../src/auto/recorder'

const PIANO = 0, CORDAS = 1, SOLO = 2
const seen = (r: Recorder) => r.passages.map(p => [p.partIndex, p.notes.flat()])

test('grava idas e voltas, na ordem', () => {
  const r = createRecorder({ start: PIANO })
  r.add([60]); r.goTo(CORDAS)
  r.add([62]); r.goTo(PIANO)
  r.add([64]); r.goTo(SOLO)
  r.add([65]); r.goTo(PIANO)
  expect(seen(r)).toEqual([[PIANO, [60]], [CORDAS, [62]], [PIANO, [64]], [SOLO, [65]], [PIANO, []]])
})

test('passar por um timbre sem tocar não conta', () => {
  const r = createRecorder({ start: PIANO })
  r.goTo(CORDAS); r.goTo(SOLO); r.add([60])
  r.goTo(CORDAS); r.goTo(PIANO)
  expect(seen(r)).toEqual([[SOLO, [60]], [PIANO, []]])
})

test('pisar sem querer e voltar antes de tocar continua o mesmo trecho', () => {
  const r = createRecorder({ start: PIANO })
  r.add([60]); r.goTo(CORDAS); r.goTo(PIANO); r.add([62])
  expect(seen(r)).toEqual([[PIANO, [60, 62]]])
})

test('refazer apaga as notas do trecho atual', () => {
  const r = createRecorder({ start: PIANO })
  r.add([60]); r.goTo(CORDAS); r.add([62])
  expect(r.redo()).toBe(CORDAS)
  expect(seen(r)).toEqual([[PIANO, [60]], [CORDAS, []]])
})

test('refazer sem notas volta ao trecho anterior e o apaga', () => {
  const r = createRecorder({ start: PIANO })
  r.add([59]); r.goTo(SOLO); r.add([60]); r.goTo(CORDAS)
  expect(r.redo()).toBe(SOLO)
  expect(seen(r)).toEqual([[PIANO, [59]], [SOLO, []]])
})

test('refazer sem nada gravado não faz nada', () => {
  const r = createRecorder({ start: PIANO })
  expect(r.redo()).toBe(PIANO)
  expect(seen(r)).toEqual([[PIANO, []]])
})

test('resetar volta ao começo', () => {
  const r = createRecorder({ start: CORDAS })
  r.add([60]); r.goTo(SOLO); r.add([62]); r.reset()
  expect(seen(r)).toEqual([[CORDAS, []]])
})

describe('regravar um trecho só', () => {
  const start = () => createRecorder({ start: CORDAS, only: true })

  test('termina na troca: o que se toca depois não entra, nem voltando', () => {
    const r = start()
    r.add([60]); r.goTo(SOLO); r.add([62]); r.goTo(CORDAS); r.add([64])
    expect(seen(r)).toEqual([[CORDAS, [60]], [SOLO, []]])
  })
  test('pisar sem querer e voltar antes de tocar continua gravando', () => {
    const r = start()
    r.add([60]); r.goTo(SOLO); r.goTo(CORDAS); r.add([62])
    expect(seen(r)).toEqual([[CORDAS, [60, 62]]])
  })
  test('passear por outros timbres antes de tocar não grava neles', () => {
    const r = start()
    r.goTo(SOLO); r.add([50]); r.goTo(CORDAS); r.add([60]); r.goTo(PIANO)
    expect(seen(r)).toEqual([[CORDAS, [60]], [PIANO, []]])
  })
  test('resetar permite gravar de novo', () => {
    const r = start()
    r.add([60]); r.goTo(SOLO); r.add([62]); r.reset(); r.add([64])
    expect(seen(r)).toEqual([[CORDAS, [64]]])
  })
})
