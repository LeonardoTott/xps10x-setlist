# Troca automática de timbre — Desenho

Data: 2026-12-28
Status: aprovado pelo usuário em 2026-12-28
Complementa os desenhos de 2026-12-19 e 2026-12-27. As regras do show e do pedal continuam valendo, salvo o que está dito aqui.

## 1. Intenção e porquê

Hoje a troca de parte (group) é feita pelo pedal Bluetooth ou pelo toque na tela. Em algumas músicas a troca sai atrasada. O usuário quer que, ao chegar em determinado momento da música, **quando ele soltar as teclas, o app troque sozinho** para o timbre da próxima parte.

Ele toca covers fiéis ao original: as notas antes de cada troca são **sempre as mesmas**, mas **ele pode errar** em algum ponto.

Parte do atraso é do próprio app. Pelo código, com os ajustes padrão, o som muda cerca de 0,25 a 0,3 s depois de tirar o pé: 120 a 170 ms esperando para saber se a pisada acabou, mais cerca de 120 ms entre as mensagens MIDI. É um cálculo, não uma medição.

**Sucesso:** o usuário toca a música inteira, com um ou outro erro, e os timbres mudam nos pontos certos sem ele pisar no pedal.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Gravar, uma vez por música, as notas de cada parte.
- No show, acompanhar a parte nota a nota, tolerando erros, e trocar ao soltar todas as teclas no fim dela.
- Ligar e desligar a troca automática **dentro do show**.
- Diminuir o atraso da troca, tanto pelo pedal quanto automática.

**Não-objetivos**
- Contar compassos, seguir clique ou ouvir a banda.
- Trocar de **música** sozinho.
- Trocar com uma mão ainda segurando notas (o usuário confirmou que solta todas as teclas).
- Editar nota por nota uma gravação; para corrigir, regrava-se a parte.

**Anti-objetivos**
- Trocar na hora errada. É pior do que não trocar: na dúvida, o app não troca.
- Pular uma parte porque o automático e o pedal agiram quase juntos.
- Piorar o que funciona hoje com o pedal ou com o toque.

## 3. Restrições

- **Ainda não provado:** o teclado enviar pela USB as notas apertadas e soltas. Sem isso, este desenho não funciona. É o primeiro passo.
- Uma cena com várias partes ligadas pode enviar a mesma tecla em mais de um canal MIDI. Isso conta como uma tecla só.
- "Soltar" pode chegar como Note Off (`8n`) ou como Note On com velocidade 0 (`9n xx 00`).
- Os dados ficam no AsyncStorage como um único JSON, e o Android limita o tamanho de cada registro. As gravações precisam ser compactas: só números de nota agrupados, sem o registro MIDI bruto.
- As mensagens de cena e de group continuam as já validadas. O app continua sem gravar nada na memória do teclado.

## 4. Abordagens

| | Abordagem | A favor | Contra |
|---|---|---|---|
| **A, escolhida pelo usuário** | Seguir a parte toda, comparando com a gravação | Aguenta erros no meio; sabe em qual repetição de um riff está | Mais trabalho; perde-se se a estrutura da música mudar |
| B | Reconhecer só o trecho final | Mais simples | Troca cedo se o trecho se repete na parte; erro no trecho final pesa mais |
| Descartada | Contar notas ou acordes | Muito simples | Um único erro desloca a contagem |
| Descartada | Contar compassos | É como o músico pensa | O app não sabe o início nem o andamento |

## 5. Decidido pelo usuário

- Seguir a parte toda.
- A troca acontece ao soltar **todas** as teclas.
- Erros durante a música precisam ser tolerados.
- Botão no show para ligar e desligar a troca automática.

As seções 6 a 9 são propostas nossas, abertas a correção.

## 6. Gravação

Na tela de edição da música:

```
Partes
1  Intro     group 1   ● gravada    troca sozinha [ligado]
2  Verso     group 2   ● gravada    troca sozinha [ligado]
3  Refrão    group 3   ○ última parte
                              [ Gravar trocas ]
```

- **Gravar trocas** aparece em música já salva, com duas partes ou mais, e exige o teclado conectado. Se houver mudanças não salvas, pede para salvar antes.
- Abre uma tela de gravação: carrega a cena, aplica a primeira parte e registra as notas. Cada avanço, pelo pedal ou pelo toque, encerra a gravação da parte atual e começa a da próxima.
- O que vale é a **ordem das notas, não o tempo**. Dá para parar, trocar com calma e seguir.
- Voltar uma parte apaga o que foi gravado nela **nesta sessão** e recomeça a parte.
- A **última parte** não é gravada, porque não há troca depois dela.
- Ao terminar: **Salvar** ou **Descartar**. Só ao salvar as gravações antigas são substituídas, e somente as das partes tocadas nesta sessão. Parte sem nenhuma nota mantém a gravação anterior.
- **Regravar parte** faz o mesmo para uma parte só.
- A gravação pertence à parte: mudar nome, group ou ordem a mantém; remover a parte a apaga.
- "Troca sozinha" vem ligado quando a parte é gravada, e pode ser desligado parte a parte.
- Durante a gravação, a troca automática não atua.

## 7. No show

```
[ INTRO ]  →  Verso
 ▓▓▓▓▓▓▓▓░░  acompanhando            Automático [ligado]
```

**Botão Automático**
- Fica sempre à vista no show e responde a um toque.
- Desligado, a troca é só pelo pedal e pela tela, como hoje. O app continua ouvindo as notas; ao religar no meio de uma parte, retoma o acompanhamento de onde você está.
- Vale para o show inteiro, inclusive ao mudar de música. O app lembra a última escolha.
- Desligar entre o fim da parte e a soltura das teclas cancela a troca pendente.

**Situações mostradas**

| Situação | O que aparece |
|---|---|
| Acompanhando | Barra andando com o progresso na parte |
| Perdido | "Use o pedal" |
| Automático desligado | Nada além do botão desligado *(o texto saiu em 2026-12-28, a pedido do usuário, para economizar espaço)* |
| Parte sem gravação, com "troca sozinha" desligada, ou última parte | Nenhuma barra |

**Como acompanha**
- Notas quase simultâneas formam um **ataque** (acorde), sem importar a ordem entre elas. Tempo e força não contam.
- A cada ataque, o app atualiza a posição mais provável na gravação, aceitando nota errada, a mais ou faltando. Uma tecla esbarrada não o faz saltar para longe.
- Em trechos repetidos, a posição só avança ataque a ataque. Ele não pula para uma repetição posterior só porque é parecida.
- Se poucos dos últimos ataques combinam com a gravação, passa a "perdido". Pode voltar a "acompanhando" sozinho se as notas voltarem a combinar com clareza.

**Quando troca**, com todas estas condições:
1. o Automático está ligado e a parte tem gravação e "troca sozinha" ligada;
2. o app está acompanhando, não perdido;
3. o último ataque da parte foi tocado, certo ou com erro, desde que os anteriores tenham combinado;
4. todas as teclas foram soltas.

O pedal de sustain não segura a troca: vale a tecla solta. Se o último ataque não for tocado, o app não troca.

**Pedal e toque**
- Continuam funcionando a qualquer momento e mandam mais que o automático.
- Depois de uma troca manual, o acompanhamento recomeça na nova parte, contando só o que for tocado a partir dali. *(Corrigido em 2026-12-28, depois da revisão: contar as notas de antes da pisada fazia o app trocar cedo ou pular uma parte quando duas partes seguidas usam o mesmo riff. Se a pisada sair atrasada, o app ainda se encontra; em partes muito curtas, pode esperar o pedal.)*
- **Proteção contra troca dupla:** um "próxima parte" do pedal até 1 s depois de uma troca automática é ignorado, porque é a mesma troca feita por hábito. "Parte anterior", o toque na tela e a troca de música nunca são ignorados.

**Queda do cabo:** o app esquece as teclas pressionadas. Ao reconectar, reenvia cena e parte como hoje e continua acompanhando de onde estava.

**Limites conhecidos**
- Se a banda repetir um trecho mais vezes do que na gravação, o app pode trocar cedo. Nesse caso, desligue o Automático.
- Se a banda repetir menos vezes, o app não troca, e a troca é pelo pedal.

## 8. Menos atraso

- Medir, no teclado real, até onde dá para baixar o intervalo entre mensagens (hoje 15 ms) e a espera do pedal (hoje 120 ms) sem falhar.
- Testar a ordem das mensagens: ligar as partes novas e mudar a parte atual primeiro, e desligar as antigas depois. O som só muda com a parte atual, que hoje vai por último.
- Os novos valores só viram padrão se passarem no teclado e no pedal reais. A distinção entre toque e segurar não pode piorar.
- O intervalo e a ordem podem ser escolhidos em Ajustes → Velocidade da troca e valem no show e na gravação. Sem escolha, continuam 15 ms e Atual.

## 9. Dados

- Cada parte ganha dois campos opcionais: a gravação (lista de ataques, cada um com seus números de nota de 0 a 127) e "troca sozinha".
- Os ajustes ganham um campo opcional: última escolha do Automático. Ausente significa ligado.
- Como tudo é opcional, dados e backups atuais continuam válidos na versão 1. Exportar e importar incluem as gravações, e a validação confere os campos novos.

## 10. Ordem e pontos de parada

1. **Provar no teclado.** Em Ajustes → Testar teclado e pedal, confirmar que apertar e soltar aparecem em "Recebido do teclado". Conferir também uma tecla com group de vários timbres, um acorde, e o som ao trocar logo depois de soltar, com e sem sustain. Se as notas não chegarem, **parar** e rever o desenho com o usuário.
2. **Acompanhamento** como lógica pura, com testes, antes de qualquer tela.
3. **Gravação.**
4. **Show:** troca automática, botão Automático e proteção contra troca dupla.
5. **Menos atraso**, medido no teclado.
6. **Aprovação no teclado real** com pelo menos uma música em que a troca atrasa hoje.

Casos que os testes do acompanhamento precisam cobrir: execução perfeita; nota errada, faltando e a mais; acorde tocado em outra ordem; riff repetido quatro vezes; último ataque errado; último ataque não tocado; música errada (nunca troca); teclas ainda pressionadas no fim; pisada logo depois da troca automática; desligar e religar no meio da parte.

## 11. Deixado para quem constrói

- O algoritmo de alinhamento e seus limites, desde que passem nos casos acima.
- A janela que junta notas em um ataque, ajustada com gravações reais.
- O visual exato, dentro do estilo atual do app.
