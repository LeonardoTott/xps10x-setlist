import { useState } from 'preact/hooks'
import type { Settings } from '../../data/model'
import { exportBackup, importBackup } from '../../data/storage'
import { updateData, useAppData } from '../store'
import { IconDownload, IconUpload } from '../icons'
import { askConfirm } from '../confirm'

export function SettingsPage() {
  const [data, setData] = useAppData()
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null)
  const s = data.settings
  const save = (patch: Partial<Settings>) => updateData(d => ({ ...d, settings: { ...d.settings, ...patch } }))

  function download() {
    const blob = new Blob([exportBackup(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `xps-setlist-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    const url = a.href
    setTimeout(() => URL.revokeObjectURL(url), 30_000) // alguns Androids ainda estão lendo o arquivo logo após o clique
    setMsg({ text: 'Backup exportado.', error: false })
  }

  async function upload(file: File | undefined) {
    if (!file) return
    try {
      const imported = importBackup(await file.text())
      const ok = await askConfirm({
        title: 'Substituir os dados atuais?',
        message: `O backup tem ${imported.songs.length === 1 ? '1 música' : `${imported.songs.length} músicas`} e ${imported.setlists.length === 1 ? '1 setlist' : `${imported.setlists.length} setlists`}. As músicas e setlists de agora serão trocadas por ele.`,
        confirmLabel: 'Substituir dados', tone: 'danger', icon: 'upload',
      })
      if (!ok) return
      await setData(imported)
      setMsg({ text: 'Backup importado.', error: false })
    } catch (e) {
      setMsg({ text: e instanceof Error ? e.message : String(e), error: true })
    }
  }

  const num = (v: string, fallback: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n <= 10000 ? n : fallback }

  return (
    <main class="page">
      <header class="page__head"><h1>Ajustes</h1></header>

      <section class="panel form">
        <h2>Teclado</h2>
        <label class="field field--short">
          <span>Canal de controle das cenas (Scene Control Channel)</span>
          <select value={s.sceneChannel} onChange={e => save({ sceneChannel: Number(e.currentTarget.value) })}>
            {Array.from({ length: 16 }, (_, i) => <option value={i} key={i}>Canal {i + 1}</option>)}
          </select>
        </label>
        <p class="hint">No XPS-10X: USB Driver em GENERIC e Rx Exclusive em ON.</p>
      </section>

      <section class="panel form">
        <h2>Pedal</h2>
        <label class="field field--short">
          <span>Tempo para "segurar" (ms)</span>
          <input inputMode="numeric" value={s.holdMs} onChange={e => save({ holdMs: num(e.currentTarget.value, s.holdMs) })} />
        </label>
        <label class="field field--short">
          <span>Intervalo máximo entre repetições (ms)</span>
          <input inputMode="numeric" value={s.repeatGapMs} onChange={e => save({ repeatGapMs: num(e.currentTarget.value, s.repeatGapMs) })} />
        </label>
        <p class="hint">Pedal no modo setas ← →, com Continue Sending ligado.</p>
      </section>

      <section class="panel form">
        <h2>Backup</h2>
        <div class="inline-form">
          <button type="button" class="btn" onClick={download}><IconDownload size={20} />Exportar backup</button>
          <label class="btn btn--quiet">
            <IconUpload size={20} />Importar backup
            <input type="file" accept="application/json,.json" class="sr-only" onChange={e => upload(e.currentTarget.files?.[0])} />
          </label>
        </div>
        {msg && <p class={'notice' + (msg.error ? ' notice--error' : '')} role={msg.error ? 'alert' : 'status'}>{msg.text}</p>}
      </section>
    </main>
  )
}
