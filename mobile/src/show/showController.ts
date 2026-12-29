import { createFollower, type Follower } from '../auto/follower'
import type { Song } from '../data/model'
import { songPath } from '../data/path'
import type { ConnStatus, XpsLink } from '../midi/connection'
import { createKeyTracker, parseNotes } from '../midi/notes'
import { applyGroupMessages, GROUP_SEND, sceneSelectMessages, type GroupSend } from '../midi/protocol'
import type { PedalAction } from '../pedal/pedal'
import { goToPart, goToSong, isOffPath, positionAt, step, type ShowPosition } from './showState'

/** `none`: o trecho atual não troca sozinho (sem gravação, desligado nele, último trecho ou timbre fora do caminho). */
export interface AutoView { state: 'off' | 'none' | 'following' | 'lost'; progress: number }

export interface ShowView { position: ShowPosition; status: ConnStatus; warning: string | null; busy: boolean; auto: AutoView }

export interface ShowControllerOptions {
  /** Espera depois de trocar a cena antes de ler os groups (o teclado precisa carregar a cena). */
  sceneSettleMs: number
  /** Troca automática de parte ligada ao abrir. */
  auto: boolean
  /** Intervalo e ordem das mensagens ao trocar de group. */
  groupSend: GroupSend
  now: () => number
}

const DEFAULTS: ShowControllerOptions = { sceneSettleMs: 150, auto: false, groupSend: GROUP_SEND, now: Date.now }
/** Pé que desce até 1 s depois da troca automática: é a mesma troca, feita por hábito. O pedal avisa até uns 0,3 s depois. */
const HABIT_MS = 1000 + 300
const MSG_DISCONNECTED = 'Teclado desconectado'
const MSG_NO_REPLY = 'O teclado não respondeu. Confira o cabo e se Rx Exclusive está ON.'
const msgEmptyGroup = (g: number) => `O group ${g} desta cena está vazio.`

/**
 * Mantém o teclado sincronizado com a posição do show.
 * A posição muda na hora; o teclado é atualizado depois, sempre para a posição mais recente.
 */
export class ShowController {
  private position: ShowPosition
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
  private auto: boolean
  private follower: Follower | null = null

  private switchedAt: number | null = null
  private shownAuto: AutoView = { state: 'none', progress: 0 }
  private keys = createKeyTracker({ onAttack: notes => this.handleAttack(notes), onAllUp: () => this.handleAllUp() })

  constructor(
    private link: XpsLink,
    private songs: Song[],
    private sceneChannel: number,
    private onView: (v: ShowView) => void,
    private onGroupMasks: (songId: string, masks: number[]) => void,
    opts: Partial<ShowControllerOptions> = {},
  ) {
    this.opts = { ...DEFAULTS, ...opts }
    this.auto = this.opts.auto
    this.position = positionAt(songs, 0, 0)
    this.unsubscribe.push(
      link.onStatus(s => this.handleStatus(s)),
      link.onMessage((d, time) => { if (!this.disposed) this.keys.receive(parseNotes(d), time) }),
    )
  }

  start(): Promise<void> {
    return this.startAt(positionAt(this.songs, 0, 0))
  }

  /** Abre o show numa posição (ex.: retomar depois de sair sem querer). */
  startAt(pos: ShowPosition): Promise<void> {
    const song = this.songs[pos.songIndex]
    const within = (i: number, length: number) => i >= 0 && i < Math.max(length, 1)
    const valid = song && within(pos.partIndex, song.parts.length) && within(pos.stepIndex, songPath(song).length)
    this.position = valid ? pos : positionAt(this.songs, 0, 0)
    this.loadedSong = null
    this.epoch++
    this.follow()
    this.emit()
    return this.schedule()
  }

  /** Troca de setlist sem sair do show: abre a nova na primeira música. O que ainda ia para o teclado é descartado. */
  open(songs: Song[]): Promise<void> {
    this.songs = songs
    this.switchedAt = null
    return this.start()
  }

  dispatch(a: PedalAction): void {
    const switchedAt = this.switchedAt
    this.switchedAt = null
    if (a === 'nextPart' && switchedAt !== null && this.opts.now() - switchedAt <= HABIT_MS) return
    this.moveTo(step(this.position, a, this.songs))
  }

  /** Liga ou desliga a troca automática. Desligada, continua acompanhando para poder religar no meio da parte. */
  setAuto(on: boolean): void {
    this.auto = on
    this.emit()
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
    return { position: this.position, status: this.link.status, warning: this.warning, busy: this.running !== null, auto: this.autoView() }
  }

  private moveTo(next: ShowPosition, force = false) {
    const sameSong = next.songIndex === this.position.songIndex
    if (!force && sameSong && next.partIndex === this.position.partIndex && next.stepIndex === this.position.stepIndex) return
    this.position = next
    this.switchedAt = null
    this.follow()
    this.emit()
    void this.schedule()
  }

  // ---- Troca automática ----

  /**
   * Começa a acompanhar o trecho atual, se ele troca sozinho. O que já foi tocado, inclusive o acorde ainda
   * apertado, fica no trecho anterior: com o mesmo riff nos dois, contá-lo aqui trocaria cedo demais.
   */
  private follow() {
    this.keys.reset()
    this.follower = null
    const song = this.songs[this.position.songIndex]
    if (!song || isOffPath(this.position, song)) return
    const path = songPath(song)
    const passage = path[this.position.stepIndex]
    if (passage?.autoSwitch && passage.take?.length && this.position.stepIndex < path.length - 1) this.follower = createFollower(passage.take)
  }

  private handleAttack(notes: number[]) {
    this.follower?.hit(notes)
    const auto = this.autoView()
    if (auto.state !== this.shownAuto.state || auto.progress !== this.shownAuto.progress) this.emit()
  }

  private handleAllUp() {
    if (!this.auto || !this.follower?.atEnd || this.link.status !== 'connected') return
    this.moveTo(step(this.position, 'nextPart', this.songs))
    this.switchedAt = this.opts.now()
  }

  private autoView(): AutoView {
    if (!this.auto) return { state: 'off', progress: 0 }
    if (!this.follower) return { state: 'none', progress: 0 }
    return { state: this.follower.state, progress: Math.round(this.follower.progress * 20) / 20 }
  }

  private handleStatus(s: ConnStatus) {
    if (this.disposed) return
    this.epoch++
    if (s === 'disconnected') {
      this.keys.reset() // o "soltar" das teclas apertadas não vai chegar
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
    const view = this.view
    this.shownAuto = view.auto
    this.onView(view)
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
    const { order, gapMs } = this.opts.groupSend
    await this.link.send(applyGroupMessages(mask, order), gapMs)
    if (valid()) this.setWarning(null)
  }

  private setWarning(w: string | null) {
    if (this.warning === w) return
    this.warning = w
    this.emit()
  }
}
