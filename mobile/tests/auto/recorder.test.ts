import { createRecorder } from '../../src/auto/recorder'

test('avançar encerra a parte; a última e a que está em andamento não contam', () => {
  const r = createRecorder({ start: 0, last: 2 })
  r.add([60]); r.goTo(1); r.add([62]); r.add([64])
  expect(r.count).toBe(2)
  expect([...r.takes()]).toEqual([[0, [[60]]]])
  r.goTo(2); r.add([65])
  expect([...r.takes()]).toEqual([[0, [[60]]], [1, [[62], [64]]]])
})
test('voltar apaga a parte e recomeça', () => {
  const r = createRecorder({ start: 0, last: 2 })
  r.add([60]); r.goTo(1); r.add([62]); r.goTo(0)
  expect(r.takes().size).toBe(0)
  r.add([61]); r.goTo(1)
  expect(r.takes().get(0)).toEqual([[61]])
})
test('parte sem notas não substitui nada', () => {
  const r = createRecorder({ start: 0, last: 2 })
  r.goTo(1)
  expect(r.takes().size).toBe(0)
})
test('only grava só a parte pedida', () => {
  const r = createRecorder({ start: 1, last: 3, only: true })
  r.add([60]); r.goTo(2); r.add([62]); r.goTo(3)
  expect([...r.takes()]).toEqual([[1, [[60]]]])
})
