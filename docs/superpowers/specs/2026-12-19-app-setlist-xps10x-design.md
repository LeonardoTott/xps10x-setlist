# App de setlist para Roland XPS-10X — Desenho

Data: 2026-12-19
Status: rascunho para aprovação

## 1. Intenção e porquê

O usuário toca ao vivo com um **Roland XPS-10X**. Cada música do show é uma **cena** do teclado, e cada cena tem até 8 **Keyboard Switch Groups** (o "group select"), que são combinações de partes/timbres ligados. Hoje ele troca os groups pelos 8 pads do teclado, que **não têm nome**: precisa decorar qual pad é a Intro, qual é o Refrão etc.

O app é uma **"cola com nomes" e um controle remoto** para o palco:
- organiza **setlists → músicas → partes da música** (Intro, Verso, Refrão…);
- cada música está ligada a uma cena; cada parte, a um group dessa cena;
- no show, tocar na parte (ou pisar no pedal) faz o teclado trocar de group, e ao mudar de música o teclado troca de cena.

Os sons continuam sendo montados **no teclado**. O app não edita timbres; só seleciona.

**Sucesso:** no meio do show, o usuário olha o tablet de relance (pouca luz), vê em que música e parte está e qual vem depois, e troca de parte com o pé sem tirar as mãos do teclado.

## 2. Objetivos, não-objetivos e anti-objetivos

**Objetivos**
- Cadastrar músicas (nome, cena, lista ordenada de partes com nome + group).
- Cadastrar setlists (lista ordenada de músicas).
- Modo show: trocar música (cena) e parte (group) pelo toque ou pelo pedal Bluetooth.
- Funcionar **sem internet** no local do show.
- Rodar num **tablet Android Xiaomi** no Chrome, instalado como app (PWA).

**Não-objetivos**
- Editar timbres, efeitos ou cenas do teclado.
- Gravar qualquer coisa na memória permanente do teclado (o app só mexe na cena temporária).
- iOS, sincronização em nuvem, contas de usuário, vários teclados, playback de áudio.

**Anti-objetivos** (falhas mesmo que "funcione")
- O som mudar sem o usuário querer no palco (toque acidental, pisada interpretada errado).
- Teclado e tela ficarem desencontrados sem o usuário perceber.
- Depender de internet ou de qualquer servidor durante o show.
- A tela apagar no meio da música.

## 3. Restrições (validadas)

Validado no teclado real do usuário com a página de teste `spike/index.html` (descartável):

- **Conexão:** cabo USB-C na porta **USB COMPUTER** do teclado. No teclado: **USB Driver = GENERIC**, **Rx Exclusive = ON**, **Rx Program Change / Rx Bank Select = ON**. A porta aparece com o nome **"JUNO-D"** (mesmo driver do JUNO-D6).
- **Trocar de cena:** no **Scene Control Channel** do teclado, enviar CC0 = 85, CC32 = 0 (cenas de usuário 1–128) ou 1 (129–256), e Program Change = (cena − 1) & 0x7F. ✅ funcionou.
- **SysEx:** `F0 41 10 01 06 09 <cmd> <endereço 4 bytes> <dados> <checksum Roland> F7`. Model ID que funciona: **01 06 09** (o texto do manual cita 01 05 0A, que está errado). Device ID 10H.
- **Não existe comando para "ativar group N".** O app recria o group assim:
  1. **Ler** os 8 groups da cena atual: RQ1 endereço `01 00 00 33`, tamanho `00 00 00 10`. Resposta: 8 pares de nibbles (alto, baixo) → um byte por group = máscara de bits, bit0 = parte 1 … bit7 = parte R. ✅
  2. **Aplicar:** para cada parte i (0–7), DT1 em `01 00 (21+i) 00` com 0/1 (Keyboard Switch), e depois DT1 em `01 00 00 1E` = índice da **primeira parte ligada** (Current Part). Sem trocar a Current Part, o som não muda. ✅
- **O teclado manda MIDI quando o usuário aperta os pads** (visto no log); o conteúdo exato ainda não foi analisado.
- **Web MIDI com SysEx** só funciona em contexto seguro (HTTPS ou localhost) e no Chrome.
- **Pedal:** M-VAVE virador de página de 2 botões, conecta como **teclado Bluetooth** (HID). Modo escolhido: **setas ← →** com **Continue Sending ligado** (segurar = repetição da tecla).

**Riscos ainda não testados**
- O Chrome do tablet Xiaomi enxergar o teclado via USB (Web MIDI no Android).
- Alimentação: o teclado pode precisar de energia que o tablet não fornece pela USB; talvez seja preciso adaptador OTG com alimentação.
- Tempo de repetição do pedal com Continue Sending no tablet.

## 4. Abordagens consideradas

| | Abordagem | Prós | Contras |
|---|---|---|---|
| **A ✅ escolhida** | **App web instalável (PWA)** no Chrome, Web MIDI, dados no tablet | Reaproveita o protocolo já validado; rápido de construir; testável no PC | Precisa ser hospedado em HTTPS uma vez; depende do Web MIDI do Chrome Android |
| B | App Android nativo (Kotlin, `android.media.midi`) | Mais robusto, sem navegador | Mais lento, exige Android Studio, refaz o protocolo |
| C | Flutter/React Native com plugin MIDI | — | Suporte a SysEx incerto nos plugins; descartada |

O usuário escolheu **A**. Se o primeiro passo mostrar que o Chrome do tablet não enxerga o teclado, voltamos a B.

## 5. O que foi decidido (pelo usuário)

- Estrutura: **setlist → músicas → partes**; cada música = uma cena; cada parte = um group daquela cena.
- Os groups são configurados **no teclado**; no app só se escolhe qual group corresponde a cada parte.
- Pedal: **toque no direito** = próxima parte; **toque no esquerdo** = parte anterior; **segurar direito** = próxima música; **segurar esquerdo** = música anterior.
- No modo show, **toque simples** numa parte troca o group na hora (sem proteção de toque e segure).
- No modo show há uma **listagem discreta das músicas da setlist**; tocar numa música vai direto para ela (cena + primeira parte), sem precisar passar por próxima/anterior.
- Na **última parte**, avançar **não faz nada** (trava no final). Idem voltar na primeira parte.
- Plataforma: app web instalável (abordagem A), tablet Android Xiaomi.

## 6. Propostas minhas (o usuário pode corrigir)

**Dados**
- **Biblioteca de músicas** separada das setlists: a música é cadastrada uma vez e pode entrar em várias setlists.
- Música: nome, artista (opcional), número da cena de usuário (1–256), lista **ordenada** de partes. A mesma combinação pode aparecer mais de uma vez (ex.: Refrão → Verso → Refrão).
- Parte: nome livre + group (1–8).
- Configurações: Scene Control Channel (padrão = o que o usuário usou no teste), Device ID 10H, Model ID 01 06 09.
- Dados guardados no próprio tablet (IndexedDB), com **exportar/importar backup** em arquivo JSON, para não perder tudo se o tablet der problema.

**Modo show**
- Tela cheia, fundo escuro, botões grandes; parte atual bem destacada; nome da música atual e da **próxima música** visíveis.
- Ao entrar numa música: envia a cena, lê os 8 groups e aplica **a primeira parte** automaticamente.
- Pedal: decide **toque × segurar** sem nunca fazer as duas coisas. Um toque é tratado ao soltar; segurar passa de ~0,7 s (ou detecta a sequência de repetições do Continue Sending) e dispara **uma única** troca de música. Limiar ajustável nas configurações.
- **Acompanhar o teclado:** quando o usuário aperta um pad no teclado, o app identifica o group e destaca a parte correspondente (se houver mais de uma parte com o mesmo group, destaca a mais próxima da atual). *Decisão minha:* entra na v1 se as mensagens dos pads identificarem o group; se não identificarem, fica para depois e o app mostra apenas o que ele mesmo enviou (sem consultar o teclado periodicamente).
- Nas pontas da setlist (primeira/última música), voltar/avançar música **não faz nada**, igual às partes. *Decisão minha.*
- *Decisão minha:* se no teste do tablet o "segurar" do pedal não puder ser distinguido de toques rápidos com segurança, o pedal fica só para partes e a troca de música passa a ser pelo toque na tela; o usuário é consultado antes de adotar outra alternativa.
- **Indicador de conexão** sempre visível; se o USB cair, aviso grande e vermelho; ao reconectar, o app reenvia a cena e a parte atuais.
- **Tela sempre acesa** durante o modo show (Wake Lock).
- No modo show não há botões de edição, para evitar toques acidentais que mudem o setlist.

**Cadastro**
- Editor de música com botão **"Testar"** em cada parte (aplica o group no teclado) e **"Ver groups do teclado"** (lê a cena e mostra quais partes cada group liga), para ajudar a escolher o group certo.

**Hospedagem**
- **GitHub Pages** (HTTPS gratuito) na conta GitHub do usuário (confirmado que ele tem conta), em repositório público só com o código; os dados das setlists ficam no tablet. Criar o repositório e publicar só com autorização explícita dele, no momento de fazer.
- O teste do passo 1 no tablet usa essa mesma hospedagem; o usuário devolve os resultados copiando o log da página. Depois de instalado, o app funciona offline (service worker).

## 7. Deixado para o construtor

- Framework, estrutura de pastas e ferramentas de build/teste (sugestão: TypeScript + Vite, testes unitários para o protocolo MIDI e para a lógica do pedal).
- Visual detalhado das telas, dentro das propostas acima.
- Analisar o que o teclado manda quando os pads são apertados, para implementar "acompanhar o teclado".
- Tratamento de tempo entre mensagens SysEx (o teste usou 15 ms entre DT1 e funcionou).
- Primeiro passo do plano: **validar Web MIDI no tablet** (página de teste hospedada em HTTPS) e o comportamento do pedal, antes de construir as telas.
