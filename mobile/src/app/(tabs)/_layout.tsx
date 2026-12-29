import { Tabs } from 'expo-router/js-tabs'
import { View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { TopBar } from '../../ui/components'
import { IconList, IconMusic, IconSliders, type IconType } from '../../ui/icons'
import { colors, fonts } from '../../ui/theme'

const icon = (Icon: IconType) => ({ focused }: { focused: boolean }) => (
  <View style={{ width: 52, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: focused ? colors.ledFundo : 'transparent' }}>
    <Icon size={22} color={focused ? colors.led : colors.grafite} />
  </View>
)

/** Montagem: setlists, músicas e ajustes. O voltar leva direto à tela inicial, de qualquer aba. */
export default function TabsLayout() {
  return (
    <Tabs backBehavior="none" screenOptions={{
      header: () => <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: colors.palco }}><TopBar back /></SafeAreaView>,
      sceneStyle: { backgroundColor: colors.palco },
      tabBarHideOnKeyboard: true,
      tabBarActiveTintColor: colors.papel,
      tabBarInactiveTintColor: colors.grafite,
      tabBarLabelPosition: 'below-icon',
      tabBarLabelStyle: { fontFamily: fonts.textoForte, fontSize: 14 },
      tabBarIconStyle: { width: 52, height: 28 },
      tabBarStyle: { backgroundColor: colors.palco, borderTopColor: colors.fresta },
    }}>
      <Tabs.Screen name="setlists" options={{ title: 'Setlists', tabBarIcon: icon(IconList) }} />
      <Tabs.Screen name="songs" options={{ title: 'Músicas', tabBarIcon: icon(IconMusic) }} />
      <Tabs.Screen name="settings" options={{ title: 'Ajustes', tabBarIcon: icon(IconSliders) }} />
    </Tabs>
  )
}
