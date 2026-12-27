import { useCallback, useEffect, useState } from 'react'
import { connectXps, type XpsConnection } from '../midi/connection'
import { DiagnosticScreen } from '../ui/DiagnosticScreen'

export default function Index() {
  const [link, setLink] = useState<XpsConnection | null>(null)
  const [error, setError] = useState<string | null>(null)

  const connect = useCallback(async () => {
    if (link) { await link.retry(); setError(link.error); return }
    try {
      const l = await connectXps()
      l.onStatus(() => setError(l.error))
      setError(l.error)
      setLink(l)
    } catch {
      setError('Este aparelho não oferece MIDI por USB.')
    }
  }, [link])

  useEffect(() => { void connect() }, []) // conecta sozinho ao abrir; depois, o próprio link acompanha o cabo

  return <DiagnosticScreen link={link} error={error} onRetry={() => { void connect() }} />
}
