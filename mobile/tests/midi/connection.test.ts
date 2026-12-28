import type { MIDIAccess } from 'react-native-midi-api'
import { XpsConnection, type ConnStatus } from '../../src/midi/connection'

jest.mock('react-native-midi-api', () => ({ requestMIDIAccess: jest.fn() }))

const OPEN_ERROR = 'Não foi possível abrir a porta USB do teclado. Desligue e ligue o cabo e tente de novo.'
const REPLY = 'F0 41 10 01 06 09 12 01 00 00 33 00 01 00 02 00 03 00 08 01 00 02 00 04 00 08 00 2F F7'.split(' ').map(h => parseInt(h, 16))

class FakePort {
  sent: number[][] = []
  onmidimessage: ((e: { data: Uint8Array; timeStamp?: number }) => void) | null = null
  state = 'connected'
  opens = 0
  /** O que open() devolve; padrão: abre na hora. */
  openResult: () => Promise<void> = () => Promise.resolve()
  constructor(public id: string, public name: string) {}
  open() { this.opens++; return this.openResult() }
  send(d: number[]) { this.sent.push(Array.from(d)) }
}

function fakeAccess(names: string[]) {
  const outputs = new Map(names.map((n, i) => [`o${i}`, new FakePort(`o${i}`, n)]))
  const inputs = new Map(names.map((n, i) => [`i${i}`, new FakePort(`i${i}`, n)]))
  const access = { outputs, inputs, onstatechange: null as null | ((e: unknown) => void) }
  return { access, outputs, inputs, connect: () => new XpsConnection(access as unknown as MIDIAccess) }
}

function deferred() {
  let resolve!: () => void
  let reject!: (e: Error) => void
  const promise = new Promise<void>((a, b) => { resolve = a; reject = b })
  return { promise, resolve, reject }
}
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve() }

afterEach(() => jest.useRealTimers())

test('escolhe e abre a porta JUNO-D', async () => {
  const f = fakeAccess(['Outro', 'Roland JUNO-D'])
  const c = f.connect()
  await c.ready
  expect(c.status).toBe('connected')
  expect(c.error).toBeNull()
  await c.send([[0xC0, 1]], 0)
  expect(f.outputs.get('o1')!.sent).toEqual([[0xC0, 1]])
  expect(f.outputs.get('o0')!.opens).toBe(0)
})

test('sem teclado: desconectado e sem erro de porta', async () => {
  const c = fakeAccess(['Outro']).connect()
  await c.ready
  expect(c.status).toBe('disconnected')
  expect(c.error).toBeNull()
})

test('só fica conectado depois que a porta abre', async () => {
  const f = fakeAccess(['JUNO-D'])
  const d = deferred()
  f.outputs.get('o0')!.openResult = () => d.promise
  const c = f.connect()
  await flush()
  expect(c.status).toBe('disconnected')
  d.resolve()
  await c.ready
  expect(c.status).toBe('connected')
})

test.each(['outputs', 'inputs'] as const)('porta que não abre (%s): desconectado, com mensagem', async side => {
  const f = fakeAccess(['JUNO-D'])
  Array.from(f[side].values())[0].openResult = () => Promise.reject(new Error('Failed to open MIDI port'))
  const c = f.connect()
  await c.ready
  expect(c.status).toBe('disconnected')
  expect(c.error).toBe(OPEN_ERROR)
  await expect(c.send([[0xC0, 1]])).rejects.toThrow('Teclado desconectado')
})

test('retry() tenta abrir de novo e limpa o erro', async () => {
  const f = fakeAccess(['JUNO-D'])
  const out = f.outputs.get('o0')!
  out.openResult = () => Promise.reject(new Error('ocupada'))
  const c = f.connect()
  await c.ready
  out.openResult = () => Promise.resolve()
  await c.retry()
  expect(c.status).toBe('connected')
  expect(c.error).toBeNull()
})

test('retry() com a porta ainda abrindo espera, sem abrir de novo', async () => {
  const f = fakeAccess(['JUNO-D'])
  const d = deferred()
  f.outputs.get('o0')!.openResult = () => d.promise
  const c = f.connect()
  const again = c.retry()
  await flush()
  d.resolve()
  await again
  expect(c.status).toBe('connected')
  expect(f.outputs.get('o0')!.opens).toBe(1)
})

test('cabo sai enquanto a porta está abrindo: continua desconectado', async () => {
  const f = fakeAccess(['JUNO-D'])
  const d = deferred()
  f.outputs.get('o0')!.openResult = () => d.promise
  const c = f.connect()
  const seen: ConnStatus[] = []
  c.onStatus(s => seen.push(s))
  f.outputs.clear(); f.inputs.clear()
  f.access.onstatechange!({})
  d.resolve()
  await flush()
  expect(c.status).toBe('disconnected')
  expect(seen).toEqual([])
})

test('cabo sai e volta como porta nova: reconecta e envia para a nova', async () => {
  const f = fakeAccess(['JUNO-D'])
  const c = f.connect()
  await c.ready
  const seen: ConnStatus[] = []
  c.onStatus(s => seen.push(s))
  const oldOut = f.outputs.get('o0')!
  const oldIn = f.inputs.get('i0')!
  f.outputs.clear(); f.inputs.clear()
  f.access.onstatechange!({})
  // o Android avisa uma vez por porta: primeiro só a saída existe
  const newOut = new FakePort('o9', 'JUNO-D')
  f.outputs.set('o9', newOut)
  f.access.onstatechange!({})
  f.inputs.set('i9', new FakePort('i9', 'JUNO-D'))
  f.access.onstatechange!({})
  await flush()
  expect(seen).toEqual(['disconnected', 'connected'])
  expect(oldIn.onmidimessage).toBeNull()
  await c.send([[0xC0, 2]], 0)
  expect(newOut.sent).toEqual([[0xC0, 2]])
  expect(oldOut.sent).toEqual([])
})

test('outro aparelho USB entra: a conexão do teclado não pisca', async () => {
  const f = fakeAccess(['JUNO-D'])
  const c = f.connect()
  await c.ready
  const seen: ConnStatus[] = []
  c.onStatus(s => seen.push(s))
  f.outputs.set('o5', new FakePort('o5', 'Outro'))
  f.access.onstatechange!({})
  await flush()
  expect(seen).toEqual([])
  expect(f.outputs.get('o0')!.opens).toBe(1)
})

test('readGroups resolve com a resposta', async () => {
  const f = fakeAccess(['JUNO-D'])
  const c = f.connect()
  await c.ready
  const p = c.readGroups()
  f.inputs.get('i0')!.onmidimessage!({ data: new Uint8Array(REPLY) })
  expect(await p).toEqual([1, 2, 3, 8, 16, 32, 64, 128])
})

test('readGroups devolve null no timeout', async () => {
  const f = fakeAccess(['JUNO-D'])
  const c = f.connect()
  await c.ready
  jest.useFakeTimers()
  const p = c.readGroups(2000)
  jest.advanceTimersByTime(2001)
  expect(await p).toBeNull()
})

test('mensagens recebidas chegam a onMessage', async () => {
  const f = fakeAccess(['JUNO-D'])
  const c = f.connect()
  await c.ready
  const got: number[][] = []
  c.onMessage(d => got.push(Array.from(d)))
  f.inputs.get('i0')!.onmidimessage!({ data: new Uint8Array([0x90, 60, 100]) })
  expect(got).toEqual([[0x90, 60, 100]])
})

test('repassa a mensagem com a hora em que ela chegou ao aparelho', async () => {
  const f = fakeAccess(['JUNO-D'])
  const c = f.connect()
  await c.ready
  const got: Array<[number[], number]> = []
  c.onMessage((d, time) => got.push([Array.from(d), time]))
  f.inputs.get('i0')!.onmidimessage!({ data: new Uint8Array([0x90, 60, 100]), timeStamp: 1234.5 })
  f.inputs.get('i0')!.onmidimessage!({ data: new Uint8Array([0x80, 60, 0]) }) // sem hora: usa a de agora
  expect(got[0]).toEqual([[0x90, 60, 100], 1234.5])
  expect(got[1][1]).toBeGreaterThan(0)
})
