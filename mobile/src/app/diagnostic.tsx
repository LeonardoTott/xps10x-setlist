import { router } from 'expo-router'
import { useXps } from '../state/store'
import { DiagnosticScreen } from '../ui/DiagnosticScreen'

export default function Diagnostic() {
  const xps = useXps()
  return <DiagnosticScreen link={xps.link} error={xps.error} onRetry={() => { void xps.connect() }} onBack={() => router.back()} />
}
