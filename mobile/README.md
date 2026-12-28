# Setlist XPS-10X (Android)

App Expo para tablet e celular. Controla o Roland XPS-10X por USB e funciona sem internet.

## Conferir

```powershell
npm test
npx tsc --noEmit
```

## Gerar o APK

A pasta `android/` é gerada; não edite à mão. Rode o prebuild depois de mudar `app.json`, `plugins/`, `modules/` ou dependências.

```powershell
npx expo prebuild -p android --clean --no-install
$env:ANDROID_HOME = 'C:\Android\sdk'; npm run apk
```

O arquivo sai em `android/app/build/outputs/apk/release/app-release.apk`.

- `cmakeObjectPathMax=250` no script `apk` mantém os caminhos abaixo de 260 caracteres. Sem isso, o build falha no Windows.
- O APK usa a chave de teste do modelo do Expo. Trocar de chave exige desinstalar o app, o que apaga os dados: exporte o backup antes.

## Instalar no tablet

Com o tablet no USB e a depuração ligada. A Xiaomi pede para confirmar "Instalar" na tela do tablet.

```powershell
C:\Android\sdk\platform-tools\adb.exe install -r android\app\build\outputs\apk\release\app-release.apk
```

## Onde fica cada coisa

- `src/midi`: protocolo e conexão USB
- `src/pedal` e `modules/pedal-keys`: pedal (toque = parte, segurar = música)
- `src/auto`: gravação da música, com idas e voltas entre timbres, e acompanhamento das notas no show
- `src/show`: regras do show, troca automática e retomada da posição
- `src/data`, `src/state`: dados salvos no aparelho e backup
- `src/ui`, `src/app`: telas e rotas

## Versão antiga (PWA)

O app web foi retirado do projeto depois que este foi aprovado no teclado. O código dele está no histórico do git, no commit `9b3686a`. O backup exportado por ele é aceito em Ajustes → Importar backup.
