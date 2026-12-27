import { useWindowDimensions } from 'react-native'

/** Cores do app: superfícies foscas em camadas; só o que está ativo acende em âmbar. */
export const colors = {
  palco: '#0f131c',
  chassi: '#171d29',
  chassiAlto: '#212938',
  chassiFundo: '#0b0e15',
  fresta: 'rgba(255, 255, 255, 0.07)',
  frestaForte: 'rgba(255, 255, 255, 0.13)',
  papel: '#edf0f5',
  grafite: '#8a94a8',
  grafiteEscuro: '#5b6478',
  led: '#ffb23e',
  ledTinta: '#2b1b04',
  ledFundo: 'rgba(255, 178, 62, 0.12)',
  ledBorda: 'rgba(255, 178, 62, 0.6)',
  ok: '#4fd69c',
  alerta: '#ff5b5b',
  alertaTinta: '#2a0505',
  alertaFundo: 'rgba(255, 91, 91, 0.12)',
} as const

export const radius = { bloco: 20, ctl: 12 } as const

/** Fontes embutidas no app (nome do arquivo). O peso já vem na fonte: não usar fontWeight junto. */
export const fonts = {
  texto: 'AtkinsonHyperlegible_400Regular',
  textoForte: 'AtkinsonHyperlegible_700Bold',
  titulo: 'BarlowCondensed_600SemiBold',
  tituloForte: 'BarlowCondensed_700Bold',
} as const

/** Celular em pé: abaixo de 640 dp as telas usam uma coluna. */
export function useIsNarrow(): boolean {
  return useWindowDimensions().width < 640
}
