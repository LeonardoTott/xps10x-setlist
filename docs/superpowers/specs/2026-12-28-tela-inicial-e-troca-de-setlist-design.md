# Tela inicial de setlists e troca de setlist no palco — Desenho

Data: 2026-12-28
Status: aprovado pelo usuário em 2026-12-28

## 1. Intenção e porquê

Hoje o app abre na lista de montagem: tocar no nome de uma setlist abre a edição, e o show começa por um botão pequeno ao lado. Para mudar de setlist no palco é preciso sair do show, confirmar e escolher outra.

**Sucesso (leitura nossa, o usuário não corrigiu):** ligar o tablet e estar pronto para tocar com um toque, sem risco de cair na edição, e mudar de repertório no meio do show sem sair do palco.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- O app abre em uma tela só com as setlists, em cartões grandes. Um toque entra no palco com aquela setlist.
- No palco, um botão troca de setlist.

**Não-objetivos**
- Mudar a montagem de setlists, as músicas ou os ajustes.
- Lembrar o ponto de cada setlist ao alternar entre elas.

**Anti-objetivos**
- Abrir a lista no palco mudar o som ou parar o pedal.
- Perder o ponto da música por abrir a lista e desistir.

## 3. Decidido pelo usuário

- Tela inicial com as setlists em tamanho grande; escolher uma já entra no palco.
- Botão no palco para alternar a setlist, com a lista aberta **sobre o palco**.
- Ao trocar, a setlist escolhida abre sempre **na primeira música**, mesmo que já tenha sido tocada.

As seções 5 a 7 são propostas nossas, abertas a correção.

## 4. Abordagens para a troca no palco

| | Abordagem | A favor | Contra |
|---|---|---|---|
| **1, escolhida pelo usuário** | Lista de cartões por cima do palco | Som e pedal continuam enquanto se escolhe; desistir não muda nada | Uma peça a mais no palco |
| 2 | Voltar aos cartões da tela inicial | Mais simples | O pedal para, e desistir faz perder o ponto do show |
| 3 | Pular para a próxima setlist a cada toque | Um toque só | Um toque sem querer muda o som; com três ou mais setlists, passa por cenas indesejadas |

## 5. Tela inicial

```
 ▪ Setlist XPS-10X                     ● Teclado conectado

 Escolha a setlist                      [ Montar e ajustar ]
 ┌───────────────────────┐ ┌───────────────────────┐
 │ Show                  │ │ Pedidos               │
 │ 18 músicas            │ │ 9 músicas             │
 └───────────────────────┘ └───────────────────────┘
 ┌───────────────────────┐
 │ Ensaio  (apagado)     │
 │ sem músicas           │
 └───────────────────────┘
```

- Duas colunas no tablet e uma no celular em pé, na mesma ordem da montagem. A tela rola se não couber.
- Setlist sem músicas aparece apagada e não abre o palco.
- Sem nenhuma setlist, a tela explica isso e oferece ir para a montagem.
- **Montar e ajustar** abre as três abas de hoje (Setlists, Músicas, Ajustes), sem mudança no conteúdo. O topo delas ganha **Voltar**, que leva à tela inicial; o voltar do Android faz o mesmo.
- **Sair do show** volta para a tela de onde o show foi aberto: normalmente os cartões. Quem iniciou pelo botão da montagem volta para a montagem.

## 6. Troca no palco

```
┌─────────────────────────────────────┐
│ Trocar setlist             [Fechar] │
│ ┌───────────────┐ ┌───────────────┐ │
│ │ Show          │ │ Pedidos       │ │
│ │ 18 músicas    │ │ 9 músicas     │ │
│ │ ● tocando     │ │               │ │
│ └───────────────┘ └───────────────┘ │
└─────────────────────────────────────┘
```

- O botão fica no topo da lista de músicas, junto ao nome da setlist. Não aparece se só existe uma setlist.
- Com a lista aberta, o som, o pedal e a troca automática continuam. Se a música mudar pelo pedal, o palco por trás acompanha.
- Escolher outra setlist muda na hora, sem perguntar: o teclado carrega a cena da primeira música e aplica o primeiro trecho.
- Tocar na setlist atual, em Fechar, fora dos cartões ou no voltar do Android só fecha a lista.
- O Automático ligado ou desligado continua como estava.

**Retomada:** continua como hoje. Se o Android fechar o app no meio do show, abrir a mesma setlist em até 6 horas volta ao ponto em que ela estava. O app guarda só a setlist que está no palco, então a que ficou para trás recomeça do início, como o usuário pediu.

## 7. Restrições

- O pedal só é ouvido na janela principal do app. A lista precisa ser desenhada dentro da tela do palco, e não como os diálogos de confirmação, que abrem outra janela e desligam o pedal.
- Ao trocar de setlist, nenhum envio pendente da anterior pode chegar ao teclado depois da cena nova.
- Os dados salvos e o backup não mudam.

## 8. O que os testes precisam cobrir

- Cartão abre o palco; setlist vazia não abre; tela sem setlists; Montar e ajustar e a volta.
- Abrir e fechar a lista não envia nada ao teclado, não muda a posição e deixa o pedal ligado.
- Trocar no meio do show, com troca de música ainda em envio: o teclado termina na primeira música da nova.
- Ir para outra setlist e voltar abre na primeira música; reabrir depois de o app fechar retoma o ponto.
- O voltar do Android com a lista aberta fecha a lista; com ela fechada, pergunta se quer sair.

Depois dos testes, a aprovação é no tablet, com o teclado e o pedal: abrir a lista no meio de uma música e usar o pedal com ela aberta.

## 9. Deixado para quem constrói

- O visual exato dos cartões, dentro do estilo atual do app.
- Como dividir o código; os cartões são os mesmos nas duas telas.
