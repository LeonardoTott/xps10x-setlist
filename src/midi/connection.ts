import { keySwGroupsRequest, parseKeySwGroups } from './protocol'

export type ConnStatus = 'disconnected' | 'connected'

/** O que o resto do app usa para falar com o teclado (fácil de simular em teste). */
export interface XpsLink {
  status: ConnStatus
  send(msgs: number[][], gapMs?: number): Promise<void>
  readGroups(timeoutMs?: number): Promise<number[] | null>
  onStatus(cb: (s: ConnStatus) => void): () => void
  onMessage(cb: (data: Uint8Array) => void): () => void
}

const PORT_NAME = /JUNO-D|XPS/i
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

export class XpsConnection implements XpsLink {
  status: ConnStatus = 'disconnected'
  private output: MIDIOutput | null = null
  private input: MIDIInput | null = null
  private statusCbs = new Set<(s: ConnStatus) => void>()
  private msgCbs = new Set<(d: Uint8Array) => void>()

  constructor(private access: MIDIAccess) {
    this.pickPorts()
    access.onstatechange = () => this.pickPorts()
  }

  private pickPorts() {
    const find = <T extends MIDIPort>(ports: Map<string, T> | ReadonlyMap<string, T>) =>
      Array.from(ports.values()).find(p => PORT_NAME.test(p.name ?? '') && p.state !== 'disconnected') ?? null
    const output = find(this.access.outputs as unknown as Map<string, MIDIOutput>)
    const input = find(this.access.inputs as unknown as Map<string, MIDIInput>)
    if (this.input && this.input !== input) this.input.onmidimessage = null
    this.output = output
    this.input = input
    if (input) input.onmidimessage = e => { if (e.data) this.msgCbs.forEach(cb => cb(e.data!)) }
    const status: ConnStatus = output && input ? 'connected' : 'disconnected'
    if (status !== this.status) {
      this.status = status
      this.statusCbs.forEach(cb => cb(status))
    }
  }

  async send(msgs: number[][], gapMs = 15): Promise<void> {
    for (let i = 0; i < msgs.length; i++) {
      if (!this.output) throw new Error('Teclado desconectado')
      this.output.send(msgs[i])
      if (gapMs > 0 && i < msgs.length - 1) await sleep(gapMs)
    }
  }

  readGroups(timeoutMs = 2000): Promise<number[] | null> {
    return new Promise(resolve => {
      let done = false
      const off = this.onMessage(d => {
        const masks = parseKeySwGroups(d)
        if (!masks || done) return
        done = true
        clearTimeout(timer)
        off()
        resolve(masks)
      })
      const timer = setTimeout(() => {
        if (done) return
        done = true
        off()
        resolve(null)
      }, timeoutMs)
      try {
        this.output?.send(keySwGroupsRequest())
      } catch {
        // a resposta não virá; o timeout resolve com null
      }
    })
  }

  onStatus(cb: (s: ConnStatus) => void) {
    this.statusCbs.add(cb)
    return () => { this.statusCbs.delete(cb) }
  }

  onMessage(cb: (d: Uint8Array) => void) {
    this.msgCbs.add(cb)
    return () => { this.msgCbs.delete(cb) }
  }
}

export async function connectXps(): Promise<XpsConnection> {
  if (!navigator.requestMIDIAccess) throw new Error('Este navegador não tem Web MIDI. Use o Chrome.')
  const access = await navigator.requestMIDIAccess({ sysex: true })
  return new XpsConnection(access)
}

/** Explica em português por que a conexão MIDI falhou. */
export function midiErrorMessage(e: unknown): string {
  if (e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError')) {
    return 'O Chrome não liberou o acesso ao MIDI. Toque em conectar de novo e permita o acesso aos dispositivos MIDI.'
  }
  return e instanceof Error ? e.message : String(e)
}
