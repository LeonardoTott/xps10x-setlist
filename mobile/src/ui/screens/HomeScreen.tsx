import { StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useAppData } from '../../state/store'
import { Button, Empty, Page, PageHead, TopBar } from '../components'
import { IconPlus, IconSliders } from '../icons'
import { SetlistCards } from '../SetlistCards'
import { colors } from '../theme'

/** Abertura do app: um toque na setlist e já está no palco. */
export function HomeScreen() {
  const [data] = useAppData()
  // `navigate`, e não `push`: dois toques rápidos não abrem dois palcos, um em cima do outro
  const build = () => router.navigate('/setlists')
  return (
    <SafeAreaView style={s.screen}>
      <TopBar />
      <Page wide>
        <PageHead title="Escolha a setlist">
          <Button label="Montar e ajustar" icon={IconSliders} onPress={build} />
        </PageHead>
        {data.setlists.length === 0
          ? (
            <Empty text="Nenhuma setlist ainda. Crie uma para o próximo show e ela aparece aqui.">
              <Button label="Criar a primeira setlist" icon={IconPlus} tone="primary" onPress={build} />
            </Empty>
          )
          : <SetlistCards onPick={id => router.navigate(`/show/${id}`)} />}
      </Page>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.palco } })
