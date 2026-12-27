import { NativeModule, requireNativeModule } from 'expo'

export interface PedalKeyEvent {
  key: 'ArrowLeft' | 'ArrowRight'
  /** 'cancel': o "soltar" não vai chegar (a janela perdeu o foco); a pisada deve ser descartada. */
  action: 'down' | 'up' | 'cancel'
  /** Repetição automática do Android enquanto a tecla está pressionada. */
  repeat: boolean
  /** Momento da tecla em ms, no mesmo relógio de now(). */
  time: number
}

declare class PedalKeysModule extends NativeModule<{ onPedalKey: (e: PedalKeyEvent) => void }> {
  /** Passa a capturar as setas ← → antes da tela. */
  start(): void
  stop(): void
  now(): number
}

export const PedalKeys = requireNativeModule<PedalKeysModule>('PedalKeys')
