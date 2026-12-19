/** Mantém a tela acesa enquanto o show está aberto. Devolve a função que libera. */
export function keepScreenOn(): () => void {
  let lock: WakeLockSentinel | null = null
  let active = true
  const request = async () => {
    if (!active || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return
    try {
      lock = await navigator.wakeLock.request('screen')
    } catch {
      // sem permissão ou sem suporte: a tela segue a configuração do aparelho
    }
  }
  const onVisible = () => { void request() }
  document.addEventListener('visibilitychange', onVisible)
  void request()
  return () => {
    active = false
    document.removeEventListener('visibilitychange', onVisible)
    void lock?.release()
  }
}
