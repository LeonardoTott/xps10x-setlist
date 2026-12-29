/** Ícones de traço, 24×24. */
import type { ReactNode } from 'react'
import Svg, { Circle, Path } from 'react-native-svg'
import { colors } from './theme'

export interface IconProps { size?: number; color?: string }
export type IconType = (p: IconProps) => ReactNode

function Stroke(props: IconProps & { d: string; fill?: boolean; children?: ReactNode }) {
  const size = props.size ?? 22
  const color = props.color ?? colors.papel
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round">
      <Path d={props.d} fill={props.fill ? color : 'none'} />
      {props.children}
    </Svg>
  )
}

export const IconList: IconType = p => (
  <Stroke {...p} d="M9 6h11M9 12h11M9 18h11"><Circle cx="4.5" cy="6" r="1" /><Circle cx="4.5" cy="12" r="1" /><Circle cx="4.5" cy="18" r="1" /></Stroke>
)
export const IconMusic: IconType = p => <Stroke {...p} d="M9 18V5l11-2v13"><Circle cx="6" cy="18" r="3" /><Circle cx="17" cy="16" r="3" /></Stroke>
export const IconSliders: IconType = p => <Stroke {...p} d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
export const IconUp: IconType = p => <Stroke {...p} d="m6 15 6-6 6 6" />
export const IconDown: IconType = p => <Stroke {...p} d="m6 9 6 6 6-6" />
export const IconClose: IconType = p => <Stroke {...p} d="M18 6 6 18M6 6l12 12" />
export const IconChevron: IconType = p => <Stroke {...p} d="m9 18 6-6-6-6" />
export const IconPlay: IconType = p => <Stroke {...p} fill d="M7 4.5v15l12-7.5z" />
export const IconPlus: IconType = p => <Stroke {...p} d="M12 5v14M5 12h14" />
export const IconBack: IconType = p => <Stroke {...p} d="m15 18-6-6 6-6" />
export const IconRestart: IconType = p => <Stroke {...p} d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
export const IconSwap: IconType = p => <Stroke {...p} d="M7 4 3 8l4 4M3 8h18M17 12l4 4-4 4M21 16H3" />
export const IconExit: IconType = p => <Stroke {...p} d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
export const IconSpeaker: IconType = p => <Stroke {...p} d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7" />
export const IconTrash: IconType = p => <Stroke {...p} d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
export const IconDownload: IconType = p => <Stroke {...p} d="M12 3v12M7 10l5 5 5-5M5 21h14" />
export const IconUpload: IconType = p => <Stroke {...p} d="M12 21V9M7 14l5-5 5 5M5 3h14" />
export const IconSearch: IconType = p => <Stroke {...p} d="m20 20-3.5-3.5"><Circle cx="11" cy="11" r="7" /></Stroke>
export const IconGrip: IconType = p => (
  <Stroke {...p} d="">
    {[6, 12, 18].flatMap(y => [9, 15].map(x => <Circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" fill={p.color ?? colors.papel} />))}
  </Stroke>
)
