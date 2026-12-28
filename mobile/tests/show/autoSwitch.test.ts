import { ShowController, type ShowView } from '../../src/show/showController'
import { applyGroupMessages } from '../../src/midi/protocol'
import type { Song } from '../../src/data/model'
import { withRecording } from '../../src/data/path'
import { FakeLink } from '../helpers/fakeLink'
import { play, press, release } from '../helpers/play'

const MASKS = [1, 2, 3, 8, 16, 32, 64, 128]
const TAKE = [[60], [62], [64]]
const song = (id = 'a', extra: object = { take: TAKE, autoSwitch: true }): Song => ({
  id, title: id, scene: 1,
  parts: [1, 2, 3].map((group, i) => ({ id: `${id}${i}`, name: `p${i}`, group, ...(i < 2 ? extra : {}) })),
})

async function setup(songs = [song()], opts: { auto?: boolean } = { auto: true }) {
  const link = new FakeLink()
  const views: ShowView[] = []
  const clock = { t: 10_000 }
  const c = new ShowController(link, songs, 0, v => views.push(v), () => {}, { sceneSettleMs: 0, now: () => clock.t, ...opts })
  await c.start()
  link.sent = []
  /** Toca as notas uma a uma, 200 ms cada. */
  const notes = (...ns: number[]) => ns.forEach(n => { clock.t += 200; play(link, [n]) })
  return { c, link, views, clock, notes, part: () => c.view.position.partIndex, auto: () => c.view.auto }
}

test('troca ao soltar a última tecla da parte', async () => {
  const { c, link, notes, part } = await setup()
  notes(60, 62)
  expect(part()).toBe(0)
  notes(64)
  expect(part()).toBe(1)
  await c.whenIdle()
  expect(link.sent).toEqual(applyGroupMessages(MASKS[1]))
})

test('espera soltar todas as teclas', async () => {
  const { link, notes, part } = await setup()
  notes(60, 62)
  press(link, [64, 48]); release(link, [64])
  expect(part()).toBe(0)
  release(link, [48])
  expect(part()).toBe(1)
})

test('o pedal de sustain apertado não segura a troca', async () => {
  const { link, notes, part } = await setup()
  link.receive([0xB0, 64, 127])
  notes(60, 62, 64)
  expect(part()).toBe(1)
})

test('troca mesmo com uma nota errada', async () => {
  const { notes, part } = await setup()
  notes(60, 61, 64)
  expect(part()).toBe(1)
})

test('segue de parte em parte e para na última', async () => {
  const { notes, part, auto } = await setup()
  notes(60, 62, 64, 60, 62, 64)
  expect(part()).toBe(2)
  expect(auto().state).toBe('none')
  notes(60, 62, 64)
  expect(part()).toBe(2)
})

test('nunca passa para a próxima música', async () => {
  const { c, notes } = await setup([song('a'), song('b')])
  notes(60, 62, 64, 60, 62, 64, 60, 62, 64)
  expect(c.view.position).toEqual({ songIndex: 0, stepIndex: 2, partIndex: 2 })
})

test('pedal por hábito logo depois da troca não pula uma parte', async () => {
  const { c, clock, notes, part } = await setup()
  notes(60, 62, 64)
  clock.t += 900
  c.dispatch('nextPart')
  expect(part()).toBe(1)
  c.dispatch('nextPart')
  expect(part()).toBe(2)
})

test('pé que desceu dentro de 1 segundo é ignorado, mesmo que a pisada só chegue depois', async () => {
  const { c, clock, notes, part } = await setup()
  notes(60, 62, 64)
  clock.t += 1250 // o pedal só avisa cerca de 0,3 s depois de o pé descer
  c.dispatch('nextPart')
  expect(part()).toBe(1)
})

test('pedal bem depois da troca avança normalmente', async () => {
  const { c, clock, notes, part } = await setup()
  notes(60, 62, 64)
  clock.t += 1400
  c.dispatch('nextPart')
  expect(part()).toBe(2)
})

test('voltar e tocar na tela nunca são ignorados', async () => {
  const a = await setup()
  a.notes(60, 62, 64)
  a.c.dispatch('prevPart')
  expect(a.part()).toBe(0)
  a.c.dispatch('nextPart') // a proteção valia só para a troca automática
  expect(a.part()).toBe(1)
  const b = await setup()
  b.notes(60, 62, 64)
  b.c.tapPart(2)
  expect(b.part()).toBe(2)
})

test('desligado não troca', async () => {
  const { c, notes, part, auto } = await setup()
  c.setAuto(false)
  notes(60, 62, 64)
  expect(part()).toBe(0)
  expect(auto().state).toBe('off')
})

test('desligar antes de soltar cancela a troca', async () => {
  const { c, link, notes, part } = await setup()
  notes(60, 62)
  press(link, [64]); c.setAuto(false); release(link, [64])
  expect(part()).toBe(0)
})

test('religar no meio da parte retoma de onde está', async () => {
  const { c, notes, part } = await setup()
  c.setAuto(false)
  notes(60, 62)
  c.setAuto(true)
  notes(64)
  expect(part()).toBe(1)
})

test('sem pedir, a troca automática fica desligada', async () => {
  const { notes, part } = await setup([song()], {})
  notes(60, 62, 64)
  expect(part()).toBe(0)
})

test('parte sem gravação ou com "troca sozinha" desligada não troca', async () => {
  const a = await setup([song('a', {})])
  a.notes(60, 62, 64)
  expect([a.part(), a.auto().state]).toEqual([0, 'none'])
  const b = await setup([song('b', { take: TAKE, autoSwitch: false })])
  b.notes(60, 62, 64)
  expect([b.part(), b.auto().state]).toEqual([0, 'none'])
})

describe('pisada junto do fim da parte, com o mesmo riff nas duas partes', () => {
  test('logo antes de soltar a última tecla: não pula a parte nova', async () => {
    const { c, link, notes, part } = await setup()
    notes(60, 62)
    press(link, [64])
    c.dispatch('nextPart')
    release(link, [64])
    expect(part()).toBe(1)
    notes(60, 62)
    expect(part()).toBe(1)
    notes(64)
    expect(part()).toBe(2)
  })

  test('as notas da parte anterior não adiantam a parte nova', async () => {
    const a = song()
    a.parts[0].autoSwitch = false
    const { c, notes, part } = await setup([a])
    notes(60, 62, 64)
    c.dispatch('nextPart')
    notes(60, 62)
    expect(part()).toBe(1)
    notes(64)
    expect(part()).toBe(2)
  })

  test('acorde único igual, segurado durante a pisada: não pula a parte nova', async () => {
    const { c, link, part } = await setup([song('a', { take: [[60, 64]], autoSwitch: true })])
    press(link, [60, 64])
    c.dispatch('nextPart')
    release(link, [60, 64])
    expect(part()).toBe(1)
  })
})

test('pisada um pouco atrasada em parte longa: ainda troca no lugar certo', async () => {
  const long = [60, 62, 64, 65, 67, 69, 71, 72]
  const { c, notes, part } = await setup([song('a', { take: long.map(n => [n]), autoSwitch: true })])
  notes(60)
  c.dispatch('nextPart')
  notes(62, 64, 65, 67, 69, 71)
  expect(part()).toBe(1)
  notes(72)
  expect(part()).toBe(2)
})

test('tecla que ficou presa em uma troca não impede as seguintes', async () => {
  const { c, link, notes, part } = await setup()
  press(link, [48]) // o "soltar" desta tecla nunca chega
  c.dispatch('nextPart')
  notes(60, 62, 64)
  expect(part()).toBe(2)
})

test('o acorde é medido pela hora do teclado, não pela hora em que o app o atendeu', async () => {
  const { link, clock, auto } = await setup([song('a', { take: [[60, 64], [60, 64]], autoSwitch: true })])
  link.receive([0x90, 60, 100], 1000)
  clock.t += 90 // o app demorou para desenhar a tela
  link.receive([0x90, 64, 100], 1010)
  release(link, [60, 64])
  expect(auto().progress).toBe(0.5)
})

test('cabo cai com a tecla apertada: depois de voltar, ainda troca', async () => {
  const { c, link, notes, part } = await setup()
  notes(60, 62)
  press(link, [48])
  link.setStatus('disconnected') // o "soltar" do 48 nunca chega
  link.setStatus('connected')
  await c.whenIdle()
  notes(64)
  expect(part()).toBe(1)
})

test('mostra o progresso, e só avisa a tela quando ele muda', async () => {
  const { views, link, notes, auto } = await setup()
  expect(auto()).toEqual({ state: 'following', progress: 0 })
  notes(60)
  expect(auto()).toEqual({ state: 'following', progress: 0.35 })
  const before = views.length
  link.receive([0xF8]); link.receive([0xB0, 1, 10])
  expect(views).toHaveLength(before)
})

test('avisa quando se perde', async () => {
  const { notes, auto } = await setup()
  notes(20, 30, 20, 30)
  expect(auto().state).toBe('lost')
})

test('depois de dispose nada mais acontece', async () => {
  const { c, link, views, notes } = await setup()
  c.dispose()
  const before = views.length
  notes(60, 62, 64)
  expect(link.sent).toEqual([])
  expect(views).toHaveLength(before)
})

describe('com o caminho gravado', () => {
  const PIANO = 0, CORDAS = 1, SOLO = 2, PAD = 3
  const recorded = (): Song => withRecording(
    { id: 'g', title: 'g', scene: 1, parts: [1, 2, 3, 4].map((group, i) => ({ id: `g${i}`, name: `t${i}`, group })) },
    [[PIANO, 60], [CORDAS, 70], [PIANO, 80], [SOLO, 90], [PIANO, 100]].map(([i, n]) => ({ partId: `g${i}`, notes: [[n], [n + 2], [n + 4]] })),
  )
  const passage = (n: number) => [n, n + 2, n + 4]

  test('vai e volta entre os timbres sem pedal', async () => {
    const { c, link, notes, part } = await setup([recorded()])
    const seen = [60, 70, 80, 90].map(n => { notes(...passage(n)); return part() })
    expect(seen).toEqual([CORDAS, PIANO, SOLO, PIANO])
    notes(...passage(100))
    expect(c.view.position).toEqual({ songIndex: 0, stepIndex: 4, partIndex: PIANO })
    await c.whenIdle()
    expect(link.sent.slice(-applyGroupMessages(MASKS[0]).length)).toEqual(applyGroupMessages(MASKS[0]))
  })

  test('desligado, o pedal segue o caminho', async () => {
    const { c, part } = await setup([recorded()], { auto: false })
    const seen = [1, 2, 3].map(() => { c.dispatch('nextPart'); return part() })
    expect(seen).toEqual([CORDAS, PIANO, SOLO])
  })

  test('depois de uma pisada, continua acompanhando no trecho certo', async () => {
    const { c, notes, part } = await setup([recorded()])
    c.dispatch('nextPart'); c.dispatch('nextPart')
    notes(...passage(60)) // notas da primeira vez no Piano, não desta
    expect(part()).toBe(PIANO)
    notes(...passage(80))
    expect(part()).toBe(SOLO)
  })

  test('em um timbre fora do caminho não acompanha; o pedal retoma', async () => {
    const { c, notes, part, auto } = await setup([recorded()])
    c.tapPart(PAD)
    notes(...passage(60))
    expect([part(), auto().state]).toEqual([PAD, 'none'])
    c.dispatch('nextPart')
    expect(part()).toBe(CORDAS)
    notes(...passage(70))
    expect(part()).toBe(PIANO)
  })
})
