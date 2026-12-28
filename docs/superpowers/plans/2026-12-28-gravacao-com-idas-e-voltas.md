# Gravação com idas e voltas — Plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** gravar a música inteira com qualquer ida e volta entre timbres e fazer o show (automático e pedal) seguir esse caminho.

**Architecture:** a música ganha `path`, uma lista de trechos. `songPath(song)` devolve esse caminho ou, sem ele, a lista de partes com as gravações antigas, e o show só conhece caminhos. A posição do show passa a ter o trecho (`stepIndex`) além do timbre que soa (`partIndex`). A tela de gravação usa o mesmo controlador com a música "sem gravação", e por isso o pedal ali anda pela lista.

**Tech Stack:** Expo 58, React Native, TypeScript, Jest com React Native Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-28-gravacao-com-idas-e-voltas-design.md`

## Global Constraints

- Versão dos dados continua 1; campos novos opcionais; backups atuais aceitos.
- Música sem `path` se comporta exatamente como hoje.
- A gravação salva só muda ao salvar outra.
- Textos em português, com os termos da spec: timbre, trecho, caminho.
- Comandos rodam em `mobile/`: `npx jest <arquivo>` e `npx tsc --noEmit`.
- Sem commits durante a execução: o usuário ainda não pediu.

## Review Focus

1. Refazer ou resetar com uma tecla apertada: a nota aberta não pode entrar no trecho novo (Tarefa 4).
2. Conexão recriada no meio da gravação: teclado e gravação continuam no mesmo timbre (Tarefa 4).
3. Remover timbres até sobrar um trecho só: a música volta a seguir a lista (Tarefa 1).
4. Sair do caminho e tocar de novo no timbre de onde se saiu: volta ao mesmo trecho, não a um posterior (Tarefa 3).
5. Regravar um trecho de uma gravação antiga: só aquela parte muda, e a música continua sem `path` (Tarefas 1 e 4).

---

### Task 1: Caminho nos dados

**Files:** Create `src/data/path.ts`, `tests/data/path.test.ts`. Modify `src/data/model.ts`, `tests/data/model.test.ts`.

**Interfaces — Produces:**
- `model.ts`: `interface Passage { partId: string; take?: number[][]; autoSwitch?: boolean }`, `Song.path?: Passage[]`. `applyTakes` sai.
- `path.ts`:
  - `songPath(song: Song): Passage[]`
  - `isRecorded(song: Song): boolean` — algum trecho com notas
  - `withoutRecording(song: Song): Song` — sem `path` e sem `take`/`autoSwitch` nas partes
  - `withRecording(song: Song, recorded: { partId: string; notes: number[][] }[]): Song` — último trecho sem notas; os outros com `autoSwitch: true`
  - `patchPassage(song: Song, index: number, patch: Partial<Omit<Passage, 'partId'>>): Song` — em `path` ou, sem ele, na parte
  - `prunePath(song: Song): Song` — tira trechos de partes removidas, junta vizinhos iguais, e tira `path` com menos de dois trechos

- [x] Testes: idas e voltas salvas na ordem; última sem notas; campos antigos retirados; música antiga vira lista; `patchPassage` nos dois formatos; vizinhos juntados com as notas em sequência e o `autoSwitch` do segundo; vizinho final sem notas; menos de dois trechos.
- [x] Testes de validação: aceita `path` válido; recusa trecho sem parte existente, nota 128, `autoSwitch` texto e `path` que não é lista.
- [x] Rodar e ver falhar; implementar; rodar e ver passar.
- [x] Medir o JSON de 100 músicas com 800 toques cada e anotar o tamanho na spec.

### Task 2: Gravador

**Files:** Modify `src/auto/recorder.ts`, `tests/auto/recorder.test.ts`.

**Interfaces — Produces:**
- `interface RecordedPassage { partIndex: number; notes: number[][] }`
- `createRecorder(o: { start: number; only?: boolean }): Recorder`
- `Recorder { add(attack): void; goTo(partIndex): void; redo(): number; reset(): void; readonly passages: readonly RecordedPassage[] }` — o último item é o atual; todos antes dele têm notas; `redo` devolve o timbre para onde voltar.

- [x] Testes: Piano → Cordas → Piano → Solo → Piano; passar sem tocar; pisar e voltar continua o trecho; `redo` com notas e sem notas; `redo` no primeiro trecho vazio; `reset`; `only` ignora o que se toca depois da troca, inclusive ao voltar.
- [x] Rodar e ver falhar; implementar; rodar e ver passar.

### Task 3: Show segue o caminho

**Files:** Modify `src/show/showState.ts`, `src/show/showController.ts`, `src/show/resume.ts`, `src/ui/screens/ShowScreen.tsx` e os testes deles.

**Interfaces — Produces:**
- `ShowPosition { songIndex: number; stepIndex: number; partIndex: number }`
- `positionAt(songs: Song[], songIndex: number, stepIndex: number): ShowPosition`
- `isOffPath(pos: ShowPosition, song: Song): boolean`
- `step`, `goToPart` e `goToSong` mantêm as assinaturas.

Regras de `goToPart`: mesmo timbre não muda nada; procura o timbre depois do trecho atual (fora do caminho, a partir dele, inclusive); depois o mais próximo atrás; se não existe, muda só `partIndex`.

- [x] Testes de estado: pedal nos dois sentidos com idas e voltas; toque à frente, só atrás e fora; saída e volta ao caminho; os testes atuais continuam valendo com `stepIndex` igual a `partIndex`.
- [x] Testes do controlador: Piano → Cordas → Piano → Solo → Piano troca sozinho nos quatro pontos; fora do caminho não acompanha; pedal segue o caminho com o Automático desligado.
- [x] Testes da retomada: volta ao mesmo trecho; posição antiga sem `stepIndex` é ignorada.
- [x] Testes da tela: "Agora: Piano (1 de 5)" e "Depois: Cordas" só em música com `path`; "Fim da gravação" no último; "fora da gravação" quando for o caso.
- [x] Rodar e ver falhar; implementar; rodar e ver passar.

### Task 4: Tela de gravação

**Files:** Create `src/ui/PathStrip.tsx`. Modify `src/ui/screens/RecordScreen.tsx`, `src/app/record/[songId].tsx`, `tests/ui/RecordScreen.test.tsx`.

**Interfaces — Produces:**
- `PathStrip(props: { items: { name: string; detail: string; on?: boolean }[]; onPress?: (index: number) => void; follow?: boolean })`
- `RecordScreen(props: { songId: string; passage?: number })`; rota `/record/<id>?passage=<n>`

- [x] Testes: caminho com ida e volta salvo; contagem ao vivo; Refazer com e sem notas, inclusive o timbre enviado ao teclado; Resetar cancelado e confirmado, com a gravação salva intacta; tecla apertada ao resetar não entra; aviso dos timbres de fora; regravar um trecho em música nova e antiga; e os testes atuais de cabo, saída e velocidade.
- [x] Rodar e ver falhar; implementar conforme a seção 6 da spec; rodar e ver passar.

### Task 5: Edição da música e lista

**Files:** Modify `src/ui/screens/SongEditScreen.tsx`, `src/ui/screens/SongsScreen.tsx`, os testes deles e `README.md`.

- [x] Testes: botão no topo, antes das partes; motivos "Salve a música para poder gravar.", "Cadastre ao menos duas partes para gravar.", "Salve as mudanças antes de gravar." e "Conecte o teclado para gravar."; "Gravada: 3 trechos" e "Gravar de novo"; tocar em um trecho mostra "Troca sozinha" e "Regravar"; gravação feita com a tela aberta sobrevive ao Salvar; remover timbre ajusta o caminho; "gravada" na lista de músicas.
- [x] Rodar e ver falhar; implementar conforme a seção 7 da spec; rodar e ver passar.

### Task 6: Verificação

- [x] `npx jest` inteiro e `npx tsc --noEmit` sem erros.
- [x] Ler o diff inteiro contra as seções 6 a 10 da spec.
- [ ] Fica para o usuário: aprovação no teclado real.
