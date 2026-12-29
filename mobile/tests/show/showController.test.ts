import { ShowController, type ShowView } from '../../src/show/showController'
import { sceneSelectMessages, applyGroupMessages } from '../../src/midi/protocol'
import type { Song } from '../../src/data/model'
import { FakeLink } from '../helpers/fakeLink'

const mk = (id: string, scene: number, groups: number[], groupMasks?: number[]): Song => ({
  id, title: id, scene, groupMasks, parts: groups.map((g, i) => ({ id: `${id}${i}`, name: `p${i}`, group: g })),
})
const MASKS = [1, 2, 3, 8, 16, 32, 64, 128]

function setup(songs: Song[], link = new FakeLink()) {
  const views: ShowView[] = []
  const saved: Array<[string, number[]]> = []
  const c = new ShowController(link, songs, 0, v => views.push(v), (id, m) => saved.push([id, m]), { sceneSettleMs: 0 })
  return { c, link, views, saved, last: () => views[views.length - 1] }
}

const songs = [mk('a', 10, [1, 3]), mk('b', 20, [2]), mk('c', 30, [3, 1])]

test('start envia a cena da música 0 e o group da parte 0', async () => {
  const { c, link } = setup(songs)
  await c.start()
  expect(link.sent).toEqual([...sceneSelectMessages(0, 10), ...applyGroupMessages(MASKS[0])])
})

test('nextPart envia só o novo group', async () => {
  const { c, link } = setup(songs)
  await c.start()
  link.sent = []
  c.dispatch('nextPart')
  await c.whenIdle()
  expect(link.sent).toEqual(applyGroupMessages(MASKS[2]))
})

test('tapSong pula direto para a música', async () => {
  const { c, link, last } = setup(songs)
  await c.start()
  link.sent = []
  c.tapSong(2)
  expect(last().position).toEqual({ songIndex: 2, stepIndex: 0, partIndex: 0 })
  await c.whenIdle()
  expect(link.sent).toEqual([...sceneSelectMessages(0, 30), ...applyGroupMessages(MASKS[2])])
})

test('tapPart troca a parte', async () => {
  const { c, link, last } = setup(songs)
  await c.start()
  link.sent = []
  c.tapPart(1)
  expect(last().position).toEqual({ songIndex: 0, stepIndex: 1, partIndex: 1 })
  await c.whenIdle()
  expect(link.sent).toEqual(applyGroupMessages(MASKS[2]))
})

test('leitura bem-sucedida guarda as máscaras', async () => {
  const { c, saved } = setup(songs)
  await c.start()
  expect(saved).toEqual([['a', MASKS]])
})

test('teclado não responde: usa as máscaras guardadas', async () => {
  const link = new FakeLink(); link.autoMasks = null
  const { c } = setup([mk('a', 10, [2], [0, 4, 0, 0, 0, 0, 0, 0])], link)
  await c.start()
  expect(link.sent).toEqual([...sceneSelectMessages(0, 10), ...applyGroupMessages(4)])
})

test('teclado não responde e sem cache: aviso e nenhum group', async () => {
  const link = new FakeLink(); link.autoMasks = null
  const { c, last } = setup(songs, link)
  await c.start()
  expect(link.sent).toEqual(sceneSelectMessages(0, 10))
  expect(last().warning).toBe('O teclado não respondeu. Confira o cabo e se Rx Exclusive está ON.')
})

test('group vazio: aviso e nada enviado', async () => {
  const link = new FakeLink(); link.autoMasks = [0, 0, 0, 0, 0, 0, 0, 0]
  const { c, last } = setup(songs, link)
  await c.start()
  expect(link.sent).toEqual(sceneSelectMessages(0, 10))
  expect(last().warning).toBe('O group 1 desta cena está vazio.')
})

test('música sem partes só troca a cena', async () => {
  const { c, link } = setup([mk('x', 5, [])])
  await c.start()
  expect(link.sent).toEqual(sceneSelectMessages(0, 5))
})

test('pisadas rápidas durante a leitura: termina na última posição', async () => {
  const link = new FakeLink(); link.autoMasks = undefined
  const { c, last } = setup(songs, link)
  const flush = () => new Promise(r => setTimeout(r, 0))
  // responde cada leitura com os groups da última cena enviada (música 1 = groups vazios)
  const lastProgram = () => [...link.sent].reverse().find(m => (m[0] & 0xF0) === 0xC0)?.[1]
  const answerReads = async () => {
    for (let i = 0; i < 10; i++) {
      await flush()
      while (link.pendingReads.length) link.pendingReads.shift()!(lastProgram() === 19 ? [0, 0, 0, 0, 0, 0, 0, 0] : MASKS)
    }
  }
  const started = c.start()
  await answerReads()
  await started
  link.sent = []
  c.dispatch('nextSong')
  c.dispatch('nextSong')
  expect(last().position).toEqual({ songIndex: 2, stepIndex: 0, partIndex: 0 })
  // a cena da música 1 pode sair, mas nenhum group dela pode ser aplicado depois da cena da música 2
  await answerReads()
  await c.whenIdle()
  const scene2 = sceneSelectMessages(0, 30)
  const idx = link.sent.findIndex(m => JSON.stringify(m) === JSON.stringify(scene2[2])) - 2 // o Program Change é o que identifica a cena
  expect(idx).toBeGreaterThanOrEqual(0)
  expect(link.sent.slice(idx)).toEqual([...scene2, ...applyGroupMessages(MASKS[2])])
  expect(last().warning).toBeNull()
})

test('desconectar mostra aviso; reconectar reenvia cena e group', async () => {
  const { c, link, last } = setup(songs)
  await c.start()
  c.tapPart(1)
  await c.whenIdle()
  link.setStatus('disconnected')
  expect(last().status).toBe('disconnected')
  expect(last().warning).toBe('Teclado desconectado')
  link.sent = []
  link.setStatus('connected')
  await c.whenIdle()
  expect(link.sent).toEqual([...sceneSelectMessages(0, 10), ...applyGroupMessages(MASKS[2])])
  expect(last().warning).toBeNull()
})

test('setlist vazia não quebra', async () => {
  const { c, link } = setup([])
  await c.start()
  c.dispatch('nextPart')
  await c.whenIdle()
  expect(link.sent).toEqual([])
})

describe('cabo cai durante a sincronização', () => {
  const flush = () => new Promise(r => setTimeout(r, 0))

  test('queda durante a leitura: ao reconectar reenvia a cena, não só o group', async () => {
    const link = new FakeLink(); link.autoMasks = undefined
    const { c, last } = setup(songs, link)
    void c.start()
    await flush()
    expect(link.pendingReads).toHaveLength(1)
    link.setStatus('disconnected')
    link.pendingReads.shift()!(null) // a leitura expira por causa da queda
    await flush()
    expect(last().warning).toBe('Teclado desconectado')
    link.sent = []
    link.autoMasks = MASKS
    link.setStatus('connected')
    await c.whenIdle()
    expect(link.sent).toEqual([...sceneSelectMessages(0, 10), ...applyGroupMessages(MASKS[0])])
    expect(last().warning).toBeNull()
  })

  test('envio falha no meio: não quebra e retoma ao reconectar', async () => {
    const link = new FakeLink()
    const { c } = setup(songs, link)
    await c.start()
    link.failNextSend = new Error('Teclado desconectado')
    c.dispatch('nextPart')
    await c.whenIdle() // não pode rejeitar
    link.setStatus('disconnected')
    link.sent = []
    link.setStatus('connected')
    await c.whenIdle()
    expect(link.sent).toEqual([...sceneSelectMessages(0, 10), ...applyGroupMessages(MASKS[2])])
  })

  test('depois de dispose nada mais é enviado', async () => {
    const link = new FakeLink(); link.autoMasks = undefined
    const { c } = setup(songs, link)
    void c.start()
    await flush()
    c.dispose()
    link.sent = []
    link.pendingReads.shift()!(MASKS)
    await flush(); await flush()
    expect(link.sent).toEqual([])
  })

  test('startAt retoma na posição pedida', async () => {
    const { c, link, last } = setup(songs)
    await c.startAt({ songIndex: 2, stepIndex: 1, partIndex: 1 })
    expect(last().position).toEqual({ songIndex: 2, stepIndex: 1, partIndex: 1 })
    expect(link.sent).toEqual([...sceneSelectMessages(0, 30), ...applyGroupMessages(MASKS[0])])
  })
})

test('troca de group sai no intervalo e na ordem pedidos', async () => {
  const link = new FakeLink()
  const send = jest.spyOn(link, 'send')
  const c = new ShowController(link, songs, 0, () => {}, () => {}, { sceneSettleMs: 0, groupSend: { order: 'rapida', gapMs: 5 } })
  await c.start()
  expect(send).toHaveBeenLastCalledWith(applyGroupMessages(MASKS[0], 'rapida'), 5)
})

test('sem escolha, a troca de group usa 15 ms e a ordem atual', async () => {
  const { c, link } = setup(songs)
  const send = jest.spyOn(link, 'send')
  await c.start()
  expect(send).toHaveBeenLastCalledWith(applyGroupMessages(MASKS[0], 'atual'), 15)
})

describe('trocar de setlist (open)', () => {
  const other = [mk('x', 40, [2, 1]), mk('y', 50, [1])]

  test('no meio do show, envia só a cena e o primeiro group da nova', async () => {
    const { c, link, last } = setup(songs)
    await c.start()
    c.tapSong(2)
    c.dispatch('nextPart')
    await c.whenIdle()
    link.sent = []
    await c.open(other)
    expect(last().position).toEqual({ songIndex: 0, stepIndex: 0, partIndex: 0 })
    expect(link.sent).toEqual([...sceneSelectMessages(0, 40), ...applyGroupMessages(MASKS[1])])
    link.sent = []
    c.dispatch('nextSong')
    await c.whenIdle()
    expect(link.sent).toEqual([...sceneSelectMessages(0, 50), ...applyGroupMessages(MASKS[0])])
  })

  test('com o teclado ainda lendo os groups da anterior, a resposta antiga não vale para a nova', async () => {
    const link = new FakeLink()
    link.autoMasks = undefined
    const { c, saved } = setup(songs, link)
    void c.start()
    await new Promise(r => setTimeout(r, 0))
    const done = c.open(other)
    link.pendingReads.shift()!([64, 64, 64, 64, 64, 64, 64, 64])
    await new Promise(r => setTimeout(r, 0))
    link.pendingReads.shift()!(MASKS)
    await done
    expect(saved).toEqual([['x', MASKS]])
    expect(link.sent).toEqual([...sceneSelectMessages(0, 10), ...sceneSelectMessages(0, 40), ...applyGroupMessages(MASKS[1])])
  })

  test('com o cabo solto, a nova vai para o teclado ao reconectar', async () => {
    const { c, link } = setup(songs)
    await c.start()
    link.setStatus('disconnected')
    link.sent = []
    await c.open(other)
    expect(link.sent).toEqual([])
    link.setStatus('connected')
    await c.whenIdle()
    expect(link.sent).toEqual([...sceneSelectMessages(0, 40), ...applyGroupMessages(MASKS[1])])
  })

  test('o Automático desligado continua desligado', async () => {
    const { c, last } = setup(songs)
    await c.start()
    c.setAuto(false)
    await c.open(other)
    expect(last().auto.state).toBe('off')
  })
})
