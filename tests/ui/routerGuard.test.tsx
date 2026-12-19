import { render, waitFor } from '@testing-library/preact'
import { setLeaveGuard, useRoute, type Route } from '../../src/ui/router'

let seen: Route | null = null
function Probe() { seen = useRoute(); return null }
const settle = () => new Promise(r => setTimeout(r, 30))

beforeEach(async () => { location.hash = '#/show/s1'; await settle() })

test('guarda recusa a saída: rota e endereço continuam no show', async () => {
  render(<Probe />)
  const release = setLeaveGuard(() => false)
  location.hash = '#/setlist/s1'
  await settle()
  expect(seen).toEqual({ name: 'show', setlistId: 's1' })
  expect(location.hash).toBe('#/show/s1')
  release()
})

test('guarda aceita a saída: rota muda', async () => {
  render(<Probe />)
  const release = setLeaveGuard(() => true)
  location.hash = '#/setlist/s1'
  await waitFor(() => expect(seen).toEqual({ name: 'setlist', id: 's1' }))
  release()
})

test('guarda que pergunta depois: espera a resposta e só então muda', async () => {
  render(<Probe />)
  let answer!: (ok: boolean) => void
  const release = setLeaveGuard(() => new Promise<boolean>(r => { answer = r }))
  location.hash = '#/setlist/s1'
  await settle()
  expect(seen).toEqual({ name: 'show', setlistId: 's1' })
  expect(location.hash).toBe('#/show/s1')
  answer(true)
  await waitFor(() => expect(seen).toEqual({ name: 'setlist', id: 's1' }))
  expect(location.hash).toBe('#/setlist/s1')
  release()
})

test('guarda que pergunta depois e recusa: continua no show', async () => {
  render(<Probe />)
  let answer!: (ok: boolean) => void
  const release = setLeaveGuard(() => new Promise<boolean>(r => { answer = r }))
  location.hash = '#/setlist/s1'
  await settle()
  answer(false)
  await settle()
  expect(seen).toEqual({ name: 'show', setlistId: 's1' })
  expect(location.hash).toBe('#/show/s1')
  release()
})
