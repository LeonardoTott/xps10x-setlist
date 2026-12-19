import { XpsConnection } from '../../src/midi/connection'

class FakePort {
  sent: number[][] = []
  onmidimessage: ((e: { data: Uint8Array }) => void) | null = null
  state = 'connected'
  constructor(public id: string, public name: string) {}
  send(d: number[]) { this.sent.push(Array.from(d)) }
}
function fakeAccess(names: string[]) {
  const outs = new Map(names.map((n, i) => [`o${i}`, new FakePort(`o${i}`, n)]))
  const ins = new Map(names.map((n, i) => [`i${i}`, new FakePort(`i${i}`, n)]))
  const access = { outputs: outs, inputs: ins, onstatechange: null as null | ((e: unknown) => void) }
  return { access, outs, ins }
}
const REPLY = 'F0 41 10 01 06 09 12 01 00 00 33 00 01 00 02 00 03 00 08 01 00 02 00 04 00 08 00 2F F7'.split(' ').map(h => parseInt(h, 16))

afterEach(() => vi.useRealTimers())

test('escolhe a porta JUNO-D', () => {
  const { access, outs } = fakeAccess(['Outro', 'JUNO-D'])
  const c = new XpsConnection(access as unknown as MIDIAccess)
  expect(c.status).toBe('connected')
  c.send([[0xC0, 1]], 0)
  expect(outs.get('o1')!.sent).toEqual([[0xC0, 1]])
})

test('sem teclado: desconectado', () => {
  const { access } = fakeAccess(['Outro'])
  expect(new XpsConnection(access as unknown as MIDIAccess).status).toBe('disconnected')
})

test('readGroups resolve com a resposta', async () => {
  const { access, ins } = fakeAccess(['JUNO-D'])
  const c = new XpsConnection(access as unknown as MIDIAccess)
  const p = c.readGroups()
  ins.get('i0')!.onmidimessage!({ data: new Uint8Array(REPLY) })
  expect(await p).toEqual([1, 2, 3, 8, 16, 32, 64, 128])
})

test('readGroups devolve null no timeout', async () => {
  vi.useFakeTimers()
  const { access } = fakeAccess(['JUNO-D'])
  const c = new XpsConnection(access as unknown as MIDIAccess)
  const p = c.readGroups(2000)
  vi.advanceTimersByTime(2001)
  expect(await p).toBeNull()
})

test('mensagens recebidas chegam a onMessage', () => {
  const { access, ins } = fakeAccess(['JUNO-D'])
  const c = new XpsConnection(access as unknown as MIDIAccess)
  const got: number[][] = []
  c.onMessage(d => got.push(Array.from(d)))
  ins.get('i0')!.onmidimessage!({ data: new Uint8Array([0x90, 60, 100]) })
  expect(got).toEqual([[0x90, 60, 100]])
})

test('desconexão e reconexão mudam o status', () => {
  const { access, outs, ins } = fakeAccess(['JUNO-D'])
  const c = new XpsConnection(access as unknown as MIDIAccess)
  const seen: string[] = []
  c.onStatus(s => seen.push(s))
  const o = outs.get('o0')!, i = ins.get('i0')!
  outs.delete('o0'); ins.delete('i0')
  access.onstatechange!({})
  outs.set('o0', o); ins.set('i0', i)
  access.onstatechange!({})
  expect(seen).toEqual(['disconnected', 'connected'])
})

test('erros de permissão viram mensagem em português', async () => {
  const { midiErrorMessage } = await import('../../src/midi/connection')
  expect(midiErrorMessage(new DOMException('Permission to use Web MIDI API was not granted.', 'NotAllowedError')))
    .toBe('O Chrome não liberou o acesso ao MIDI. Toque em conectar de novo e permita o acesso aos dispositivos MIDI.')
  expect(midiErrorMessage(new DOMException('x', 'SecurityError')))
    .toBe('O Chrome não liberou o acesso ao MIDI. Toque em conectar de novo e permita o acesso aos dispositivos MIDI.')
  expect(midiErrorMessage(new Error('Este navegador não tem Web MIDI. Use o Chrome.'))).toBe('Este navegador não tem Web MIDI. Use o Chrome.')
})
