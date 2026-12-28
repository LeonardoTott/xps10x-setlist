// Mensagens MIDI do Roland XPS-10X (validadas no teclado do usuário).

export type MidiBytes = number[]

export const PART_LABELS: readonly string[] = ['1', '2', '3', '4', '5', '6', '7', 'R']

const ROLAND = 0x41
const DEVICE_ID = 0x10
const MODEL_ID = [0x01, 0x06, 0x09]
const RQ1 = 0x11
const DT1 = 0x12
const HEADER = [0xF0, ROLAND, DEVICE_ID, ...MODEL_ID]

const KEY_SW_GROUPS_ADDR = [0x01, 0x00, 0x00, 0x33]
const KEY_SW_GROUPS_SIZE = [0x00, 0x00, 0x00, 0x10]
const CURRENT_PART_ADDR = [0x01, 0x00, 0x00, 0x1E]
const SCENE_BANK_MSB = 85

export function rolandChecksum(bytes: number[]): number {
  const sum = bytes.reduce((a, b) => a + b, 0)
  return (128 - (sum % 128)) % 128
}

function dt1(address: number[], data: number[]): MidiBytes {
  return [...HEADER, DT1, ...address, ...data, rolandChecksum([...address, ...data]), 0xF7]
}

function rq1(address: number[], size: number[]): MidiBytes {
  return [...HEADER, RQ1, ...address, ...size, rolandChecksum([...address, ...size]), 0xF7]
}

/** Seleciona a cena de usuário `scene` (1–256) no canal de controle `channel` (0–15). */
export function sceneSelectMessages(channel: number, scene: number): MidiBytes[] {
  if (!Number.isInteger(channel) || channel < 0 || channel > 15) throw new RangeError(`Canal inválido: ${channel}`)
  if (!Number.isInteger(scene) || scene < 1 || scene > 256) throw new RangeError(`Cena inválida: ${scene}`)
  const index = scene - 1
  return [
    [0xB0 | channel, 0x00, SCENE_BANK_MSB],
    [0xB0 | channel, 0x20, index >> 7],
    [0xC0 | channel, index & 0x7F],
  ]
}

export function keySwGroupsRequest(): MidiBytes {
  return rq1(KEY_SW_GROUPS_ADDR, KEY_SW_GROUPS_SIZE)
}

/** Lê a resposta DT1 dos 8 Keyboard Switch Groups; devolve 8 máscaras ou null. */
export function parseKeySwGroups(data: ArrayLike<number>): number[] | null {
  const d = Array.from(data)
  const prefix = [...HEADER, DT1, ...KEY_SW_GROUPS_ADDR]
  if (d.length !== prefix.length + 16 + 2) return null
  if (prefix.some((b, i) => d[i] !== b)) return null
  const payload = d.slice(prefix.length, prefix.length + 16)
  const masks: number[] = []
  for (let g = 0; g < 8; g++) masks.push(((payload[g * 2] & 0x0F) << 4) | (payload[g * 2 + 1] & 0x0F))
  return masks
}

/** `rapida`: o som novo entra já no começo do envio, porque só muda quando chega a parte atual. */
export type GroupOrder = 'atual' | 'rapida'

export interface GroupSend {
  order: GroupOrder
  /** Espera entre as mensagens de uma troca, em ms. */
  gapMs: number
}

/** Como o app troca de group enquanto ninguém escolhe outra velocidade em Ajustes. */
export const GROUP_SEND: GroupSend = { order: 'atual', gapMs: 15 }

/** Velocidades oferecidas em Ajustes e na tela de teste. */
export const GROUP_GAPS = [15, 10, 5, 2, 0]
export const GROUP_ORDERS: { order: GroupOrder; label: string }[] = [{ order: 'atual', label: 'Atual' }, { order: 'rapida', label: 'Rápida' }]

/** Liga/desliga o Keyboard Switch de cada parte e seleciona a primeira parte ligada. */
export function applyGroupMessages(mask: number, order: GroupOrder = GROUP_SEND.order): MidiBytes[] {
  if (mask === 0) return []
  const switches = Array.from({ length: 8 }, (_, i) => ({ on: (mask >> i) & 1, message: dt1([0x01, 0x00, 0x21 + i, 0x00], [(mask >> i) & 1]) }))
  const current = dt1(CURRENT_PART_ADDR, [switches.findIndex(x => x.on)])
  if (order === 'atual') return [...switches.map(x => x.message), current]
  return [...switches.filter(x => x.on).map(x => x.message), current, ...switches.filter(x => !x.on).map(x => x.message)]
}

export function partsInMask(mask: number): string[] {
  return PART_LABELS.filter((_, i) => (mask >> i) & 1)
}
