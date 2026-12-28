import { useWindowDimensions } from 'react-native'

/** Cores do app: superfícies foscas em camadas; só o que está ativo acende em vermelho,
 * a cor do XPS-10X. Âmbar fica para avisos e exclusões, para não se confundir com o que está ativo. */
export const colors = {
  palco: '#0a0a0b',
  chassi: '#151516',
  chassiMedio: '#1a1a1c',
  chassiAlto: '#232326',
  chassiFundo: '#050505',
  fresta: 'rgba(255, 255, 255, 0.07)',
  frestaForte: 'rgba(255, 255, 255, 0.13)',
  papel: '#f4f2f1',
  grafite: '#9b989a',
  grafiteEscuro: '#6b686a',
  /** Vermelho aceso: textos, ícones e contornos sobre fundo escuro. */
  led: '#ff4238',
  /** Vermelho do teclado: áreas cheias, com `ledTinta` por cima. */
  ledCheio: '#cf141c',
  ledTinta: '#ffffff',
  ledFundo: 'rgba(255, 66, 56, 0.14)',
  ledFundoOpaco: '#34100f',
  ledBorda: 'rgba(255, 66, 56, 0.6)',
  ok: '#4fd69c',
  alerta: '#ffb23e',
  alertaTinta: '#2b1b04',
  alertaFundo: 'rgba(255, 178, 62, 0.12)',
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
