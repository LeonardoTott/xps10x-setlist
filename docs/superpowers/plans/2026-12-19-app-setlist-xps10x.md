# App de setlist XPS-10X — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** PWA para tablet Android que organiza setlists → músicas → partes e, no show, troca a cena e o Keyboard Switch Group do Roland XPS-10X por toque ou pedal Bluetooth.

**Architecture:** Núcleo puro em TypeScript (protocolo MIDI, intérprete do pedal, modelo de dados, navegação do show), testado com Vitest e sem dependência do navegador. Por cima, uma camada fina de Web MIDI (`XpsConnection`) e um `ShowController` que sincroniza o teclado com a posição do show. A UI é em Preact com rotas por hash; os dados ficam em IndexedDB; o app é publicado como PWA offline no GitHub Pages.

**Tech Stack:** Node 26, Vite, TypeScript (strict), Preact, Vitest + @testing-library/preact + jsdom, idb-keyval, vite-plugin-pwa, GitHub Actions → GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-19-app-setlist-xps10x-design.md`

## Global Constraints

- Rodar no Chrome do Android (tablet Xiaomi) como PWA instalada; funcionar 100% offline depois de instalada.
- Web MIDI só com `requestMIDIAccess({ sysex: true })` em HTTPS ou localhost.
- SysEx: `F0 41 10 01 06 09 <cmd> <endereço 4 bytes> <dados> <checksum> F7`; RQ1 = `11`, DT1 = `12`; checksum Roland = `(128 - soma(endereço+dados) % 128) % 128`.
- Cena de usuário N (1–256), no canal de controle ch (0–15): `B0|ch 00 55`, `B0|ch 20 (N-1)>>7`, `C0|ch (N-1)&7F`.
- Ler groups: RQ1 endereço `01 00 00 33`, tamanho `00 00 00 10`; resposta DT1 no mesmo endereço com 16 bytes = 8 pares (nibble alto, nibble baixo); bit0 = parte 1 … bit7 = parte R.
- Aplicar group: DT1 `01 00 (21+i) 00` = 0/1 para i = 0..7, intervalo de 15 ms entre mensagens; depois DT1 `01 00 00 1E` = índice da primeira parte ligada.
- Porta MIDI do teclado aparece como "JUNO-D" (aceitar também nomes com "XPS").
- O app nunca grava na memória permanente do teclado (só endereços da cena temporária `01 …`).
- Pedal: teclas `ArrowRight` (avançar) e `ArrowLeft` (voltar); toque = parte, segurar = música; `holdMs` padrão 700.
- Nas pontas (primeira/última parte, primeira/última música), voltar/avançar não faz nada.
- Modo show: toque simples numa parte troca o group na hora; sem botões de edição; tela sempre acesa (Wake Lock).
- Textos da interface em português do Brasil.
- Criar repositório no GitHub e publicar **somente com autorização explícita do usuário** no momento.

## Review Focus

1. **USB cai e volta no meio do show** → aviso vermelho enquanto desconectado; ao reconectar, reenviar cena e group atuais sem o usuário fazer nada. (Task 6)
2. **Teclado não responde à leitura de groups** (Rx Exclusive OFF, cabo instável) → usar as máscaras guardadas da última leitura daquela música; sem nenhuma, mostrar aviso e não enviar group. (Task 6)
3. **Parte aponta para um group vazio (máscara 0)** → não desligar todas as partes; não enviar nada e mostrar aviso. (Tasks 2 e 6)
4. **Pisadas rápidas enquanto a troca de música ainda está em andamento** → a tela acompanha cada pisada na hora e o teclado termina na última posição pedida, sem aplicar group da música anterior na cena nova. (Task 6)
5. **Setlist com música apagada da biblioteca, setlist vazia ou música sem partes** → modo show abre sem erro; música sem partes só troca a cena. (Tasks 4 e 5)

---

## Estrutura de arquivos

```
package.json, tsconfig.json, vite.config.ts, index.html
.github/workflows/deploy.yml        deploy no GitHub Pages
public/spike/index.html             página de teste (cópia do spike + log de teclas)
public/icons/                       ícones da PWA
src/midi/protocol.ts                bytes MIDI puros (montar/ler mensagens)
src/midi/connection.ts              Web MIDI: porta, envio, leitura com timeout, status
src/midi/padDecoder.ts              (Task 9) entende mensagens dos pads do teclado
src/pedal/pedal.ts                  intérprete toque × segurar
src/data/model.ts                   tipos e funções puras dos dados
src/data/storage.ts                 IndexedDB + backup JSON
src/show/showState.ts               navegação pura do show
src/show/showController.ts          sincroniza teclado com a posição do show
src/ui/App.tsx, src/ui/router.ts    shell e rotas por hash
src/ui/pages/*.tsx                  telas
src/main.tsx, src/styles.css
tests/**                            espelha src/
```

---

### Task 1: Projeto, repositório e validação no tablet

Gate do projeto: se o Chrome do tablet não enxergar o teclado, parar e voltar ao usuário (abordagem B, app nativo).

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `.gitignore`, `.github/workflows/deploy.yml`
- Create: `public/spike/index.html` (cópia de `spike/index.html` + log de teclado)
- Test: `tests/smoke.test.ts`

**Interfaces:**
- Produces: `npm run dev`, `npm test`, `npm run build` (saída `dist/`), página de teste em `<url>/spike/`.

- [ ] **Step 1:** `git init`, criar projeto Vite (Preact + TS), instalar `preact`, `idb-keyval`, dev deps `vitest`, `jsdom`, `@testing-library/preact`, `vite-plugin-pwa`, `@preact/preset-vite`, `typescript`. `vite.config.ts` com `base: './'` e `test.environment = 'jsdom'`. `.gitignore` com `node_modules`, `dist`.
- [ ] **Step 2:** `tests/smoke.test.ts`: `expect(1 + 1).toBe(2)`. Rodar `npm test` → PASS. Rodar `npm run build` → cria `dist/index.html`.
- [ ] **Step 3:** Copiar `spike/index.html` para `public/spike/index.html` e acrescentar um bloco "5. Pedal" que registra no log cada `keydown`/`keyup` do documento: `key`, `repeat`, e o tempo em ms desde o evento anterior (`performance.now()`). Pré-selecionar Model ID `01,06,09`.
- [ ] **Step 4:** `.github/workflows/deploy.yml`: no push para `main`, `npm ci && npm test && npm run build`, publicar `dist/` com `actions/upload-pages-artifact` + `actions/deploy-pages`.
- [ ] **Step 5:** Commit: `git add -A && git commit -m "scaffold: Vite + Preact + página de teste"`.
- [ ] **Step 6 (usuário):** Pedir autorização explícita ao usuário para criar o repositório público no GitHub dele (nome sugerido `xps10x-setlist`), dar push e ativar Pages (Source: GitHub Actions). Só seguir com o OK.
- [ ] **Step 7 (usuário, no tablet):** Roteiro para o usuário, com o teclado ligado por USB-C no tablet (USB Driver = GENERIC):
  1. Abrir `<url>/spike/` no Chrome → Conectar MIDI → trocar cena → ler groups → aplicar group 2. Esperado: som muda.
  2. Pedal no modo setas ←→, Continue Sending ligado: um toque e um segurar (~1,5 s) em cada lado.
  3. Apertar 3 pads de group diferentes no teclado.
  4. Copiar o log e enviar.
- [ ] **Step 8:** Registrar em `docs/superpowers/notes/2026-12-xx-tablet-results.md`: (a) MIDI funcionou? (b) sequência de eventos do pedal no toque e no segurar (há `repeat: true`? há pares down/up? intervalo entre repetições?) → valores de `holdMs` e `repeatGapMs`; (c) bytes enviados por cada pad. Se (a) falhar: parar e reportar ao usuário. Commit.

---

### Task 2: Protocolo MIDI

**Files:**
- Create: `src/midi/protocol.ts`
- Test: `tests/midi/protocol.test.ts`

**Interfaces:**
- Produces:
  - `type MidiBytes = number[]`
  - `rolandChecksum(bytes: number[]): number`
  - `sceneSelectMessages(channel: number, scene: number): MidiBytes[]` (lança `RangeError` fora de 0–15 / 1–256)
  - `keySwGroupsRequest(): MidiBytes`
  - `parseKeySwGroups(data: ArrayLike<number>): number[] | null` (8 máscaras, ou `null` se não for a resposta esperada)
  - `applyGroupMessages(mask: number): MidiBytes[]` (`[]` se `mask === 0`)
  - `partsInMask(mask: number): string[]` (rótulos `'1'..'7','R'`)
  - `PART_LABELS: readonly string[]`

- [ ] **Step 1: Testes que falham**, com valores validados no teclado:
```ts
const hex = (a: number[]) => a.map(b => b.toString(16).toUpperCase().padStart(2,'0')).join(' ')
test('cena 1 no canal 1', () => expect(sceneSelectMessages(0, 1).map(hex)).toEqual(['B0 00 55','B0 20 00','C0 00']))
test('cena 130 no canal 3', () => expect(sceneSelectMessages(2, 130).map(hex)).toEqual(['B2 00 55','B2 20 01','C2 01']))
test('cena fora da faixa', () => expect(() => sceneSelectMessages(0, 257)).toThrow(RangeError))
test('pedido de groups', () => expect(hex(keySwGroupsRequest())).toBe('F0 41 10 01 06 09 11 01 00 00 33 00 00 00 10 3C F7'))
test('resposta real do teclado', () => {
  const rx = 'F0 41 10 01 06 09 12 01 00 00 33 00 01 00 02 00 03 00 08 01 00 02 00 04 00 08 00 2F F7'.split(' ').map(h => parseInt(h,16))
  expect(parseKeySwGroups(rx)).toEqual([1,2,3,8,16,32,64,128])
})
test('ignora outras mensagens', () => expect(parseKeySwGroups([0xB0,0,85])).toBeNull())
test('aplicar group 1+2', () => {
  const m = applyGroupMessages(3).map(hex)
  expect(m).toHaveLength(9)
  expect(m[0]).toBe('F0 41 10 01 06 09 12 01 00 21 00 01 5D F7')
  expect(m[1]).toBe('F0 41 10 01 06 09 12 01 00 22 00 01 5C F7')
  expect(m[2]).toBe('F0 41 10 01 06 09 12 01 00 23 00 00 5C F7')
  expect(m[8]).toBe('F0 41 10 01 06 09 12 01 00 00 1E 00 61 F7')
})
test('current part = primeira ligada', () => expect(hex(applyGroupMessages(2)[8])).toBe('F0 41 10 01 06 09 12 01 00 00 1E 01 60 F7'))
test('máscara vazia não gera mensagens', () => expect(applyGroupMessages(0)).toEqual([]))
test('rótulos', () => expect(partsInMask(0b10000011)).toEqual(['1','2','R']))
```
- [ ] **Step 2:** `npx vitest run tests/midi/protocol.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `src/midi/protocol.ts` (a lógica já existe em `spike/index.html`: `checksum`, `dt1`, `rq1`, decodificação de nibbles).
- [ ] **Step 4:** Rodar de novo → PASS.
- [ ] **Step 5:** Commit `feat: protocolo MIDI do XPS-10X`.

---

### Task 3: Intérprete do pedal

Usa `holdMs`/`repeatGapMs` medidos na Task 1 como padrão em `DEFAULT_PEDAL`.

**Files:**
- Create: `src/pedal/pedal.ts`
- Test: `tests/pedal/pedal.test.ts`

**Interfaces:**
- Produces:
  - `type PedalAction = 'nextPart' | 'prevPart' | 'nextSong' | 'prevSong'`
  - `interface PedalOptions { holdMs: number; repeatGapMs: number }`, `DEFAULT_PEDAL: PedalOptions`
  - `createPedalInterpreter(opts: PedalOptions, emit: (a: PedalAction) => void): { keyDown(key: string, t: number, repeat: boolean): void; keyUp(key: string, t: number): void; tick(t: number): void }`

Algoritmo (o teste não o determina sozinho): uma "pisada" começa no primeiro `keyDown` da tecla e continua enquanto chegam eventos da mesma tecla com intervalo ≤ `repeatGapMs` (cobre tanto `repeat: true` quanto pares down/up repetidos do Continue Sending). Em `tick` ou no próximo evento: se a pisada dura ≥ `holdMs` e ainda não disparou, emite a ação de música **uma vez**. A pisada termina quando passa `repeatGapMs` sem evento depois de um `keyUp` (com `repeatGapMs === 0`, termina no próprio `keyUp`). Se terminou sem ter disparado música, emite a ação de parte. Outras teclas são ignoradas.

- [ ] **Step 1: Testes que falham** (com `opts = { holdMs: 700, repeatGapMs: 120 }`; os testes chamam `tick` para avançar o tempo):
  - `toque direito → ['nextPart']`: down(0), up(80), tick(300).
  - `toque esquerdo → ['prevPart']`.
  - `segurar com repeat → ['nextSong'] uma vez`: down(0,false), down a cada 50 ms com `repeat=true` até 1500, up(1500), tick(2000).
  - `segurar com pares down/up (Continue Sending) → ['nextSong'] uma vez`: pares a cada 60 ms de 0 a 1500, tick(2000).
  - `segurar dispara no limiar, não no soltar`: depois de down(0) e repetições até 750 e tick(750), `emit` já recebeu `'nextSong'`.
  - `dois toques separados → ['nextPart','nextPart']`: toques em 0 e 600.
  - `tecla 'a' ignorada → []`.
  - `repeatGapMs 0: toque emite no keyUp` sem precisar de `tick`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar `src/pedal/pedal.ts`.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: intérprete do pedal (toque × segurar)`.

---

### Task 4: Modelo de dados, armazenamento e backup

**Files:**
- Create: `src/data/model.ts`, `src/data/storage.ts`
- Test: `tests/data/model.test.ts`, `tests/data/storage.test.ts`

**Interfaces:**
- Produces:
```ts
interface Part { id: string; name: string; group: number }                 // group 1–8
interface Song { id: string; title: string; artist?: string; scene: number; parts: Part[]; groupMasks?: number[] } // groupMasks = última leitura do teclado (8 itens)
interface Setlist { id: string; name: string; songIds: string[] }
interface Settings { sceneChannel: number; holdMs: number; repeatGapMs: number } // sceneChannel 0–15
interface AppData { version: 1; songs: Song[]; setlists: Setlist[]; settings: Settings }
emptyData(): AppData
newId(): string                                   // crypto.randomUUID()
upsertSong(d: AppData, s: Song): AppData
deleteSong(d: AppData, id: string): AppData       // também remove o id de todas as setlists
upsertSetlist(d: AppData, s: Setlist): AppData
deleteSetlist(d: AppData, id: string): AppData
resolveSetlist(d: AppData, setlistId: string): Song[] // ignora ids que não existem mais
validateAppData(x: unknown): AppData              // lança Error com mensagem em PT se inválido
loadData(): Promise<AppData>                      // idb-keyval chave 'xps-data'; emptyData() se vazio
saveData(d: AppData): Promise<void>
exportBackup(d: AppData): string                  // JSON formatado
importBackup(text: string): AppData               // JSON.parse + validateAppData
```
- [ ] **Step 1: Testes que falham:**
  - `deleteSong` remove a música da biblioteca e de todas as setlists que a usavam.
  - `resolveSetlist` com um id inexistente no meio devolve só as músicas existentes, na ordem; setlist vazia → `[]`; setlist inexistente → `[]`.
  - `validateAppData` aceita `emptyData()`; rejeita `group: 9`, `scene: 0`, `scene: 257`, `version: 2` e `sceneChannel: 16`.
  - `importBackup('{lixo')` lança erro; `importBackup(exportBackup(d))` devolve `d`.
  - Uma música pode repetir o mesmo group em partes diferentes (Refrão, Verso, Refrão) e continua válida.
  - Storage (com `fake-indexeddb/auto` como dev dep): `saveData(d)` seguido de `loadData()` devolve `d`; o banco vazio devolve `emptyData()`.
- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar. O padrão de `settings` é `{ sceneChannel: 0, ...DEFAULT_PEDAL }` (importar de `src/pedal/pedal.ts`).
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: modelo de dados, IndexedDB e backup`.

---

### Task 5: Navegação do show (pura)

**Files:**
- Create: `src/show/showState.ts`
- Test: `tests/show/showState.test.ts`

**Interfaces:**
- Consumes: `Song` (Task 4), `PedalAction` (Task 3).
- Produces:
```ts
interface ShowPosition { songIndex: number; partIndex: number }
step(pos: ShowPosition, action: PedalAction, songs: Song[]): ShowPosition
goToPart(pos: ShowPosition, partIndex: number, songs: Song[]): ShowPosition
goToSong(pos: ShowPosition, songIndex: number, songs: Song[]): ShowPosition   // { songIndex, partIndex: 0 }; índice inválido → mesma posição
partIndexForGroup(song: Song, group: number, currentPartIndex: number): number | null // a mais próxima da atual; empate → a seguinte
```
- [ ] **Step 1: Testes que falham:**
  - `nextPart` na última parte → mesma posição; `prevPart` na primeira → mesma posição.
  - `nextSong` → `{ songIndex + 1, partIndex: 0 }`; na última música → mesma posição; `prevSong` na primeira → mesma posição.
  - Música sem partes: `nextPart`/`prevPart` não mudam nada; `nextSong` funciona.
  - `songs = []`: qualquer ação devolve a mesma posição, sem lançar erro.
  - `goToSong` de `{0, 2}` para a música 4 → `{4, 0}`; para a música atual → `{songIndex, 0}`; índice −1 ou ≥ total → mesma posição.
  - `partIndexForGroup` em [Refrão g3, Verso g1, Refrão g3, Final g4], atual 1, group 3 → 2; group 7 → `null`.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: navegação do show`.

---

### Task 6: Conexão MIDI e controlador do show

**Files:**
- Create: `src/midi/connection.ts`, `src/show/showController.ts`
- Test: `tests/midi/connection.test.ts`, `tests/show/showController.test.ts`

**Interfaces:**
- Consumes: Task 2 (protocol), Task 5 (`step`, `goToPart`, `ShowPosition`), Task 4 (`Song`).
- Produces:
```ts
// connection.ts
type ConnStatus = 'disconnected' | 'connected'
interface XpsLink {                                  // o que o controller usa (fácil de simular em teste)
  status: ConnStatus
  send(msgs: number[][], gapMs?: number): Promise<void>          // gapMs padrão 15
  readGroups(timeoutMs?: number): Promise<number[] | null>      // padrão 2000; null em timeout
  onStatus(cb: (s: ConnStatus) => void): () => void
  onMessage(cb: (data: Uint8Array) => void): () => void
}
class XpsConnection implements XpsLink { constructor(access: MIDIAccess) }
connectXps(): Promise<XpsConnection>   // requestMIDIAccess({ sysex: true }); porta cujo nome casa /JUNO-D|XPS/i; reage a onstatechange
// showController.ts
interface ShowView { position: ShowPosition; status: ConnStatus; warning: string | null; busy: boolean }
class ShowController {
  constructor(link: XpsLink, songs: Song[], sceneChannel: number,
              onView: (v: ShowView) => void,
              onGroupMasks: (songId: string, masks: number[]) => void)
  start(): Promise<void>                            // entra na música 0, parte 0
  dispatch(a: PedalAction): void
  tapPart(index: number): void
  tapSong(index: number): void                      // pula direto para a música (cena + parte 0)
  dispose(): void
}
```
Regras do controller (vêm do desenho):
- A posição muda e `onView` é chamado **imediatamente**; o teclado é sincronizado depois, numa fila em que só a **posição mais recente** importa.
- Entrar numa música: `sceneSelectMessages`, depois `readGroups()`. Se vier resultado: chamar `onGroupMasks` e usar. Se vier `null`: usar `song.groupMasks`; se também não houver, `warning = 'O teclado não respondeu. Confira o cabo e se Rx Exclusive está ON.'` e não enviar group.
- Aplicar parte: `applyGroupMessages(masks[group-1])`; se a máscara for 0, `warning = 'O group N desta cena está vazio.'` e não enviar nada.
- Status `disconnected` → `warning = 'Teclado desconectado'`; ao voltar para `connected`, reenviar cena + group da posição atual.
- Música sem partes: só envia a cena.

- [ ] **Step 1: Testes que falham** (`FakeLink` registra `send` e controla `readGroups` e o status):
  - `start` envia as 3 mensagens da cena da música 0 e depois as 9 do group da parte 0.
  - `dispatch('nextPart')` envia só as mensagens do novo group (sem cena).
  - `tapSong(3)` envia a cena da música 3 e o group da parte 0 dela; o view mostra `{3, 0}` na hora.
  - `readGroups` → `null` com `song.groupMasks` presente: usa o cache; sem cache: warning de "não respondeu", e nada de group é enviado.
  - Leitura bem-sucedida chama `onGroupMasks(song.id, masks)`.
  - Parte com group de máscara 0 → warning "vazio" e nenhum DT1 enviado.
  - Pisadas rápidas: `dispatch('nextSong')` duas vezes enquanto o primeiro `readGroups` ainda está pendente → o view mostra `songIndex 2` na hora; o resultado final enviado ao teclado é a cena da música 2 + o group da parte 0 dela; nenhum group é enviado depois da cena da música 2 com máscaras da música 1.
  - Status `disconnected` → warning; depois `connected` → reenvia cena + group atuais.
  - Connection (com `MIDIAccess` falso): escolhe a porta "JUNO-D"; `readGroups` resolve com as máscaras quando chega a resposta e com `null` depois do timeout (usar `vi.useFakeTimers`).
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: conexão MIDI e controlador do show`.

---

### Task 7: Telas de cadastro

**Files:**
- Create: `src/ui/router.ts`, `src/ui/App.tsx`, `src/ui/store.ts`, `src/ui/pages/SetlistsPage.tsx`, `src/ui/pages/SetlistEditPage.tsx`, `src/ui/pages/SongsPage.tsx`, `src/ui/pages/SongEditPage.tsx`, `src/ui/pages/SettingsPage.tsx`, `src/styles.css`; Modify: `src/main.tsx`
- Test: `tests/ui/router.test.ts`, `tests/ui/SongEditPage.test.tsx`

**Interfaces:**
- Consumes: Task 4 (dados e storage), Task 6 (`connectXps`, `XpsLink`), Task 2 (`sceneSelectMessages`, `applyGroupMessages`, `partsInMask`).
- Produces:
  - `parseRoute(hash: string): Route`, com `Route = { name: 'setlists' } | { name: 'setlist', id } | { name: 'songs' } | { name: 'song', id } | { name: 'settings' } | { name: 'show', setlistId }` (`'#/'` → setlists; desconhecido → setlists)
  - `useAppData(): [AppData, (d: AppData) => void]` em `store.ts` (carrega uma vez, salva a cada mudança)
  - `useXps(): { link: XpsLink | null; connect(): Promise<void> }` em `store.ts`

Conteúdo das telas (desenho, seção 6):
- **Setlists:** lista, criar, renomear, apagar (com confirmação) e botão "Iniciar show".
- **Setlist:** adicionar música da biblioteca, reordenar (subir/descer) e remover da setlist.
- **Músicas:** biblioteca, criar e apagar (com confirmação).
- **Música:** nome, artista, cena (1–256), partes (nome + group 1–8, adicionar/remover/subir/descer). Botão **"Ver groups do teclado"**: troca a cena, lê, mostra as partes de cada group (`partsInMask`) e salva em `groupMasks`. Botão **"Testar"** por parte: aplica o group no teclado.
- **Configurações:** canal de controle (1–16 na tela, 0–15 nos dados), `holdMs`, `repeatGapMs`, **Exportar backup** (download de `xps-setlist-backup-AAAA-MM-DD.json`) e **Importar backup** (se o arquivo for inválido, mostra o erro e mantém os dados atuais).
- Botão "Conectar teclado" e indicador de conexão no topo de todas as telas.

- [ ] **Step 1: Testes que falham:** `parseRoute('#/song/abc')` → `{ name: 'song', id: 'abc' }`; `parseRoute('#/xyz')` → setlists. Em `SongEditPage`: adicionar a parte "Refrão" com group 3 e salvar faz `upsertSong` receber essa parte; cena 300 mostra o erro "Cena deve ser entre 1 e 256" e não salva.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar as telas. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Verificação manual com `npm run dev` no navegador: criar 2 músicas e uma setlist, recarregar a página e conferir que os dados continuam lá; exportar e reimportar o backup.
- [ ] **Step 6:** Commit `feat: telas de cadastro`.

---

### Task 8: Tela do show

**Files:**
- Create: `src/ui/pages/ShowPage.tsx`, `src/ui/wakeLock.ts`
- Test: `tests/ui/ShowPage.test.tsx`

**Interfaces:**
- Consumes: `ShowController`, `ShowView` (Task 6), `createPedalInterpreter` (Task 3), `resolveSetlist` (Task 4), `useXps`/`useAppData` (Task 7).
- Produces: `keepScreenOn(): () => void` (Wake Lock; pede de novo em `visibilitychange`).

Layout (desenho, seção 6): fundo escuro, título da música atual grande e posição "3 / 14", botões grandes das partes na ordem com a atual destacada, "Próxima: <música>", botões "◀ Música anterior" / "Próxima música ▶" (toque simples; são também a alternativa se o "segurar" do pedal falhar), **listagem discreta das músicas da setlist** (faixa lateral estreita com número + título em texto pequeno e cor apagada, a atual destacada e visível com rolagem automática; toque simples numa música chama `tapSong`), faixa vermelha grande quando `warning !== null`, botão "Sair do show" (com confirmação). Nenhum botão de edição. Botão "Tela cheia" (Fullscreen API). O pedal é ligado com `keydown`/`keyup` em `window` + `setInterval(tick, 50)`; `preventDefault` nas setas.

- [ ] **Step 1: Testes que falham** (com `FakeLink`): `keydown`/`keyup` de `ArrowRight` com tick destaca a parte 2; tocar no botão da parte 3 a destaca; "Próxima música ▶" mostra a música seguinte; tocar na 4ª música da listagem lateral a torna a atual (título grande muda e o item fica destacado); quando `warning` é definido, a faixa mostra o texto; a página não tem nenhum botão com "Editar"/"Apagar".
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: tela do show com pedal`.

---

### Task 9: Acompanhar os pads do teclado

Pré-condição: os bytes dos pads registrados na Task 1, Step 8. **Se esses bytes não identificarem o group, pular esta task**, anotar isso no arquivo de notas e avisar o usuário (decisão do desenho).

**Files:**
- Create: `src/midi/padDecoder.ts`; Modify: `src/show/showController.ts`
- Test: `tests/midi/padDecoder.test.ts`, `tests/show/showController.test.ts`

**Interfaces:**
- Produces: `decodePadGroup(data: ArrayLike<number>): number | null` (group 1–8 ou `null`)
- Modifica o `ShowController`: em `link.onMessage`, se `decodePadGroup` devolver um group, a posição vai para `partIndexForGroup(...)` **sem enviar nada ao teclado** (ele já trocou sozinho).

- [ ] **Step 1: Testes que falham:** os bytes reais de cada pad capturados → o group certo; outras mensagens → `null`; no controller, a mensagem do pad do group 3 destaca a parte correspondente e não gera `send`.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit `feat: app acompanha os pads do teclado`.

---

### Task 10: PWA offline, publicação e teste de aceitação

**Files:**
- Modify: `vite.config.ts` (VitePWA: `registerType: 'autoUpdate'`, manifest `name: 'Setlist XPS-10X'`, `display: 'fullscreen'`, `orientation: 'landscape'`, `background_color`/`theme_color` escuros, ícones 192/512 em `public/icons/`)
- Test: build

- [ ] **Step 1:** Configurar o VitePWA e os ícones. `npm run build` → `dist/` contém `manifest.webmanifest` e `sw.js`.
- [ ] **Step 2:** `npm run preview` no navegador: no DevTools → Application, o service worker está ativo; marcar Offline e recarregar → o app abre.
- [ ] **Step 3:** `npm test` → tudo PASS. Commit `feat: PWA offline` e push (o repositório já foi autorizado na Task 1).
- [ ] **Step 4 (usuário, no tablet):** Roteiro de aceitação:
  1. Instalar o app (menu do Chrome → "Adicionar à tela inicial").
  2. Cadastrar 2 músicas reais com partes e montar uma setlist.
  3. Desligar o Wi-Fi e abrir o app.
  4. Iniciar o show e percorrer as partes e as músicas com o pedal.
  5. Desconectar e reconectar o USB no meio.
  6. Deixar o tablet parado 5 minutos e conferir que a tela não apaga.
  
  Coletar o resultado e os problemas encontrados.
