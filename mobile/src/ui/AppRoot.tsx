import { useEffect, useState, type ReactNode } from 'react'
import { AppState, StyleSheet, Text, View } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { loadResume } from '../show/resume'
import { connect, initStore } from '../state/store'
import { ConfirmHost } from './confirm'
import { colors, fonts } from './theme'

/** Abre os dados, procura o teclado e só então mostra o app. */
export function AppRoot(props: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'ready' | { error: string }>('loading')

  useEffect(() => {
    void connect({ quiet: true })
    // ao voltar do segundo plano, a porta USB pode ter mudado
    const sub = AppState.addEventListener('change', s => { if (s === 'active') void connect({ quiet: true }) })
    Promise.all([initStore(), loadResume()]).then(
      () => setState('ready'),
      (e: unknown) => setState({ error: e instanceof Error ? e.message : String(e) }),
    )
    return () => sub.remove()
  }, [])

  return (
    <GestureHandlerRootView style={s.root}>
      {typeof state === 'object' ? (
        <View style={s.fail}>
          <Text accessibilityRole="alert" style={s.failText}>Não foi possível abrir os dados salvos: {state.error}</Text>
        </View>
      ) : state === 'ready' && props.children}
      <ConfirmHost />
    </GestureHandlerRootView>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.palco },
  fail: { flex: 1, justifyContent: 'center', padding: 32 },
  failText: { color: colors.papel, fontFamily: fonts.texto, fontSize: 18, lineHeight: 26 },
})
