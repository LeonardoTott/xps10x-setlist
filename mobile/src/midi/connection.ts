import { requestMIDIAccess, type MIDIAccess, type MIDIInput, type MIDIOutput } from 'react-native-midi-api'
import { keySwGroupsRequest, parseKeySwGroups } from './protocol'

export type ConnStatus = 'disconnected' | 'connected'

/** O que o resto do app usa para falar com o teclado (fácil de simular em teste). */
export interface XpsLink {
  status: ConnStatus
  send(msgs: number[][], gapMs?: number): Promise<void>
  readGroups(timeoutMs?: number): Promise<number[] | null>
  onStatus(cb: (s: ConnStatus) => void): () => void
  /** `time`: quando a mensagem chegou ao aparelho, em ms, sem o atraso do app para atendê-la. */
  onMessage(cb: (data: Uint8Array, time: number) => void): () => void
}

const PORT_NAME = /JUNO-D|XPS/i
const MSG_OPEN_FAILED = 'Não foi possível abrir a porta USB do teclado. Desligue e ligue o cabo e tente de novo.'
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms))

interface Ports { output: MIDIOutput; input: MIDIInput }

/**
 * Conexão USB com o teclado. A biblioteca MIDI ignora em silêncio os erros ao abrir a porta,
 * então as portas são abertas aqui, e o status só vira "connected" depois que as duas abriram.
 */
export class XpsConnection implements XpsLink {
  status: ConnStatus = 'disconnected'
  error: string | null = null
  /** Resolve quando a primeira tentativa de conexão terminou, com ou sem sucesso. */
  readonly ready: Promise<void>
  /** Portas do teclado presentes agora, já abertas ou abrindo. */
  private target: Ports | null = null
  private opening: Promise<void> | null = null
  private statusCbs = new Set<(s: ConnStatus) => void>()
  private msgCbs = new Set<(d: Uint8Array, time: number) => void>()

  constructor(private access: MIDIAccess) {
    access.onstatechange = () => { void this.pickPorts() }
    this.ready = this.pickPorts()
  }

  /** Tenta abrir de novo as portas (ex.: outro app estava usando o teclado). */
  retry(): Promise<void> {
    if (this.status === 'connected') return Promise.resolve()
    if (this.target && this.opening) return this.opening // ainda abrindo: abrir de novo disputaria a porta
    this.target = null
    return this.pickPorts()
  }

  private async pickPorts(): Promise<void> {
    const find = <T extends MIDIInput | MIDIOutput>(ports: ReadonlyMap<string, T>) =>
      Array.from(ports.values()).find(p => PORT_NAME.test(p.name ?? '') && p.state !== 'disconnected')
    const output = find(this.access.outputs)
    const input = find(this.access.inputs)
    if (this.target && this.target.output === output && this.target.input === input) return

    if (this.target) this.target.input.onmidimessage = null
    this.target = null
    this.error = null
    this.setStatus('disconnected')
    if (!output || !input) return

    const ports: Ports = { output, input }
    this.target = ports
    const opening = this.open(ports).finally(() => { if (this.opening === opening) this.opening = null })
    this.opening = opening
    await opening
  }

  private async open(ports: Ports): Promise<void> {
    try {
      // uma de cada vez: abrir as duas juntas abriria o aparelho duas vezes
      await ports.output.open()
      await ports.input.open()
    } catch {
      if (this.target !== ports) return
      this.error = MSG_OPEN_FAILED
      return
    }
    if (this.target !== ports) return // o cabo saiu ou trocou de porta enquanto abria
    ports.input.onmidimessage = e => {
      // a biblioteca preenche timeStamp, mas o tipo Event do React Native não o declara
      const time = (e as { timeStamp?: number }).timeStamp || performance.now()
      this.msgCbs.forEach(cb => cb(e.data, time))
    }
    this.setStatus('connected')
  }

  private setStatus(status: ConnStatus) {
    if (status === this.status) return
    this.status = status
    this.statusCbs.forEach(cb => cb(status))
  }

  async send(msgs: number[][], gapMs = 15): Promise<void> {
    for (let i = 0; i < msgs.length; i++) {
      if (this.status !== 'connected' || !this.target) throw new Error('Teclado desconectado')
      this.target.output.send(msgs[i])
      if (gapMs > 0 && i < msgs.length - 1) await sleep(gapMs)
    }
  }

  readGroups(timeoutMs = 2000): Promise<number[] | null> {
    return new Promise(resolve => {
      let done = false
      const finish = (masks: number[] | null) => {
        if (done) return
        done = true
        clearTimeout(timer)
        off()
        resolve(masks)
      }
      const off = this.onMessage(d => {
        const masks = parseKeySwGroups(d)
        if (masks) finish(masks)
      })
      const timer = setTimeout(() => finish(null), timeoutMs)
      // se o envio falhar, a resposta não virá e o timeout resolve com null
      this.send([keySwGroupsRequest()]).catch(() => {})
    })
  }

  onStatus(cb: (s: ConnStatus) => void) {
    this.statusCbs.add(cb)
    return () => { this.statusCbs.delete(cb) }
  }

  onMessage(cb: (d: Uint8Array, time: number) => void) {
    this.msgCbs.add(cb)
    return () => { this.msgCbs.delete(cb) }
  }
}

export async function connectXps(): Promise<XpsConnection> {
  const connection = new XpsConnection(await requestMIDIAccess({ sysex: true }))
  await connection.ready
  return connection
}
