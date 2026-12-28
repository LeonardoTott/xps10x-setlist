# Troca automática de timbre — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O app acompanha as notas tocadas e troca sozinho para a próxima parte quando o usuário solta as teclas no fim da parte, mesmo com erros.

**Architecture:** As mensagens MIDI viram ataques (notas quase simultâneas) em `src/midi/notes.ts`. `src/auto/follower.ts` alinha esses ataques com a gravação da parte, e `ShowController` decide a troca. A gravação é feita em uma tela própria e fica guardada na própria parte.

**Tech Stack:** Expo 58, React Native 0.88, TypeScript 6, Jest 30 com `@testing-library/react-native`. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-28-troca-automatica-design.md`

## Global Constraints

- Trabalhar no branch `troca-automatica`. Caminhos e comandos abaixo são relativos a `mobile/`.
- Na dúvida, o app **não** troca. Trocar na hora errada é pior do que não trocar.
- A troca exige todas as teclas soltas. O pedal de sustain (CC64) não conta.
- O pedal e o toque funcionam sempre como hoje, com uma exceção: um `nextPart` do pedal até **1000 ms** depois de uma troca automática é ignorado.
- Nunca trocar de música sozinho. Nada é gravado na memória do teclado.
- `AppData.version` continua 1; todos os campos novos são opcionais.
- Textos da interface e comentários em português.
- Cada tarefa termina com `npx jest` e `npx tsc --noEmit` sem erros, e um commit.

## Review Focus

1. Salvar a música na tela de edição depois de gravar: as gravações não podem sumir (Tarefa 6).
2. Tecla enviada em dois canais por um group com vários timbres: conta uma vez, e só está solta quando os dois canais soltarem (Tarefa 3).
3. Várias mensagens MIDI no mesmo pacote, com relógio no meio ou status omitido: nenhuma nota se perde (Tarefa 3).
4. Cabo cai com uma tecla apertada, e o "soltar" nunca chega: depois de reconectar, a troca ainda funciona (Tarefa 7).
5. Aquecimento ou conversa no teclado antes da música: não troca, e o app acompanha quando a música começa (Tarefa 4).

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| `src/midi/notes.ts` (novo) | Bytes MIDI → notas → ataques e "todas soltas" |
| `src/auto/follower.ts` (novo) | Posição na gravação, estado e fim da parte |
| `src/auto/recorder.ts` (novo) | Junta os ataques de cada parte durante a gravação |
| `src/ui/screens/RecordScreen.tsx`, `src/app/record/[songId].tsx` (novos) | Tela de gravação |
| `src/data/model.ts` | Campos novos, validação e `applyTakes` |
| `src/show/showController.ts` | Troca automática e proteção contra troca dupla |
| `src/ui/screens/SongEditScreen.tsx`, `ShowScreen.tsx` | Controles e estado na tela |
| `src/midi/protocol.ts`, `src/ui/DiagnosticScreen.tsx` | Ordem e ritmo das mensagens |

---

### Task 1: Provar no teclado (ponto de parada)

Feita **pelo usuário**, com o app já instalado. Não há código.

- [ ] **Step 1:** Em Ajustes → Testar teclado e pedal, escolher uma cena com um group de vários timbres. Tocar e soltar uma tecla; depois um acorde de três notas.
- [ ] **Step 2:** Compartilhar o registro. Esperado: linhas `9x nn vv` ao apertar e `8x nn vv` ou `9x nn 00` ao soltar.
- [ ] **Step 3:** Anotar em `docs/superpowers/notes/2026-12-28-notas-do-teclado.md` (raiz do repositório) os canais usados por tecla e a forma do "soltar".
- [ ] **Step 4:** Tocar um acorde, soltar e aplicar outro group logo em seguida, com e sem sustain. Anotar se a cauda do som corta.

**Se nenhuma nota aparecer, parar aqui** e rever o desenho com o usuário.

### Task 2: Dados da gravação

**Files:** Modify `src/data/model.ts`; Test `tests/data/model.test.ts`

**Interfaces — Produces:**
```ts
export interface Part { id: string; name: string; group: number; take?: number[][]; autoSwitch?: boolean }
export interface Settings { sceneChannel: number; holdMs: number; repeatGapMs: number; autoSwitch?: boolean } // ausente = ligado
export function applyTakes(song: Song, takes: ReadonlyMap<string, number[][]>): Song // chave: Part.id
```

- [ ] **Step 1: Testes que falham**

```ts
test('gravação e escolha do automático passam pelo backup', () => {
  const d = sample()
  d.songs[0].parts[0] = { ...d.songs[0].parts[0], take: [[60, 64], [67]], autoSwitch: true }
  d.settings.autoSwitch = false
  expect(importBackup(exportBackup(d))).toEqual(d)
})
test.each([
  ['nota 128', (p: any) => { p.take = [[128]] }],
  ['ataque vazio', (p: any) => { p.take = [[]] }],
  ['gravação que não é lista', (p: any) => { p.take = 'x' }],
  ['autoSwitch texto', (p: any) => { p.autoSwitch = 'sim' }],
])('validateAppData rejeita parte com %s', (_, mutate) => {
  const d: any = JSON.parse(JSON.stringify(sample()))
  mutate(d.songs[0].parts[0])
  expect(() => validateAppData(d)).toThrow('Backup inválido')
})
test('settings.autoSwitch precisa ser booleano', () => {
  const d: any = sample(); d.settings.autoSwitch = 1
  expect(() => validateAppData(d)).toThrow('Backup inválido')
})
test('applyTakes grava, liga a troca e não mexe nas outras partes', () => {
  const s = song('r', [['Intro', 1], ['Verso', 2]])
  const r = applyTakes(s, new Map([['r-p0', [[60]]]]))
  expect(r.parts[0]).toEqual({ ...s.parts[0], take: [[60]], autoSwitch: true })
  expect(r.parts[1]).toEqual(s.parts[1])
})
```

- [ ] **Step 2:** `npx jest tests/data/model.test.ts` → falham só os novos.
- [ ] **Step 3:** Implementar os campos, a validação e `applyTakes`. `emptyData()` não muda.
- [ ] **Step 4:** Rodar de novo → passam. Commit `feat(mobile): gravação das notas nos dados da parte`.

### Task 3: Notas e ataques

**Files:** Create `src/midi/notes.ts`; Test `tests/midi/notes.test.ts`

**Interfaces — Produces:**
```ts
export interface NoteEvent { on: boolean; note: number; channel: number }
export function parseNotes(data: ArrayLike<number>): NoteEvent[]
export interface KeyTracker {
  receive(events: NoteEvent[], t: number): void
  flush(): void   // encerra o ataque aberto
  reset(): void   // esquece teclas apertadas e ataque aberto, sem avisar
}
export function createKeyTracker(cb: { onAttack(notes: number[]): void; onAllUp?(): void }): KeyTracker
```

Regras: a nota entra em um ataque só quando passa de "nenhum canal" para "algum canal". O ataque aberto aceita notas até **40 ms** depois da última e **100 ms** depois da primeira. Ele se encerra na próxima nota fora dessa janela, em `flush()` ou quando todas as teclas sobem, **antes** de `onAllUp`. Notas do ataque saem em ordem crescente, sem repetição. `onAllUp` só dispara na passagem de alguma para nenhuma tecla.

- [ ] **Step 1: Testes que falham**

```ts
import { createKeyTracker, parseNotes } from '../../src/midi/notes'

const on = (note: number, channel = 0) => ({ on: true, note, channel })
const off = (note: number, channel = 0) => ({ on: false, note, channel })
function setup() {
  const log: Array<number[] | 'soltou'> = []
  return { log, k: createKeyTracker({ onAttack: a => log.push(a), onAllUp: () => log.push('soltou') }) }
}

test('note on, note off e note on com velocidade 0', () => {
  expect(parseNotes([0x90, 60, 100])).toEqual([on(60)])
  expect(parseNotes([0x83, 60, 0])).toEqual([off(60, 3)])
  expect(parseNotes([0x93, 60, 0])).toEqual([off(60, 3)])
})
test('várias mensagens no pacote, com relógio no meio e status omitido', () => {
  expect(parseNotes([0x90, 60, 0xF8, 100, 64, 90, 0xB0, 64, 127, 0x80, 60, 0])).toEqual([on(60), on(64), off(60)])
})
test('SysEx, controles e pacote cortado não viram nota', () => {
  expect(parseNotes([0xF0, 0x41, 0x10, 0x60, 0xF7])).toEqual([])
  expect(parseNotes([0xB0, 64, 127])).toEqual([])
  expect(parseNotes([0x90, 60])).toEqual([])
})
test('acorde vira um ataque, em qualquer ordem', () => {
  const { log, k } = setup()
  k.receive([on(67)], 0); k.receive([on(60)], 20); k.receive([on(64)], 45)
  k.receive([off(60), off(64), off(67)], 300)
  expect(log).toEqual([[60, 64, 67], 'soltou'])
})
test('notas separadas são ataques separados', () => {
  const { log, k } = setup()
  k.receive([on(60)], 0); k.receive([on(62)], 90); k.receive([off(60), off(62)], 200)
  expect(log).toEqual([[60], [62], 'soltou'])
})
test('mesma tecla em dois canais conta uma vez e só solta quando os dois soltam', () => {
  const { log, k } = setup()
  k.receive([on(60, 0), on(60, 1)], 0); k.receive([off(60, 0)], 100)
  expect(log).toEqual([])
  k.receive([off(60, 1)], 101)
  expect(log).toEqual([[60], 'soltou'])
})
test('reset esquece a tecla presa; soltar tecla desconhecida não avisa', () => {
  const { log, k } = setup()
  k.receive([on(60)], 0); k.reset(); k.receive([off(60)], 10)
  expect(log).toEqual([])
})
```

- [ ] **Step 2:** `npx jest tests/midi/notes.test.ts` → falha por módulo inexistente.
- [ ] **Step 3:** Implementar `src/midi/notes.ts`. **Step 4:** Rodar → passam. Commit `feat(mobile): notas do teclado agrupadas em ataques`.

### Task 4: Acompanhamento da parte

**Files:** Create `src/auto/follower.ts`; Test `tests/auto/follower.test.ts`

**Interfaces — Produces:**
```ts
export interface Follower {
  hit(attack: number[]): void
  readonly state: 'following' | 'lost'
  readonly progress: number // 0 a 1
  readonly atEnd: boolean   // pode trocar assim que as teclas subirem
}
/** `seed`: ataques tocados logo antes de a parte começar. `take` tem ao menos um ataque. */
export function createFollower(take: number[][], seed?: number[][]): Follower
```

Algoritmo (já experimentado fora do projeto com os casos abaixo). `s[j]` é a pontuação de "já toquei `j` ataques da gravação", com `n = take.length`:

```ts
const EXTRA = -0.7, MISSED = -0.7, WINDOW = 8, MIN_MEAN = 0.3
// semelhança: c = notas em comum
// c === 0 e o ataque tem no máximo metade das notas do gravado → -1 (tecla esbarrada)
// senão → 1.5 * (2c / (tocadas + gravadas)) - 0.5
// início: s[0] = 0; s[j] = s[j-1] + MISSED
// a cada ataque x, com o = s anterior:
//   s[0] = 0
//   s[j] = max(o[j-1] + semelhança(x, take[j-1]), o[j] + EXTRA, s[j-1] + MISSED)
//   pos = menor j com s[j] máximo; ganho = s[pos] - melhor anterior
// W = min(WINDOW, n); média = média dos últimos W ganhos (1 se não houver)
// lost  = há ao menos min(4, W) ganhos e média < MIN_MEAN
// atEnd = pos === n && média >= MIN_MEAN && s[n] >= 0.5 * min(n, WINDOW)
// depois da semente: se pos === 0, esquecer os ganhos
```

- [ ] **Step 1: Testes que falham**

```ts
import { createFollower } from '../../src/auto/follower'

const C = [60, 64, 67], F = [65, 69, 72], G = [67, 71, 74], A = [57, 60, 64], D = [62, 65, 69], E = [64, 68, 71], X = [61, 66, 70]
const SONG = [C, G, A, F, C, G, F, G, A, E, F, C, D, G, E, C]
const RIFF = [[40], [43], [45], [47]]
const times = (p: number[][], k: number) => Array.from({ length: k }, () => p).flat()
/** Em quais ataques (a partir de 1) a troca estaria liberada. */
function ends(take: number[][], live: number[][], seed?: number[][]) {
  const f = createFollower(take, seed)
  return live.flatMap((a, i) => { f.hit(a); return f.atEnd ? [i + 1] : [] })
}

test.each<[string, number[][], number[][], number[]]>([
  ['execução perfeita', SONG, SONG, [16]],
  ['acorde errado', SONG, SONG.with(5, X), [16]],
  ['uma nota errada no acorde', SONG, SONG.with(5, [67, 70, 74]), [16]],
  ['três acordes errados seguidos', SONG, SONG.with(5, X).with(6, X).with(7, X), [16]],
  ['acorde faltando', SONG, SONG.toSpliced(5, 1), [15]],
  ['tecla esbarrada', SONG, SONG.toSpliced(5, 0, [61]), [17]],
  ['tecla esbarrada antes do último', SONG, SONG.toSpliced(15, 0, [61]), [17]],
  ['último acorde errado', SONG, SONG.with(15, X), [16]],
  ['último acorde não tocado', SONG, SONG.slice(0, 15), []],
  ['riff quatro vezes', times(RIFF, 4), times(RIFF, 4), [16]],
  ['riff com nota errada', times(RIFF, 4), times(RIFF, 4).with(6, [50]), [16]],
  ['riff com nota faltando', times(RIFF, 4), times(RIFF, 4).toSpliced(6, 1), [15]],
  ['riff uma vez a menos', times(RIFF, 4), times(RIFF, 3), []],
  ['oito acordes iguais com um a menos', times([C], 8), times([C], 7), []],
  ['outra música', SONG, times([X, [63, 66, 70], [58, 61, 65], [56, 60, 63]], 8), []],
  ['mesmos acordes em outra ordem', SONG, times([F, C, E, A, G, D], 6), []],
  ['aquecimento antes da música', SONG, [...times([[48], [50], [52], [53], [55]], 3), ...SONG], [31]],
  ['parte de um acorde só', [C], [X, [61], C], [3]],
])('%s', (_, take, live, expected) => expect(ends(take, live)).toEqual(expected))

test('pisada atrasada: a semente recupera o começo da parte', () => {
  expect(ends(SONG, SONG.slice(1), [E, C])).toEqual([15])
})
test('avisa que se perdeu e volta a acompanhar', () => {
  const f = createFollower(SONG)
  SONG.slice(0, 4).forEach(f.hit)
  expect(f.state).toBe('following')
  expect(f.progress).toBe(0.25)
  times([X], 6).forEach(f.hit)
  expect(f.state).toBe('lost')
  expect(f.atEnd).toBe(false)
  SONG.slice(10).forEach(f.hit)
  expect(f.state).toBe('following')
})
```

- [ ] **Step 2:** `npx jest tests/auto/follower.test.ts` → falha por módulo inexistente.
- [ ] **Step 3:** Implementar. **Step 4:** Rodar → passam. Se um caso falhar, ajustar as constantes, nunca o resultado esperado. Commit `feat(mobile): acompanhamento das notas com tolerância a erros`.

### Task 5: Gravação

**Files:** Create `src/auto/recorder.ts`, `src/ui/screens/RecordScreen.tsx`, `src/app/record/[songId].tsx`; Test `tests/auto/recorder.test.ts`, `tests/ui/RecordScreen.test.tsx`; Create `tests/helpers/play.ts`

**Interfaces**
- Consumes: `createKeyTracker`, `parseNotes`, `applyTakes`, `ShowController` como está hoje.
- Produces:
```ts
export interface Recorder {
  add(attack: number[]): void
  goTo(partIndex: number): void
  readonly count: number                  // ataques da parte atual
  takes(): Map<number, number[][]>        // só partes encerradas e com notas
}
export function createRecorder(o: { start: number; last: number; only?: boolean }): Recorder
export function RecordScreen(props: { songId: string; part?: number }): ReactNode
// tests/helpers/play.ts: aperta e solta o acorde (canal 1) no FakeLink
export function play(link: FakeLink, notes: number[]): void
```
- Rota: `/record/<songId>` grava tudo; `/record/<songId>?part=<índice a partir de 0>` regrava uma parte.

- [ ] **Step 1: Testes do gravador que falham**

```ts
import { createRecorder } from '../../src/auto/recorder'

test('avançar encerra a parte; a última e a que está em andamento não contam', () => {
  const r = createRecorder({ start: 0, last: 2 })
  r.add([60]); r.goTo(1); r.add([62]); r.add([64])
  expect(r.count).toBe(2)
  expect([...r.takes()]).toEqual([[0, [[60]]]])
  r.goTo(2); r.add([65])
  expect([...r.takes()]).toEqual([[0, [[60]]], [1, [[62], [64]]]])
})
test('voltar apaga a parte e recomeça', () => {
  const r = createRecorder({ start: 0, last: 2 })
  r.add([60]); r.goTo(1); r.add([62]); r.goTo(0)
  expect(r.takes().size).toBe(0)
  r.add([61]); r.goTo(1)
  expect(r.takes().get(0)).toEqual([[61]])
})
test('parte sem notas não substitui nada', () => {
  const r = createRecorder({ start: 0, last: 2 })
  r.goTo(1)
  expect(r.takes().size).toBe(0)
})
test('only grava só a parte pedida', () => {
  const r = createRecorder({ start: 1, last: 3, only: true })
  r.add([60]); r.goTo(2); r.add([62]); r.goTo(3)
  expect([...r.takes()]).toEqual([[1, [[60]]]])
})
```

- [ ] **Step 2:** Rodar → falha. Implementar `recorder.ts` → passam.
- [ ] **Step 3: Testes da tela que falham**, com a preparação de `SongEditScreen.test.tsx` (`connectXps` simulado) e o pedal simulado de `ShowScreen.test.tsx`. Música `a` com Intro, Verso e Refrão. Casos e asserções:
  - `grava e salva`: `play(link, [60])`, pedal `nextPart`, `play(link, [62])`, pedal `nextPart`, "Salvar gravação" → `parts[0].take` é `[[60]]`, `parts[1].take` é `[[62]]`, os dois com `autoSwitch: true`, `parts[2].take` é `undefined`, e `nav.back` foi chamado.
  - `descartar não muda nada`: depois de gravar, "Descartar" → `getData()` igual ao inicial.
  - `voltar com gravação pergunta`: `nav.pressBack()` mostra "Descartar a gravação?"; "Cancelar" continua na tela.
  - `sem teclado`: mostra "Conecte o teclado para gravar." e "Salvar gravação" fica desabilitado.
  - `part=1`: começa em Verso e só `parts[1].take` muda.
- [ ] **Step 4:** Implementar `RecordScreen`. Usa `ShowController` com `[song]` para cena, groups, pedal e toque; mudança de `position.partIndex` chama `tracker.flush()` e depois `recorder.goTo(i)`. Queda do cabo chama `tracker.reset()`. Salvar usa `updateData` com a música mais recente. Mostra a parte atual, a próxima e a contagem. Textos fixos:
  - Título: `Gravar trocas`
  - Ajuda: `Toque a parte e troque com o pedal antes de tocar a próxima. Não precisa ser no tempo: pode parar entre uma parte e outra.`
  - Contagem: `1 toque gravado` / `N toques gravados`
  - Última parte: `Esta é a última parte. Não precisa gravar.`
- [ ] **Step 5:** Criar a rota lendo `songId` e `part` de `useLocalSearchParams`. Rodar tudo → passa. Commit `feat(mobile): gravação das trocas`.

### Task 6: Gravações na edição da música

**Files:** Modify `src/ui/screens/SongEditScreen.tsx`; Test `tests/ui/SongEditScreen.test.tsx`

**Interfaces — Consumes:** rota `/record/...` (Tarefa 5), `Part.take`, `Part.autoSwitch`.

- [ ] **Step 1: Testes que falham**
  - `Gravar trocas abre a gravação`: música salva com duas partes → `nav.push` com `/record/a`.
  - `regravar uma parte`: parte 1 gravada, botão `Regravar parte 1` → `nav.push` com `/record/a?part=0`.
  - `com mudanças pendentes`: mudar o nome e tocar em "Gravar trocas" → aparece `Salve a música antes de gravar.` e `nav.push` não é chamado.
  - `sem teclado`: aparece `Conecte o teclado primeiro.` e `nav.push` não é chamado.
  - `não aparece` em música nova nem em música com uma parte.
  - `gravação feita com a tela aberta sobrevive ao Salvar` (Review Focus 1):
```ts
await act(async () => { await updateData(d => upsertSong(d, applyTakes(d.songs[0], new Map([['p0', [[60]]]])))) })
expect(nav.pressBack()).toHaveBeenCalled() // gravar não conta como mudança pendente
await type('Nome da música', 'Outro nome')
await press('Salvar'); await act(async () => {})
expect(getData().songs[0]).toMatchObject({ title: 'Outro nome', parts: [{ take: [[60]], autoSwitch: true }, {}] })
```
  - `desligar "troca sozinha" da parte 1 e salvar` → `autoSwitch: false`, e `take` continua.
- [ ] **Step 2:** Rodar → falham.
- [ ] **Step 3:** Implementar:
  - Quando a música salva muda, copiar `take` e `autoSwitch` dela para o rascunho, por `Part.id`.
  - "Mudou algo?" compara o rascunho com a música salva, sem `take`, mas com `autoSwitch`. Música nova compara com o rascunho vazio.
  - Em cada parte, menos a última: `Gravada` ou `Sem gravação`. Se gravada, `Pressable` com `accessibilityRole="switch"` e nome `Troca sozinha na parte N`, mais o botão `Regravar parte N`.
- [ ] **Step 4:** Rodar tudo → passa. Commit `feat(mobile): trocas gravadas na edição da música`.

### Task 7: Troca automática no controlador do show

**Files:** Modify `src/show/showController.ts`; Test `tests/show/autoSwitch.test.ts`

**Interfaces**
- Consumes: `createKeyTracker`, `parseNotes`, `createFollower`, `play`.
- Produces:
```ts
export interface AutoView { state: 'off' | 'none' | 'following' | 'lost'; progress: number }
export interface ShowView { position: ShowPosition; status: ConnStatus; warning: string | null; busy: boolean; auto: AutoView }
export interface ShowControllerOptions { sceneSettleMs: number; auto: boolean; now: () => number } // padrão: 150, false, Date.now
setAuto(on: boolean): void // em ShowController
```

Regras:
- Há acompanhamento quando a parte tem `take`, `autoSwitch === true` e não é a última. Senão, `none`. Automático desligado mostra `off` em qualquer parte, mas o acompanhamento segue por trás.
- Ao subir a última tecla: ligado, conectado e `follower.atEnd` → próxima parte.
- Todo acompanhamento recomeça ao mudar de parte. Troca manual dentro da música usa como semente os ataques dos últimos **1000 ms**; troca automática ou de música começa sem semente.
- `dispatch('nextPart')` até 1000 ms depois da troca automática é ignorado **uma vez**. Qualquer outra ação limpa essa proteção. `tapPart` nunca é ignorado.
- Queda do cabo: `tracker.reset()`, sem perder a posição do acompanhamento.
- `onView` só é chamado por causa de notas se `state` ou o progresso, arredondado a 5%, mudar.

- [ ] **Step 1: Testes que falham.** Música com três partes, groups 1, 2 e 3; as duas primeiras com `take: [[60], [62], [64]]` e `autoSwitch: true`. `now` controlado pelo teste, `sceneSettleMs: 0`, `auto: true`.

| Teste | Ação | Esperado |
|---|---|---|
| troca ao soltar | tocar 60, 62, 64 | `partIndex` 1 e `sent` = `applyGroupMessages(MASKS[1])` |
| espera soltar tudo | 60, 62, depois apertar 64 e 48 e soltar só 64 | `partIndex` 0; ao soltar 48, vira 1 |
| com nota errada | 60, 61, 64 | `partIndex` 1 |
| pedal por hábito | troca automática, +900 ms, `nextPart` | `partIndex` 1; outro `nextPart` → 2 |
| pedal depois do prazo | troca automática, +1100 ms, `nextPart` | `partIndex` 2 |
| voltar logo depois | troca automática, `prevPart` | `partIndex` 0 |
| desligado | `setAuto(false)`, tocar tudo | `partIndex` 0, `auto.state` `off` |
| desligar antes de soltar | 60, 62, apertar 64, `setAuto(false)`, soltar 64 | `partIndex` 0 |
| religar no meio | desligado: 60, 62; `setAuto(true)`; 64 | `partIndex` 1 |
| pisada atrasada | na parte 0, tocar 60; +200 ms `nextPart`; 62, 64 | `partIndex` 2 |
| cabo cai com tecla apertada | 60, 62, apertar 48, desconectar, conectar, 64 | `partIndex` 1 |
| última parte | na parte 2, tocar 60, 62, 64 | `partIndex` 2, `auto.state` `none` |
| depois de `dispose` | tocar tudo | nada enviado |

- [ ] **Step 2:** `npx jest tests/show/autoSwitch.test.ts` → falham.
- [ ] **Step 3:** Implementar. Os testes de `showController.test.ts` continuam passando sem mudança.
- [ ] **Step 4:** Rodar tudo → passa. Commit `feat(mobile): troca automática de parte ao soltar as teclas`.

### Task 8: Tela do show

**Files:** Modify `src/ui/screens/ShowScreen.tsx`; Test `tests/ui/ShowScreen.test.tsx`

**Interfaces — Consumes:** `ShowView.auto`, `setAuto`, `Settings.autoSwitch`.

- [ ] **Step 1: Testes que falham**
  - Interruptor `Automático` (`accessibilityRole="switch"`) começa ligado quando `settings.autoSwitch` está ausente.
  - Desligar mostra `Automático desligado`, grava `settings.autoSwitch: false`, e tocar a gravação inteira não muda de parte. Reabrir o show mantém desligado.
  - Mudar de música com ele desligado o mantém desligado.
  - Parte gravada mostra uma barra (`accessibilityRole="progressbar"`, nome `Acompanhando`). Depois de `play` da gravação inteira, Verso fica selecionado.
  - Perdido mostra `Use o pedal`. Parte sem gravação não mostra barra nem aviso.
- [ ] **Step 2:** Rodar → falham.
- [ ] **Step 3:** Implementar. O interruptor fica na barra do topo, com área de toque mínima de 48; a barra e os avisos ficam entre o título e as partes. Mudar o interruptor chama `setAuto` e **não** recria o controlador.
- [ ] **Step 4:** Rodar tudo → passa. Commit `feat(mobile): botão e estado da troca automática no show`.

### Task 9: Menos atraso (ponto de parada)

**Files:** Modify `src/midi/protocol.ts`, `src/show/showController.ts`, `src/ui/DiagnosticScreen.tsx`, `src/pedal/usePedalKeys.ts`; Test `tests/midi/protocol.test.ts`, `tests/ui/DiagnosticScreen.test.tsx`

**Interfaces — Produces:**
```ts
export type GroupOrder = 'atual' | 'rapida'
export const GROUP_SEND: { order: GroupOrder; gapMs: number } = { order: 'atual', gapMs: 15 }
export function applyGroupMessages(mask: number, order?: GroupOrder): MidiBytes[] // padrão: GROUP_SEND.order
```

- [ ] **Step 1: Teste que falha:** em `applyGroupMessages(0b00000110, 'rapida')`, os endereços vêm na ordem: partes 2 e 3 com valor 1, parte atual com valor 1, depois partes 1, 4, 5, 6, 7 e R com valor 0. As mensagens são as mesmas nove da ordem `atual`.
- [ ] **Step 2:** Implementar. O show envia groups com `GROUP_SEND.gapMs`. `TICK_MS` do pedal passa de 50 para 20.
- [ ] **Step 3:** Na tela de teste, painel `Velocidade da troca` com intervalo 15, 10, 5, 2 ou 0 ms e ordem `Atual` ou `Rápida`, usados só ali. Teste: com 5 ms e `Rápida`, tocar em um group envia `applyGroupMessages(mask, 'rapida')`.
- [ ] **Step 4:** Rodar tudo → passa. Commit `feat(mobile): teste da velocidade da troca`.
- [ ] **Step 5 (usuário):** Com o APK da Tarefa 10, achar o menor intervalo e a ordem que trocam certo **20 vezes seguidas**. Em Ajustes → Pedal, baixar "Intervalo máximo entre repetições" aos poucos e conferir se segurar ainda troca de música só uma vez.
- [ ] **Step 6:** Colocar em `GROUP_SEND` e `DEFAULT_PEDAL` só os valores aprovados, ajustando os testes que citam 120 ms. Os ajustes já salvos no aparelho não mudam sozinhos: o usuário altera em Ajustes. Commit `perf(mobile): troca de timbre mais rápida`.

### Task 10: APK e aprovação no teclado

**Files:** Modify `mobile/README.md` (citar `src/auto` em "Onde fica cada coisa")

- [ ] **Step 1:** `npx jest` e `npx tsc --noEmit` → sem erros.
- [ ] **Step 2:** Gerar o APK pelo README. Antes de instalar, o usuário exporta um backup.
- [ ] **Step 3 (usuário):** Gravar uma música em que a troca atrasa hoje e tocá-la: sem erros; com erros de propósito; com o Automático desligado; pisando por hábito junto da troca.
- [ ] **Step 4:** Se notas do mesmo acorde forem separadas, ajustar a janela de 40/100 ms da Tarefa 3. Commit `docs(mobile): troca automática`.
- [ ] **Step 5:** Depois da aprovação do usuário, concluir o branch com superpowers:finishing-a-development-branch.
