import { useLocalSearchParams } from 'expo-router'
import { RecordScreen } from '../../ui/screens/RecordScreen'

export default function RecordRoute() {
  const { songId, passage } = useLocalSearchParams<{ songId: string; passage?: string }>()
  return <RecordScreen songId={songId} passage={passage === undefined ? undefined : Number(passage)} />
}
