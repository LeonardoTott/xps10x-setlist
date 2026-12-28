import type { ConnStatus, XpsLink } from '../../src/midi/connection'

export class FakeLink implements XpsLink {
  status: ConnStatus = 'connected'
  sent: number[][] = []
  /** Respostas para as próximas leituras; cada uma pode ser resolvida depois. */
  pendingReads: Array<(m: number[] | null) => void> = []
  autoMasks: number[] | null | undefined = [1, 2, 3, 8, 16, 32, 64, 128]
  private statusCbs: Array<(s: ConnStatus) => void> = []
  private msgCbs: Array<(d: Uint8Array, time: number) => void> = []

  /** Se definido, a próxima chamada de send lança este erro. */
  failNextSend: Error | null = null
  async send(msgs: number[][]) {
    if (this.failNextSend) { const e = this.failNextSend; this.failNextSend = null; throw e }
    this.sent.push(...msgs)
  }
  readGroups(): Promise<number[] | null> {
    if (this.autoMasks !== undefined) return Promise.resolve(this.autoMasks)
    return new Promise(r => this.pendingReads.push(r))
  }
  onStatus(cb: (s: ConnStatus) => void) { this.statusCbs.push(cb); return () => {} }
  onMessage(cb: (d: Uint8Array, time: number) => void) { this.msgCbs.push(cb); return () => {} }
  setStatus(s: ConnStatus) { this.status = s; this.statusCbs.forEach(cb => cb(s)) }
  /** `time`: hora da mensagem no teclado, em ms. */
  receive(d: number[], time = performance.now()) { this.msgCbs.forEach(cb => cb(new Uint8Array(d), time)) }
}
