# Migração do app de setlist para Expo — Desenho

Data: 2026-12-27
Status: aprovado pelo usuário em 2026-12-27
Substitui, no desenho de 2026-12-19, só a plataforma (seções 3 e 4) e a hospedagem. Protocolo, regras do show e do pedal continuam valendo.

## Intenção
O usuário não quer mais usar o app como PWA. Quer um app Android instalado, o mais nativo possível.
Leitura nossa do porquê (não confirmada por ele): mais confiança no palco, sem depender do Chrome.

## Objetivos
- App Expo para tablet e celular Android, instalado por APK, 100% offline.
- As mesmas telas e o mesmo visual (escuro, âmbar, botões grandes), com navegação, botão voltar, diálogos e arrastar nativos.
- Show em tela cheia, sempre aceso. O teclado conecta ao plugar o cabo, sem botão obrigatório.
- Pedal igual a hoje: toque = parte, segurar = música.
- Importar o backup JSON exportado pelo PWA (mesmo formato, versão 1).

## Fora do escopo
iPhone, Play Store, Expo Go, nuvem, contas, recursos novos.

## Anti-objetivos
Os do desenho original, e mais um: mostrar "conectado" sem a porta USB estar de fato aberta.

## Abordagens
| | Abordagem | Troca |
|---|---|---|
| **A, escolhida** | Expo + `react-native-midi-api`, com USB em Kotlin próprio como plano B | Reaproveita a conexão atual quase inteira; a biblioteca é nova e precisa ser provada no teclado real |
| B | Expo + módulo MIDI próprio desde o início | Controle total; mais código nativo antes da primeira prova |
| C | Embrulhar o site atual em WebView | Mais rápido, mas não é nativo; descartada |

## Decisões
Do usuário: Expo; não usar mais como PWA; manter o visual atual.

Nossas:
- O app novo fica em `mobile/`. O PWA continua na raiz, congelado, até o usuário aprovar o app novo no teclado real. Só então é removido.
- A lógica pura (protocolo, pedal, modelo, show) é copiada com os testes dela.
- Pedal por módulo Kotlin local, que captura ← → na janela antes da navegação por foco. `expo-key-event` foi descartada porque depende de uma view com foco, e as setas movem o foco.
- `react-native-midi-api` ignora erros ao abrir a porta e ao enviar. O app abre as portas explicitamente e só fica "conectado" depois disso.
- Identificador do app: `com.xps10x.setlist`.

## Ordem e pontos de parada
1. APK de teste com teclado e pedal, provado no tablet pelo usuário. Se a biblioteca falhar, trocar só a camada USB pelo módulo próprio.
2. Telas.
3. Aprovação no teclado real; depois, remoção do PWA.
