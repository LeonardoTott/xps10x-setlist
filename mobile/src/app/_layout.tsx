import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { AppRoot } from '../ui/AppRoot'
import { colors } from '../ui/theme'

export default function RootLayout() {
  return (
    <AppRoot>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.palco } }}>
        <Stack.Screen name="show/[setlistId]" options={{ animation: 'fade' }} />
      </Stack>
    </AppRoot>
  )
}
