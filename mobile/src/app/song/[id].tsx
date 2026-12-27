import { useLocalSearchParams } from 'expo-router'
import { SongEditScreen } from '../../ui/screens/SongEditScreen'

export default function SongRoute() {
  return <SongEditScreen id={useLocalSearchParams<{ id: string }>().id} />
}
