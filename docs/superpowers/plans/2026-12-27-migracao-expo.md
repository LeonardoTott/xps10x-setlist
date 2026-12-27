# Migração para Expo — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o PWA por um app Android nativo em Expo, com as mesmas funções e o mesmo visual.

**Architecture:** App novo em `mobile/`. A lógica pura vem do PWA sem mudança de comportamento. Duas bordas nativas ficam atrás de interfaces pequenas: USB MIDI (`XpsLink`) e pedal (`usePedalKeys`). As telas são refeitas em React Native com expo-router.

**Tech Stack:** Expo SDK 58 (React Native 0.88), TypeScript strict, expo-router, react-native-midi-api 0.2.0, módulo Expo local em Kotlin, AsyncStorage, react-native-svg, gesture-handler + reanimated, jest-expo + @testing-library/react-native.

**Spec:** `docs/superpowers/specs/2026-12-27-migracao-expo-design.md` (e o de 2026-12-19 para as regras do show)

## Global Constraints

- Só Android (tablet e celular). Application ID `com.xps10x.setlist`. Nome: `Setlist XPS-10X`.
- Nenhuma chamada de rede em execução; o APK leva o bundle JS dentro (build `release`).
- Não mudar bytes nem regras de `protocol.ts`, `pedal.ts`, `showState.ts` e `showController.ts`.
- Backup: JSON `version: 1`, validado por `validateAppData`; um arquivo do PWA importa sem conversão.
- Status "connected" só depois de `open()` ter sucesso na entrada e na saída.
- Porta aceita: `/JUNO-D|XPS/i`.
- Textos em português do Brasil. Cores e fontes: valores de `:root` em `src/styles.css`.
- Alvos de toque de no mínimo 44 dp; layout de celular abaixo de 640 dp de largura.
- PWA da raiz congelado: nada em `src/` muda até a Task 10.
- Não fazer push nem publicar sem autorização explícita do usuário.

## Review Focus

1. **Porta USB ocupada ou que não abre** → fica "desconectado" com mensagem, nunca "conectado". (Task 2)
2. **Cabo sai e volta durante o show** → reabre a porta nova e o controlador reenvia cena e group. (Task 2)
3. **Diálogo abre com o pedal pressionado** (o soltar se perde) → a pisada é descartada e não vira "segurar". (Task 3)
4. **App vai para segundo plano no meio do show e volta** → mesma posição, conexão reavaliada. (Task 8)
5. **Backup inválido ou cancelado** → os dados atuais ficam intactos e a mensagem explica. (Task 9)

## Estrutura (`mobile/`)

```
app.json, package.json, tsconfig.json
modules/pedal-keys/                 módulo Kotlin + index.ts
src/app/                            rotas (expo-router)
src/midi/{protocol,connection}.ts   src/pedal/{pedal,usePedalKeys}.ts
src/show/{showState,showController}.ts
src/data/{model,storage}.ts         src/state/store.ts
src/ui/                             tema, ícones, componentes, diálogo
tests/                              espelha src/
```

---

### Task 1: Projeto Expo com a lógica pura

**Files:** Create `mobile/` (template `blank-typescript@sdk-58`); copiar da raiz `src/midi/protocol.ts`, `src/pedal/pedal.ts`, `src/show/*.ts`, `src/data/model.ts`, `src/ui/search.ts` e os testes correspondentes.

**Interfaces — Produces:** os mesmos exports de hoje. `newId()` passa a usar `randomUUID` de `expo-crypto` (Hermes não garante `crypto.randomUUID`).

- [ ] Criar o projeto e configurar `jest-expo`; script `test` = `jest`, script `typecheck` = `tsc --noEmit`.
- [ ] Copiar os testes, trocando `vi.` por `jest.`; rodar e ver falhar por módulo ausente.
- [ ] Copiar os módulos; `npm test` passa com o mesmo número de testes desses arquivos na raiz.
- [ ] `npm run typecheck` sem erros. Commit.

### Task 2: Conexão MIDI nativa

**Files:** Create `mobile/src/midi/connection.ts`; Test `mobile/tests/midi/connection.test.ts`.

**Interfaces — Produces:** `XpsLink` igual ao atual; `class XpsConnection implements XpsLink` com `constructor(access)`, `ready: Promise<void>` (primeira tentativa de abrir terminou) e `error: string | null`; `connectXps(): Promise<XpsConnection>` com `requestMIDIAccess({ sysex: true })`.

- [ ] Portar os testes atuais (porta JUNO-D, leitura, timeout, reconexão) para portas falsas com `open()`.
- [ ] Testes novos:
  - `open()` rejeita → `status === 'disconnected'` e `error === 'Não foi possível abrir a porta USB do teclado. Desligue e ligue o cabo e tente de novo.'`
  - `open()` pendente → ainda `'disconnected'`; resolvido → `'connected'`.
  - porta removida enquanto `open()` está pendente → continua `'disconnected'`.
  - cabo volta como porta nova → `'disconnected'`, `'connected'`; o envio seguinte vai para a porta nova.
- [ ] Ver falhar, implementar (um contador de geração descarta aberturas antigas), ver passar. Commit.

### Task 3: Módulo do pedal

**Files:** Create `mobile/modules/pedal-keys/` (`expo-module.config.json`, `android/build.gradle`, `PedalKeysModule.kt`, `index.ts`), `mobile/src/pedal/usePedalKeys.ts`; Test `mobile/tests/pedal/usePedalKeys.test.tsx`.

**Interfaces — Produces:** módulo `PedalKeys` com `start()`, `stop()` e evento `onPedalKey: { key: 'ArrowLeft' | 'ArrowRight'; action: 'down' | 'up'; repeat: boolean; time: number }`, com `time` = `KeyEvent.eventTime` (ms, relógio `uptimeMillis`), e `now(): number` no mesmo relógio. Hook `usePedalKeys(opts: PedalOptions & { enabled: boolean }, onAction: (a: PedalAction) => void)`.

Nativo: envolver `activity.window.callback` e, em `dispatchKeyEvent`, consumir só `KEYCODE_DPAD_LEFT/RIGHT` enquanto ativo; `stop()` e `OnDestroy` restauram o callback original.

- [ ] Testes do hook com o módulo simulado: toque → `nextPart`; segurar 700 ms → um único `nextSong`; `enabled` vira `false` com a tecla pressionada → nenhuma ação, nem depois de 2 s; desmontar chama `stop()`.
- [ ] Ver falhar, implementar, ver passar. Commit.

### Task 4: Tela de teste e APK — PONTO DE PARADA

**Files:** Create `mobile/src/app/_layout.tsx`, `mobile/src/app/index.tsx`, `mobile/src/ui/DiagnosticScreen.tsx`; Test `mobile/tests/ui/DiagnosticScreen.test.tsx`.

A tela mostra: status e erro da conexão; canal (1–16) e cena (1–256) com "Trocar cena"; "Ler groups" com as partes de cada um; 8 botões de group; últimas ações do pedal; registro de mensagens recebidas em hexadecimal, com "Compartilhar registro".

- [ ] Testes: trocar cena envia os bytes de `sceneSelectMessages`; tocar num group lido envia `applyGroupMessages`; sem resposta mostra o aviso de Rx Exclusive.
- [ ] Implementar; testes e typecheck passam.
- [ ] `npx expo prebuild -p android`, depois `gradlew assembleRelease` → APK em `mobile/android/app/build/outputs/apk/release/`.
- [ ] **Usuário testa no tablet:** conecta, troca de cena, lê groups, troca de group com mudança de som, tira e recoloca o cabo, pedal com toque e segurar. Não seguir sem esse resultado.

### Task 5: Dados e estado

**Files:** Create `mobile/src/data/storage.ts`, `mobile/src/state/store.ts` e testes.

**Interfaces — Produces:** `loadData`, `saveData`, `exportBackup`, `importBackup` com as assinaturas atuais, sobre AsyncStorage (chave `xps-data`); `initStore`, `getData`, `setData`, `updateData`, `useAppData`, `useXps` como hoje. `initStore` também inicia a conexão.

- [ ] Testes: ida e volta dos dados; backup gerado pelo PWA importa; dado salvo corrompido gera erro e não é sobrescrito; gravações rápidas terminam na última versão.
- [ ] Implementar com gravações em fila. Commit.

### Task 6: Tema, componentes e diálogo

**Files:** Create `mobile/src/ui/{theme.ts,icons.tsx,components.tsx,confirm.tsx}` e testes.

**Interfaces — Produces:** `Button`, `Field`, `Panel`, `Row`, `SceneTag`, `GroupPads`, `ConnectionPill`, `ConnectionError`, ícones de hoje em `react-native-svg`, `askConfirm(options)`, `isConfirmOpen()`, `ConfirmHost`.

- [ ] Testes: `GroupPads` marca o group atual e mostra as partes; `askConfirm` resolve `false` no cancelar e no botão voltar, `true` no confirmar; só um diálogo por vez.
- [ ] Implementar com as fontes Atkinson Hyperlegible e Barlow Condensed embutidas. Commit.

### Task 7: Abas e telas de cadastro

**Files:** Create rotas `(tabs)/{index,songs,settings}.tsx`, `setlist/[id].tsx`, `song/[id].tsx` e `src/ui/{SongPicker,SortableList}.tsx`, com testes. A tela de teste passa a abrir por Ajustes → "Testar teclado e pedal".

- [ ] Portar os testes atuais de SongsPage, SongEditPage, SongPicker e reordenação.
- [ ] Teste novo: música com alterações não salvas pergunta antes de sair pelo botão voltar.
- [ ] Implementar com os textos atuais, sem as menções a Chrome e navegador. Commit.

### Task 8: Show

**Files:** Create `mobile/src/app/show/[setlistId].tsx`, `mobile/src/ui/ShowScreen.tsx` e testes.

- [ ] Portar os testes de ShowPage (pedal, toque, aviso de queda, sair com confirmação, setlist vazia ou inexistente).
- [ ] Testes novos: desmontar e montar retoma a posição; sair pelo botão apaga a posição; diálogo aberto desliga o pedal.
- [ ] Implementar com `expo-keep-awake`, barras do sistema ocultas só no show e botão voltar passando pela confirmação. Commit.

### Task 9: Ajustes e backup

**Files:** Create a tela de Ajustes com `expo-document-picker`, `expo-file-system` e `expo-sharing`; testes.

- [ ] Testes: importar válido pergunta e substitui; inválido mostra a mensagem e mantém os dados; cancelar o seletor não muda nada; exportar gera `xps-setlist-backup-AAAA-MM-DD.json`.
- [ ] Implementar. Commit.

### Task 10: APK final e retirada do PWA — PONTO DE PARADA

- [ ] Ícone e splash a partir de `public/icons/`; gerar o APK `release`.
- [ ] Combinar com o usuário a chave de assinatura definitiva: trocar de chave depois exige desinstalar, o que apaga os dados.
- [ ] Usuário importa o backup e ensaia um show completo em modo avião.
- [ ] **Só com o OK dele:** remover o PWA, o workflow do GitHub Pages e o `spike/`. Tirar a página do ar é uma pergunta separada.
