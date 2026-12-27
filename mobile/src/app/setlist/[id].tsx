import { useLocalSearchParams } from 'expo-router'
import { SetlistEditScreen } from '../../ui/screens/SetlistEditScreen'

export default function SetlistRoute() {
  return <SetlistEditScreen id={useLocalSearchParams<{ id: string }>().id} />
}
