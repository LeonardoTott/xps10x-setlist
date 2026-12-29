# Tela inicial e troca de setlist no palco — Plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** abrir o app em cartões grandes de setlist que levam direto ao palco, e trocar de setlist sem sair dele.

**Architecture:** o palco não é desmontado ao trocar: o mesmo `ShowController` recebe a nova lista de músicas por `open(songs)`. Assim, a fila de envios que já existe garante que nada da setlist anterior chegue depois da cena nova. A lista é uma `View` dentro do palco (não um `Modal`), para o pedal continuar na mesma janela. Os cartões são um componente só, usado na tela inicial e no palco.

**Tech Stack:** Expo 58, expo-router, React Native, TypeScript, Jest com React Native Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-28-tela-inicial-e-troca-de-setlist-design.md`

## Global Constraints

- Dados salvos e backup não mudam.
- Trocar de setlist abre sempre na primeira música; a retomada de até 6 horas continua como hoje.
- Abrir ou fechar a lista não envia nada ao teclado nem desliga o pedal.
- Textos: "Escolha a setlist", "Montar e ajustar", "Trocar setlist", "Fechar", "tocando", "sem músicas".
- Comandos rodam em `mobile/`: `npx jest <arquivo>` e `npx tsc --noEmit`.
- Sem commits durante a execução: o usuário ainda não pediu.

## Review Focus

1. Dois toques rápidos em um cartão: abre um palco só, não dois empilhados (Tarefa 3).
2. Teclado ainda lendo os groups da setlist anterior na hora da troca: a resposta antiga não vale para a nova (Tarefa 1).
3. Cabo solto com a lista aberta: o aviso continua à vista (Tarefa 4).
4. Trocar com o cabo solto: ao reconectar, vai a primeira música da nova setlist (Tarefa 1).
5. Voltar do Android a partir de Músicas ou Ajustes: vai direto aos cartões, sem parar antes em Setlists (Tarefa 3).

---

### Task 1: O controlador troca de setlist

**Files:** Modify `src/show/showController.ts`, `tests/show/showController.test.ts`.

**Interfaces — Produces:** `ShowController.open(songs: Song[]): Promise<void>` — troca a lista e vai para `positionAt(songs, 0, 0)`; mantém o Automático e a conexão.

- [x] Testes: `open` no meio do show envia só a cena e o primeiro group da nova; com uma leitura de groups pendente (`link.autoMasks = undefined`), a resposta antiga não é guardada nem aplicada, e o envio termina na nova; com o cabo solto, nada é enviado até reconectar; `setAuto(false)` continua desligado depois de `open`.
- [x] Rodar e ver falhar. Implementar reaproveitando `startAt`. Rodar e ver passar.

### Task 2: Cartões de setlist

**Files:** Create `src/ui/SetlistCards.tsx`, `tests/ui/SetlistCards.test.tsx`.

**Interfaces — Produces:** `SetlistCards(props: { current?: string; onPick: (setlistId: string) => void })`, lendo `useAppData()`. Cada cartão é um botão com nome acessível `"<nome>, <n músicas>"`, ou `"<nome>, sem músicas"`. O atual fica `selected` e mostra "tocando".

- [x] Testes: ordem da montagem; toque chama `onPick` com o id; vazia (ou só com músicas apagadas) desabilitada; `current` selecionado, com "tocando" só nele.
- [x] Rodar e ver falhar; implementar (duas colunas, uma em `useIsNarrow()`); rodar e ver passar.

### Task 3: Tela inicial e rotas

**Files:**
- Create `src/app/index.tsx`, `src/ui/screens/HomeScreen.tsx`, `tests/ui/HomeScreen.test.tsx`, `tests/app/routes.test.tsx`
- Move `src/app/(tabs)/index.tsx` → `src/app/(tabs)/setlists.tsx`
- Modify `src/app/(tabs)/_layout.tsx` (`name="setlists"`, `backBehavior="none"`, `<TopBar back />`), `src/ui/components.tsx` (`Page` ganha `wide?: boolean`), `tests/helpers/router.ts` (`navigate`)

**Interfaces — Consumes:** `SetlistCards`. **Produces:** `HomeScreen()`; rotas `/` (cartões), `/setlists`, `/songs`, `/settings`.

- [x] Testes da tela: o cartão chama `router.navigate('/show/<id>')`, que não empilha a mesma rota duas vezes; "Montar e ajustar" vai para `/setlists`; sem setlists, aparecem a explicação e o botão "Criar a primeira setlist", que vai para `/setlists`.
- [x] Testes de rota com os arquivos reais de `src/app`: `/` mostra os cartões; de `/setlists`, ir a `/songs` e voltar cai em `/`; dois `navigate` seguidos para o show e um voltar caem em `/`.
- [x] Rodar e ver falhar; implementar; rodar e ver passar.

### Task 4: Trocar no palco

**Files:** Modify `src/ui/screens/ShowScreen.tsx`, `src/ui/icons.tsx` (`IconSwap`), `tests/ui/ShowScreen.test.tsx`.

**Interfaces — Consumes:** `ShowController.open`, `SetlistCards`.

- [x] Testes:
  - "Trocar setlist" só aparece com mais de uma setlist.
  - Abrir e fechar (Fechar, setlist atual, voltar do Android): nada enviado, mesma música, pedal ligado o tempo todo, sem a pergunta de saída.
  - Com a lista aberta, o pedal muda de parte.
  - Escolher outra: primeira música dela, lista fechada, cena enviada. Ir e voltar: primeira música.
  - Depois da troca, reabrir a nova retoma o ponto dela; abrir a antiga começa do início.
  - Cabo solto com a lista aberta: o aviso aparece na lista.
- [x] Rodar e ver falhar. Implementar: `Stage` guarda `{ setlistId, name, songs }` em um estado só, trocado junto com `open`. Rodar e ver passar.

### Task 5: Fechamento

**Files:** Modify `mobile/README.md` se alguma descrição ficar errada.

- [x] `npx jest` e `npx tsc --noEmit` sem falhas.
- [x] `npm run apk` gera o APK com as rotas novas.
- [x] Revisão do diff completo contra a spec.
- [ ] No tablet, com o usuário: lista aberta no meio de uma música, com o pedal e o teclado reais.
