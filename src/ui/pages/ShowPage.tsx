import { useEffect, useRef, useState } from 'preact/hooks'
import { resolveSetlist, upsertSong } from '../../data/model'
import type { XpsLink } from '../../midi/connection'
import { createPedalInterpreter } from '../../pedal/pedal'
import { ShowController, type ShowView } from '../../show/showController'
import type { ShowPosition } from '../../show/showState'
import { navigate, setLeaveGuard } from '../router'
import { updateData, useAppData } from '../store'
import { keepScreenOn } from '../wakeLock'
import { IconExit, IconExpand, IconNext, IconPrev } from '../icons'
import { askConfirm, isConfirmOpen } from '../confirm'

const confirmExit = () => askConfirm({
  title: 'Sair do show?',
  confirmLabel: 'Sair do show', icon: 'exit',
})

const resumeKey = (setlistId: string) => `xps-show:${setlistId}`

function savedPosition(setlistId: string): ShowPosition | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(resumeKey(setlistId)) ?? 'null')
    return p && Number.isInteger(p.songIndex) && Number.isInteger(p.partIndex) ? p : null
  } catch {
    return null
  }
}

export function ShowPage(props: { setlistId: string; link: XpsLink }) {
  const [data] = useAppData()
  // a lista de músicas fica fixa durante o show (editar no meio não muda o que está tocando)
  const [songs] = useState(() => resolveSetlist(data, props.setlistId))
  const setlistName = data.setlists.find(s => s.id === props.setlistId)?.name ?? ''
  const { holdMs, repeatGapMs, sceneChannel } = data.settings
  const [resumeFrom] = useState(() => savedPosition(props.setlistId))
  const [view, setView] = useState<ShowView>({ position: resumeFrom ?? { songIndex: 0, partIndex: 0 }, status: props.link.status, warning: null, busy: false })
  const ctrl = useRef<ShowController | null>(null)
  const currentItem = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    const c = new ShowController(props.link, songs, sceneChannel, setView, (songId, masks) => {
      void updateData(d => {
        const s = d.songs.find(x => x.id === songId)
        return s ? upsertSong(d, { ...s, groupMasks: masks }) : d
      })
    })
    ctrl.current = c
    void (resumeFrom ? c.startAt(resumeFrom) : c.start())
    return () => { c.dispose(); ctrl.current = null }
  }, [props.link, songs, sceneChannel])

  useEffect(() => {
    const pedal = createPedalInterpreter({ holdMs, repeatGapMs }, a => ctrl.current?.dispatch(a))
    const isPedalKey = (k: string) => k === 'ArrowRight' || k === 'ArrowLeft'
    const down = (e: KeyboardEvent) => { if (isPedalKey(e.key) && !isConfirmOpen()) { e.preventDefault(); pedal.keyDown(e.key, performance.now(), e.repeat) } }
    const up = (e: KeyboardEvent) => { if (isPedalKey(e.key) && !isConfirmOpen()) { e.preventDefault(); pedal.keyUp(e.key, performance.now()) } }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    const timer = setInterval(() => pedal.tick(performance.now()), 50)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      clearInterval(timer)
    }
  }, [holdMs, repeatGapMs])

  useEffect(() => keepScreenOn(), [])
  // guarda a posição para retomar se o show for fechado sem querer (gesto de voltar, recarregar)
  useEffect(() => { sessionStorage.setItem(resumeKey(props.setlistId), JSON.stringify(view.position)) }, [view.position, props.setlistId])
  const leaving = useRef(false)
  useEffect(() => setLeaveGuard(() => songs.length === 0 || leaving.current || confirmExit()), [songs])
  useEffect(() => { currentItem.current?.scrollIntoView?.({ block: 'nearest' }) }, [view.position.songIndex])

  async function exit() {
    if (!(await confirmExit())) return
    leaving.current = true
    sessionStorage.removeItem(resumeKey(props.setlistId)) // saída de propósito: o próximo show começa do início
    navigate(`/setlist/${props.setlistId}`)
  }
  function fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.()
  }

  if (songs.length === 0) {
    const exists = data.setlists.some(s => s.id === props.setlistId)
    return (
      <main class="page gate">
        <p class="empty">
          {exists
            ? `A setlist "${setlistName}" ainda não tem músicas. Adicione músicas a ela antes de iniciar o show.`
            : 'Esta setlist não existe neste navegador. As setlists ficam guardadas no navegador (e no endereço) onde foram criadas.'}
        </p>
        <a class="btn" href={exists ? `#/setlist/${props.setlistId}` : '#/'}>{exists ? 'Abrir a setlist' : 'Ver minhas setlists'}</a>
      </main>
    )
  }

  const { songIndex, partIndex } = view.position
  const song = songs[songIndex]
  const next = songs[songIndex + 1]
  const banner = view.warning ?? (view.status === 'disconnected' ? 'Teclado desconectado' : null)

  return (
    <div class="show">
      <aside class="show__list" aria-label={`Músicas de ${setlistName}`}>
        <p class="show__list-title">{setlistName}</p>
        <ol>
          {songs.map((s, i) => (
            <li key={s.id}>
              <button type="button" class="show__song" aria-current={i === songIndex ? 'true' : undefined}
                ref={i === songIndex ? currentItem : undefined} onClick={() => ctrl.current?.tapSong(i)}>
                <span class="show__song-num">{i + 1}</span> {s.title}
              </button>
            </li>
          ))}
        </ol>
      </aside>

      <main class="show__main">
        <div class="show__bar">
          <span class={'conn ' + (view.status === 'connected' ? 'conn--ok' : 'conn--bad')}>
            {view.status === 'connected' ? 'Teclado conectado' : 'Sem teclado'}
          </span>
          <span class="show__spacer" />
          <button type="button" class="btn btn--quiet" aria-label="Tela cheia" onClick={fullscreen}><IconExpand size={20} /><span>Tela cheia</span></button>
          <button type="button" class="btn btn--quiet" aria-label="Sair do show" onClick={exit}><IconExit size={20} /><span>Sair do show</span></button>
        </div>

        {banner && <p class="show__alert" role="alert">{banner}</p>}

        <header class="show__head">
          <h1 class="show__title">{song.title}</h1>
          <span class="show__count"><b>{songIndex + 1}</b> / {songs.length}</span>
        </header>

        {song.parts.length === 0 ? (
          <p class="empty">Esta música não tem partes cadastradas; só a cena foi trocada.</p>
        ) : (
          <div class="show__parts">
            {song.parts.map((p, i) => (
              <button type="button" key={p.id} class="show__part" aria-pressed={i === partIndex}
                onClick={() => ctrl.current?.tapPart(i)}>
                <span class="show__part-name">{p.name}</span>
                <span class="show__part-group">group {p.group}</span>
              </button>
            ))}
          </div>
        )}

        <nav class="show__nav">
          <button type="button" class="btn show__navbtn" disabled={songIndex === 0} onClick={() => ctrl.current?.dispatch('prevSong')}>
            <IconPrev size={26} />Música anterior
          </button>
          <button type="button" class="btn show__navbtn show__navbtn--next" disabled={!next} onClick={() => ctrl.current?.dispatch('nextSong')}>
            <span class="show__next">
              <span class="show__next-label">Próxima música</span>
              {next && <span class="show__next-title">{next.title}</span>}
            </span>
            <IconNext size={28} />
          </button>
        </nav>
      </main>
    </div>
  )
}
