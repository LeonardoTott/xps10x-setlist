import { useLocalSearchParams } from 'expo-router'
import { RecordScreen } from '../../ui/screens/RecordScreen'

export default function RecordRoute() {
  const { songId, part } = useLocalSearchParams<{ songId: string; part?: string }>()
  return <RecordScreen songId={songId} part={part === undefined ? undefined : Number(part)} />
}
