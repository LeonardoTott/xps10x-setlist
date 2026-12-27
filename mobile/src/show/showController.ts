import type { Song } from '../data/model'
import type { ConnStatus, XpsLink } from '../midi/connection'
import { applyGroupMessages, sceneSelectMessages } from '../midi/protocol'
import type { PedalAction } from '../pedal/pedal'
import { goToPart, goToSong, step, type ShowPosition } from './showState'

export interface ShowView { position: ShowPosition; status: ConnStatus; warning: string | null; busy: boolean }

export interface ShowControllerOptions {
  /** Espera depois de trocar a cena antes de ler os groups (o teclado precisa carregar a cena). */
  sceneSettleMs: number
}

const DEFAULTS: ShowControllerOptions = { sceneSettleMs: 150 }
const MSG_DISCONNECTED = 'Teclado desconectado'
const MSG_NO_REPLY = 'O teclado não respondeu. Confira o cabo e se Rx Exclusive está ON.'
const msgEmptyGroup = (g: number) => `O group ${g} desta cena está vazio.`

/**
 * Mantém o teclado sincronizado com a posição do show.
 * A posição muda na hora; o teclado é atualizado depois, sempre para a posição mais recente.
 */
export class ShowController {
  private position: ShowPosition = { songIndex: 0, partIndex: 0 }
  private warning: string | null = null
  private loadedSong: number | null = null
  private masks: number[] | null = null
  private readCache = new Map<string, number[]>()
  private dirty = false
  private running: Promise<void> | null = null
  private unsubscribe: Array<() => void> = []
  /** Muda a cada queda/reconexão ou pedido de reenvio: sincronizações antigas são descartadas. */
  private epoch = 0
  private disposed = false
  private opts: ShowControllerOptions

  constructor(
    private link: XpsLink,
    private songs: Song[],
    private sceneChannel: number,
    private onView: (v: ShowView) => void,
    private onGroupMasks: (songId: string, masks: number[]) => void,
    opts: Partial<ShowControllerOptions> = {},
  ) {
    this.opts = { ...DEFAULTS, ...opts }
    this.unsubscribe.push(link.onStatus(s => this.handleStatus(s)))
  }

  start(): Promise<void> {
    return this.startAt({ songIndex: 0, partIndex: 0 })
  }

  /** Abre o show numa posição (ex.: retomar depois de sair sem querer). */
  startAt(pos: ShowPosition): Promise<void> {
    const song = this.songs[pos.songIndex]
    this.position = song && pos.partIndex >= 0 && pos.partIndex < Math.max(song.parts.length, 1) ? pos : { songIndex: 0, partIndex: 0 }
    this.loadedSong = null
    this.epoch++
    this.emit()
    return this.schedule()
  }

  dispatch(a: PedalAction): void {
    this.moveTo(step(this.position, a, this.songs))
  }

  tapPart(index: number): void {
    this.moveTo(goToPart(this.position, index, this.songs))
  }

  tapSong(index: number): void {
    const next = goToSong(this.position, index, this.songs)
    if (next.songIndex === this.position.songIndex) { this.loadedSong = null; this.epoch++ } // reenvia a cena ao tocar na atual
    this.moveTo(next, true)
  }

  /** Resolve quando o teclado terminou de acompanhar a posição atual. */
  whenIdle(): Promise<void> {
    return this.running ?? Promise.resolve()
  }

  dispose(): void {
    this.disposed = true
    this.dirty = false
    this.unsubscribe.forEach(f => f())
    this.unsubscribe = []
  }

  get view(): ShowView {
    return { position: this.position, status: this.link.status, warning: this.warning, busy: this.running !== null }
  }

  private moveTo(next: ShowPosition, force = false) {
    if (!force && next.songIndex === this.position.songIndex && next.partIndex === this.position.partIndex) return
    this.position = next
    this.emit()
    void this.schedule()
  }

  private handleStatus(s: ConnStatus) {
    if (this.disposed) return
    this.epoch++
    if (s === 'disconnected') {
      this.loadedSong = null
      this.warning = MSG_DISCONNECTED
      this.emit()
    } else {
      this.warning = null
      this.emit()
      void this.schedule()
    }
  }

  private emit() {
    this.onView(this.view)
  }

  private schedule(): Promise<void> {
    this.dirty = true
    if (!this.running) {
      this.running = (async () => {
        try {
          while (this.dirty && !this.disposed) {
            this.dirty = false
            try {
              await this.syncOnce()
            } catch {
              // envio falhou (cabo caiu): a cena será reenviada quando a conexão voltar
              this.loadedSong = null
            }
          }
        } finally {
          this.running = null
          this.emit()
        }
      })()
      this.emit()
    }
    return this.running
  }

  private async syncOnce() {
    const pos = this.position
    const song = this.songs[pos.songIndex]
    if (!song || this.link.status !== 'connected') return
    const epoch = this.epoch
    /** A sincronização ainda vale? (sem queda, sem saída do show, mesma música) */
    const valid = () => !this.disposed && this.epoch === epoch && this.position.songIndex === pos.songIndex

    if (this.loadedSong !== pos.songIndex) {
      this.loadedSong = null
      await this.link.send(sceneSelectMessages(this.sceneChannel, song.scene))
      if (!valid()) return // mudou de música, caiu o cabo ou saiu do show: a próxima volta resolve
      if (song.parts.length === 0) { this.loadedSong = pos.songIndex; this.masks = null; this.setWarning(null); return }
      if (this.opts.sceneSettleMs > 0) await new Promise(r => setTimeout(r, this.opts.sceneSettleMs))
      if (!valid()) return
      const read = await this.link.readGroups()
      if (!valid()) return
      if (read) {
        this.readCache.set(song.id, read)
        this.onGroupMasks(song.id, read)
      }
      this.masks = read ?? this.readCache.get(song.id) ?? song.groupMasks ?? null
      this.loadedSong = pos.songIndex
      if (!this.masks) { this.setWarning(MSG_NO_REPLY); return }
    }

    if (!valid()) return
    const part = song.parts[this.position.partIndex]
    if (!part || !this.masks) return
    const mask = this.masks[part.group - 1]
    if (!mask) { this.setWarning(msgEmptyGroup(part.group)); return }
    await this.link.send(applyGroupMessages(mask))
    if (valid()) this.setWarning(null)
  }

  private setWarning(w: string | null) {
    if (this.warning === w) return
    this.warning = w
    this.emit()
  }
}
