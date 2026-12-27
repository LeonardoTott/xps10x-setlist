import { useLocalSearchParams } from 'expo-router'
import { ShowGate } from '../../ui/screens/ShowScreen'

export default function ShowRoute() {
  return <ShowGate setlistId={useLocalSearchParams<{ setlistId: string }>().setlistId} />
}
