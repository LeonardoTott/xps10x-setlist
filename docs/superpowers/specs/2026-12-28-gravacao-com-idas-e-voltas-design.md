# Gravação com idas e voltas entre timbres — Desenho

Data: 2026-12-28
Status: aprovado pelo usuário em 2026-12-28
Complementa `2026-12-28-troca-automatica-design.md`. Substitui a seção 6 (gravação) dele e, na seção 7, o que se refere a qual é a "próxima parte". O acompanhamento das notas, a troca ao soltar as teclas e a velocidade da troca não mudam.

Neste texto, **timbre** é a parte cadastrada na música (nome + group), e **trecho** é uma passagem por um timbre. Em Piano → Cordas → Piano há dois timbres e três trechos.

## 1. Intenção e porquê

O usuário vai e volta várias vezes entre os timbres de uma música. Hoje a gravação guarda um único conjunto de notas por timbre, na ordem da lista: voltar a um timbre apaga o que havia nele, e chegar ao último da lista encerra a gravação. No show, a troca automática só sabe ir para o próximo da lista.

Além disso, a tela de gravação tem pouca informação, não tem como resetar, e o botão que a abre fica escondido no fim da edição da música.

**Sucesso:** gravar a música do começo ao fim, com todas as idas e voltas, e depois tocá-la no show com os timbres mudando nos pontos certos, sem pisar no pedal.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Gravar o caminho inteiro da música, com qualquer sequência e repetição de timbres.
- No show, a troca automática e o pedal seguem esse caminho.
- Botão para resetar a gravação em andamento.
- Tela de gravação que mostre o que está acontecendo, com o botão de gravar bem visível na música.

**Não-objetivos**
- Montar ou reordenar o caminho à mão, ou editar nota por nota.
- Gravar áudio, tempo ou andamento.
- Guardar mais de uma gravação por música.

**Anti-objetivos**
- Perder uma gravação já salva sem o usuário ter salvado outra por cima.
- Mudar o comportamento de músicas sem gravação, ou das que já foram gravadas do jeito antigo.
- Trocar na hora errada: na dúvida, o app não troca.

## 3. Restrições

- Os dados ficam em um único registro no aparelho, e o Android limita o tamanho dele. Medido em 2026-12-28 com dados simulados: 100 músicas com 800 toques cada, metade acordes de três notas, ocupam 627 KB.
- Backups atuais precisam continuar sendo aceitos.
- O pedal só tem quatro comandos: parte anterior/próxima (toque) e música anterior/próxima (segurar).

## 4. Abordagens

| | Abordagem | A favor | Contra |
|---|---|---|---|
| **A, escolhida** | A música guarda o caminho: uma lista de trechos, cada um com seu timbre e suas notas | O app sempre sabe em que ponto da música está; a lista de timbres fica limpa | Muda gravação, show e dados |
| B | Repetir o timbre na lista (Piano, Cordas, Piano 2…) a cada volta | Quase não muda o show | Enche a edição e o show de botões repetidos |
| C | Guardar várias gravações em cada timbre, com o destino de cada uma | Mantém os dados perto do que são hoje | O app precisa adivinhar em qual das passagens está; é onde ele erraria |

O usuário decidiu o comportamento, e a abordagem A é escolha nossa: só ela permite ao pedal seguir a gravação sem adivinhar e sem repetir botões.

## 5. Decidido pelo usuário

- A gravação aceita ir e voltar entre os timbres quantas vezes for preciso.
- Um botão para resetar a gravação.
- Tela melhor, mais dinâmica e com mais informação; botão de gravar à vista.
- No show, com a música gravada, "próxima" no pedal **segue a gravação**, não a lista.

As seções 6 a 9 são propostas nossas, abertas a correção.

## 6. Gravação

```
Gravar música                                  ● Teclado conectado
Evidências

┌──────────────────────────────────────────────────────────────┐
│ ● GRAVANDO                                        4º trecho  │
│ SOLO                                              23 toques  │
└──────────────────────────────────────────────────────────────┘

Caminho gravado
 Piano 18  →  Cordas 9  →  Piano 12  →  [ Solo 23 ]

Trocar de timbre (ou use o pedal)
 [  Piano  ]   [  Cordas  ]   [▓▓ Solo ▓▓]

[ Refazer trecho ]  [ Resetar gravação ]
[ Salvar gravação ]                               Descartar
```

**Como grava**
- Ao abrir, o app carrega a cena e aplica o primeiro timbre. A gravação começa na primeira nota.
- Cada troca de timbre, pelo pedal ou pela tela, fecha o trecho atual e abre outro. Nenhum timbre encerra a gravação: ela só termina em Salvar, Descartar ou Resetar.
- Durante a gravação, o pedal anda pela **lista** de timbres, porque o caminho ainda não existe. Para pular direto a um timbre distante, toca-se nele.
- **Passar por um timbre sem tocar nada não conta.** Ir do Solo ao Piano pelo pedal, passando pelas Cordas, grava Solo → Piano. Por isso, pisar sem querer e voltar antes de tocar também continua o mesmo trecho.
- O trecho em que se salva é o último do caminho, mesmo sem notas: é o destino da troca anterior. As notas dele não são guardadas, porque não há troca depois.
- Vale a ordem das notas, não o tempo. A troca automática não atua durante a gravação.

**Situação mostrada**

| Situação | O que aparece |
|---|---|
| Nenhuma nota ainda | "Pronto. Toque para começar a gravar." |
| Gravando | "Gravando", timbre atual, número do trecho e toques contados ao vivo |
| Sem teclado | "Conecte o teclado para gravar."; o que já foi gravado continua ali e pode ser salvo |

O caminho rola sozinho para manter o trecho atual à vista.

**Botões**
- **Refazer trecho:** apaga as notas do trecho atual. Se ele ainda não tem notas, volta ao anterior, troca o teclado para o timbre dele e apaga as notas dele. Substitui o antigo "voltar a parte recomeça", já que voltar agora é tocar de novo.
- **Resetar gravação:** pergunta antes, apaga tudo o que foi gravado **agora** e volta ao primeiro timbre, pronto para recomeçar. A gravação já salva não muda.
- **Salvar gravação:** fica disponível quando há ao menos uma troca com notas antes dela. Substitui a gravação salva inteira.
- **Descartar:** sai sem salvar, perguntando antes se houver algo gravado, como hoje.
- Se algum timbre da música ficou fora do caminho, a tela avisa: "Solo ficou fora da gravação. No show, toque nele para usar."

## 7. Na edição da música

- **Gravar música** vai para o topo da tela, logo abaixo de nome, artista e cena, em um bloco próprio com a situação: "Ainda não gravada", ou "Gravada: 7 trechos", com o caminho à vista. Com gravação, o botão vira **Gravar de novo**.
- O botão continua exigindo música salva, dois timbres ou mais e teclado conectado. Quando falta algo, o motivo aparece no próprio bloco.
- Cada trecho do caminho, menos o último, mantém o que hoje existe por parte: **Troca sozinha** (ligado ao gravar) e **Regravar** só ele. Regravar um trecho termina na primeira troca de timbre e não muda o caminho.
- A linha de gravação que hoje fica em cada parte sai de lá.
- Mudar nome, group ou ordem dos timbres mantém a gravação. Remover um timbre remove os trechos dele; se dois trechos vizinhos ficarem com o mesmo timbre, viram um só, com as notas em sequência. Um timbre novo só entra no caminho ao gravar de novo.
- A lista de músicas mostra "gravada" nas que têm gravação.

## 8. No show

```
Agora: Piano (3 de 7)   →   Depois: Solo
▓▓▓▓▓▓▓▓░░  acompanhando                 Automático [ligado]
```

- A música começa no primeiro trecho do caminho. A troca automática, ao fim de cada trecho, vai para o trecho seguinte, qualquer que seja o timbre.
- **Pedal:** "próxima" vai para o próximo trecho e "anterior" para o trecho anterior, com o Automático ligado ou não. No último trecho, "próxima" não faz nada, como hoje na última parte.
- **Toque em um timbre:** vai para a próxima vez que ele aparece no caminho; se não aparece mais adiante, para a vez anterior mais próxima. O app continua acompanhando dali.
- **Toque em um timbre fora do caminho:** o som muda e o app não acompanha. "Próxima" segue para o trecho depois daquele em que se estava, e "anterior" volta a ele. Tocar de novo no timbre daquele trecho também volta a ele.
- Tocar no timbre que já está ativo não faz nada, como hoje.
- **Recomeçar**, ao lado do Automático, volta ao primeiro trecho da música atual e reenvia a cena, como ao trocar de música. Não pergunta antes e não muda a gravação. *(Pedido pelo usuário em 2026-12-28, depois do teste no teclado.)*
- Os botões de timbre continuam os mesmos, sem repetição. A linha "Agora / Depois" mostra o ponto da música.
- A proteção contra troca dupla, o "Use o pedal" quando o app se perde e a reconexão do cabo continuam iguais.
- Reabrir o app no meio do show volta ao mesmo **trecho**.

**Limite conhecido:** se a música for tocada em uma estrutura diferente da gravada, o app pode se perder ou trocar cedo, como hoje. O pedal e o toque continuam resolvendo.

## 9. Dados

- A música ganha um campo opcional: o caminho, uma lista de trechos com o timbre (pelo id da parte), as notas e "troca sozinha".
- **Música sem o campo:** o caminho é a lista de timbres na ordem cadastrada, com as notas que cada parte já tiver. Assim, músicas sem gravação e gravações antigas funcionam exatamente como hoje, e o show tem uma regra só.
- Ao salvar uma gravação nova, os campos antigos das partes daquela música são retirados.
- A versão dos dados continua 1. A validação do backup confere o campo novo, inclusive se cada trecho aponta para um timbre que existe.
- Uma posição de show salva antes da atualização é ignorada: o show começa do início.

## 10. O que os testes precisam cobrir

- Gravar Piano → Cordas → Piano → Solo → Piano, salvar e, no show, trocar sozinho nos quatro pontos.
- Passar por um timbre sem tocar; pisar sem querer e voltar; voltar ao timbre que já foi usado sem apagar nada.
- Refazer trecho com e sem notas; resetar, inclusive cancelando a pergunta; gravação salva intacta nos dois casos.
- Pedal seguindo o caminho com o Automático ligado e desligado; toque em timbre à frente, só atrás e fora do caminho.
- Música sem gravação e música com gravação antiga: mesmo comportamento de hoje.
- Remover um timbre que está no caminho; importar backup antigo, novo e com trecho inválido.

Depois dos testes, a aprovação é no teclado real, com uma música em que o usuário vai e volta.

## 11. Deixado para quem constrói

- Como dividir o código entre gravação, caminho e show.
- O visual exato, dentro do estilo atual do app, no tablet e no celular em pé.
