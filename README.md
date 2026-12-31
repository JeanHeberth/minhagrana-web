# MinhagranaWeb

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## API local de desenvolvimento (MG-217)

O `ng serve` (configuration `development`) e os builds `mobile` e `mobile-ios` falam com a API local na **porta 18089**
(`http://localhost:18089/api`; `10.0.2.2:18089` no emulador Android). Essa porta é dedicada a desenvolvimento e teste,
com banco descartável.

> A porta 8089 é a API da IDE, ligada ao Atlas (dados reais). Não aponte o front, o QA nem scripts para ela e não derrube esse processo.

Para subir a `minhagrana-api` na 18089, a partir da pasta do `minhagrana-api`, suba primeiro o MongoDB local do Compose
e depois a API (variáveis do `minhagrana-api`, conforme o README dela):

```bash
docker compose up -d --wait mongo
SERVER_PORT=18089 \
AUTH_COOKIE_SEGURO=false \
AUTH_ORIGENS_PERMITIDAS=http://localhost:4200 \
SPRING_MONGODB_URI='mongodb://localhost:27017/minha-granaDB?directConnection=true&retryWrites=true&w=majority' \
./gradlew bootRun
```

- `SPRING_MONGODB_URI`: URI completa do Mongo local do Compose; sobrescreve `MONGO_URI_NUVEM` mesmo que ela esteja no ambiente.
  O `directConnection=true` é necessário porque o replica set anuncia `mongo:27017` na rede interna do Compose.
  Se a porta 27017 estiver ocupada, use `MONGO_PORT=27018 docker compose up -d --wait mongo` e ajuste a porta na URI.
- `AUTH_COOKIE_SEGURO=false`: a API local fala HTTP e o cookie `Secure` não seria aceito.
- `AUTH_ORIGENS_PERMITIDAS`: origem exata do front (`http://localhost:4200` no `ng serve`). Se a origem mudar, ajuste a variável;
  para o app mobile acrescente `http://localhost` às origens (separadas por vírgula).

> **Atenção:** nunca aponte a API de desenvolvimento ou de QA para o Atlas/nuvem. Não use `MONGO_URI_NUVEM` nesse fluxo.
> Antes de subir, confira sem imprimir segredos (não use `echo` nas URIs, pois elas contêm senha):
>
> ```bash
> [ -n "$MONGO_URI_NUVEM" ] && echo "MONGO_URI_NUVEM definida (nuvem): NÃO suba a API assim sem SPRING_MONGODB_URI local"
> case "$SPRING_MONGODB_URI" in mongodb://localhost*) echo "SPRING_MONGODB_URI local: ok";; *) echo "SPRING_MONGODB_URI não é localhost: NÃO suba";; esac
> ```
>
> Nunca cole a URI da nuvem em issues, logs ou mensagens de chat.

## Homologação via Tailscale

Com o Tailscale conectado, execute `npm run start:homologacao` e acesse
`http://localhost:4200`. Para gerar o build, execute `npm run build:homologacao`.

A base da API é `http://100.83.72.100:9999/minhagrana-api/api`. O prefixo
`/minhagrana-api` corresponde ao contexto da aplicação no Tomcat.

No servidor da API, inclua em `AUTH_ORIGENS_PERMITIDAS` a origem exata do front
(protocolo, host e porta, sem barra final). Para a execução local padrão, use
`AUTH_ORIGENS_PERMITIDAS=http://localhost:4200`. Configure `AUTH_COOKIE_SEGURO=false`
somente na homologação com HTTP via Tailscale.

Essas variáveis são responsabilidade de quem opera o servidor. O front envia as
requisições de auth com `withCredentials: true`; por isso a origem do front precisa
estar exatamente em `AUTH_ORIGENS_PERMITIDAS`.

Limitação conhecida: a API emite o cookie `refreshToken` com `SameSite=Strict`. Com o
front em `http://localhost:4200` e a API em `http://100.83.72.100:9999`, os sites são
diferentes (cross-site) e o navegador tende a descartar esse cookie. O login pode
responder, mas a renovação da sessão (refresh) não funcionará até o PO decidir a
abordagem (por exemplo, servir o front pelo mesmo host da API ou ajustar o cookie).

### Rotas internas no Tomcat (fallback de SPA)

Os builds `production` e `homologacao` levam `tomcat/META-INF/context.xml` e
`tomcat/WEB-INF/rewrite.config`, que fazem o Tomcat devolver o `index.html` nas rotas internas.
Não é preciso ajustar o servidor. Para conferir num Tomcat local descartável:

```bash
npm run build:homologacao -- --base-href /minhagrana-web/
npm run test:tomcat
```

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## App Android (Capacitor)

O app Android embrulha o Angular com o Capacitor (`capacitor.config.ts`, projeto nativo em `android/`).

Requisitos: Node, JDK 21 e Android SDK com `platforms;android-37.0` e `build-tools;37.0.0`
(`ANDROID_HOME` ou `ANDROID_SDK_ROOT` apontando para o SDK).

Gerar o `.apk` de debug:

```bash
npm ci
npm run mobile:apk        # ng build --configuration mobile -> cap sync android -> gradlew assembleDebug
```

O arquivo sai em `android/app/build/outputs/apk/debug/app-debug.apk` (ignorado pelo Git). Para instalar no emulador:

```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n br.com.minhagrana.app/.MainActivity
```

O build usa a configuration `mobile` (`src/environments/environment.mobile.ts`), cuja API é `http://10.0.2.2:18089/api`
(`10.0.2.2` é o localhost da máquina vista pelo emulador). Os elementos interativos mantêm `data-testid` estáveis para o Appium.

API para o app (variáveis do `minhagrana-api`):

- `AUTH_COOKIE_SEGURO=false`: a API local fala HTTP e o cookie `Secure` não seria aceito. Em produção (HTTPS) mantenha `true`.
- `AUTH_ORIGENS_PERMITIDAS` deve incluir `http://localhost` (origem do app, `androidScheme: 'http'`) além das origens web, por exemplo
  `http://localhost:4200,http://localhost`. As chamadas saem pelo cliente HTTP nativo do Capacitor (`CapacitorHttp`), então o WebView não
  aplica CORS nem o `SameSite=Strict` entre `http://localhost` e `10.0.2.2`; a origem fica liberada mesmo assim, por segurança.
- O access token fica só em memória. O refresh token é o cookie HttpOnly `refreshToken`, guardado no armazenamento de cookies privado
  do app (inacessível ao JavaScript e a outros apps); ao reabrir o app, a sessão é restaurada por `POST /auth/refresh`.
- O botão voltar do Android navega no histórico e fecha o app nas telas raiz (`/` e `/login`).

O CI (`.github/workflows/ci.yml`, job `apk`) gera o mesmo `.apk` e o publica como artefato `minhagrana-debug-apk`.

Os testes unitários Android rodam no job `build` do CI, o check obrigatório da `main`: um teste falhando reprova o PR.
Para rodar o mesmo localmente, depois do `npm ci`:

```bash
./node_modules/.bin/ng build --configuration mobile
./node_modules/.bin/cap sync android
cd android && ./gradlew testDebugUnitTest
```

## App iOS (Capacitor)

O MinhaGrana (`br.com.minhagrana.app`) usa o mesmo build Angular mobile do Android.
O projeto em `ios/App/App.xcodeproj` tem como alvo iOS 16 ou superior.
Usamos Swift Package Manager porque o Capacitor 9.2 e o plugin `@capacitor/app` já fornecem `Package.swift`.

No macOS, use Node 26 (ou 24 a partir de 24.15), npm e Xcode completo selecionado em
Command Line Tools. Instale o runtime iOS e crie um simulador chamado `iPhone 18 Pro` no Xcode.
A configuração de referência do MG-181 usa Node 26.12.0, Xcode 27.3 e iOS 27.3.
CocoaPods 1.17.0 está instalado no Mac de referência, mas é opcional.

```bash
npm ci
npm run mobile:ios:check  # consulta Node, Xcode, SDK, CocoaPods, runtimes e dispositivos
npm run mobile:ios:sync   # ng build --configuration mobile e cap sync ios
npm run mobile:ios:open   # sincroniza e abre o projeto no Xcode
npm run mobile:ios        # atalho para mobile:ios:open
npm run mobile:ios:run    # sincroniza, compila e executa no iPhone 18 Pro
```

Para compilar pelo terminal após o sync, sem abrir o Xcode, execute na raiz do repositório

```bash
xcodebuild -project ios/App/App.xcodeproj -scheme App \
  -destination 'platform=iOS Simulator,name=iPhone 18 Pro' build
```

O simulador dispensa conta paga. A distribuição pelo TestFlight exige adesão paga
ao Apple Developer Program (ver "CI e TestFlight").

### CI e TestFlight (MG-185)

O workflow `.github/workflows/ios.yml` tem dois jobs:

- `ios` (push em `main`/`develop` e PRs): compila o app para aparelho **sem assinatura** e sem secrets.
- `testflight` (somente manual): **Actions > iOS > Run workflow**. Com "enviar" desmarcado, gera o archive e o `.ipa`
  assinados para validar certificado e perfil; marcado, envia ao TestFlight. O botão só aparece depois que o
  workflow estiver na branch padrão (`main`).

Configure em **Settings > Environments > testflight** (restrinja a `main` e `develop` e exija aprovação). Nenhum
destes valores entra no repositório.

No workflow iOS e na action `preparar-ios`, as actions são fixadas pelo SHA do commit, com a versão em comentário:
para atualizar, troque os dois juntos. O job `testflight` não guarda o token no checkout nem usa o cache npm.
`npm run test:workflow` confere essas regras.

| Nome | Tipo | Conteúdo |
|---|---|---|
| `IOS_DISTRIBUTION_CERTIFICATE_BASE64` | secret | `.p12` do certificado Apple Distribution, com a chave privada, em base64 |
| `IOS_DISTRIBUTION_CERTIFICATE_PASSWORD` | secret | senha de exportação do `.p12` |
| `IOS_PROVISIONING_PROFILE_BASE64` | secret | perfil App Store Connect de `br.com.minhagrana.app`, em base64 |
| `APP_STORE_CONNECT_API_KEY_ID` | secret | Key ID da chave da API do App Store Connect |
| `APP_STORE_CONNECT_API_ISSUER_ID` | secret | Issuer ID |
| `APP_STORE_CONNECT_API_KEY_BASE64` | secret | arquivo `.p8` em base64 |
| `IOS_API_URL` | variável | base HTTPS da API publicada, por exemplo `https://host/api` |

Para gerar o base64 direto na área de transferência: `base64 -i arquivo | pbcopy`. A versão exibida vem de
`MARKETING_VERSION` no projeto Xcode; o número do build é `<execução>.<tentativa>` do workflow.

### Rede e API no simulador iOS (MG-183)

- **apiUrl.** Os scripts `mobile:ios:*` usam a configuration `mobile-ios` (`src/environments/environment.mobile-ios.ts`), com
  `http://localhost:18089/api`. No simulador o `localhost` é o da máquina; `10.0.2.2` só existe no emulador Android, que continua
  com a configuration `mobile`. A web (produção, homologação, desenvolvimento) não muda.
- **API local.** Suba a `minhagrana-api` na porta 18089 (veja a seção "API local de desenvolvimento") com `AUTH_COOKIE_SEGURO=false` e
  `AUTH_ORIGENS_PERMITIDAS=http://localhost` (origem do app iOS).
- **CapacitorHttp.** Permanece `enabled: true` em `capacitor.config.ts`: as chamadas à API saem pelo cliente HTTP nativo (URLSession),
  sem CORS do WebView, e o cookie `refreshToken` fica no armazenamento de cookies do app.
- **Área segura (MG-184).** O `index.html` usa `viewport-fit=cover`; o WebView ocupa a tela toda (`contentInset: 'never'`) e os recuos
  de notch, Dynamic Island, barra de status e home indicator vêm de `env(safe-area-inset-*)`, expostos em `src/styles.scss` como
  `--safe-top/right/bottom/left` (valem 0 px sem recorte, então Android e web não mudam). Todo elemento `fixed`/`sticky`/`100vh` novo deve
  somar essas variáveis. O app declara só o tema claro (`UIUserInterfaceStyle = Light`). No iOS não há botão voltar físico: o evento
  `backButton` do Capacitor só existe no Android, e o app iOS não fecha por gesto.
- **ATS (App Transport Security).** HTTP só na configuração Debug e só para `localhost`. O Debug usa `ios/App/App/Info-Debug.plist`
  (`INFOPLIST_FILE` da configuração Debug), igual ao `Info.plist` mais `NSAppTransportSecurity` com `NSExceptionDomains > localhost`
  (`NSExceptionAllowsInsecureHTTPLoads`, sem subdomínios). O Release usa `ios/App/App/Info.plist`, sem ATS: só HTTPS.
  Nunca se usa `NSAllowsArbitraryLoads`. Ao alterar o `Info.plist`, repita a alteração no `Info-Debug.plist`.
  Para conferir os produtos:

  ```bash
  for c in Debug Release; do
    xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration $c \
      -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=NO build
    plutil -p /tmp/dd/Build/Products/$c-iphonesimulator/App.app/Info.plist | grep -A6 NSAppTransportSecurity
  done
  ```
- **Cookie de refresh.** Em produção e homologação ele continua `Secure`, `HttpOnly` e `SameSite=Strict`. No simulador, sobre
  `http://localhost`, o cookie com `Secure` não é mantido: o login funciona, mas a sessão não é restaurada ao reabrir o app.
  Por isso a API local sobe com `AUTH_COOKIE_SEGURO=false` (configuração existente; nenhum código muda e o `SameSite` não é relaxado).
- **Timeout.** A restauração da sessão mantém o limite de 8 s (MG-182): com a API fora do ar o app mostra o login, não tela em branco.
- **Indicador de restauração.** Enquanto a sessão é restaurada, o app mostra um spinner centralizado com "Carregando…" (`role="status"`) em vez de tela vazia (MG-193). Só aparece se a restauração passar de 200 ms e, uma vez visível, fica no mínimo 300 ms; some ao concluir, em falha/401 ou no timeout de 8 s. Não aparece em login nem em renovação de sessão ativa.
- **Timeout do login.** O `POST /auth/login` é abortado após 10 s (MG-192): com a API pendurada (aceita a conexão e não responde) a tela mostra "Não foi possível entrar. Tente novamente." e reabilita o botão. Vale para web, Android e iOS; o limite de 8 s da restauração não muda.
- **Dispositivo físico.** Só documentado, fora do escopo: o `localhost` do aparelho não é o do Mac. Seria preciso o IP do Mac na rede
  no `apiUrl` e uma exceção de ATS para esse host, só no Debug.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Testes E2E

Os testes usam a API no ar e dados exclusivamente sintéticos.

| Variável | Obrigatória | Uso |
|---|---|---|
| `E2E_SENHA_QA` | sim | Senha dos usuários sintéticos (8 a 64 caracteres, com letra e número). No CI vem do GitHub Secret de mesmo nome. |
| `API_BASE_URL` | não | Raiz da API sem `/api/v1`. Padrão `http://localhost:18089`. |
| `E2E_BASE_URL` | não | Endereço do front. Padrão `http://localhost:4200`. |
| `E2E_CHANNEL` | não | `chrome` usa o Chrome instalado em vez do Chromium do Playwright. |

A API precisa de `AUTH_ORIGENS_PERMITIDAS=http://localhost:4200` e `AUTH_COOKIE_SEGURO=false`.
Localmente, escolha uma senha qualquer que atenda à regra; não use uma senha real.

```bash
bash e2e/ambiente/subir-api.sh   # API em container (imagem do GHCR) com MongoDB descartável
read -rs E2E_SENHA_QA && export E2E_SENHA_QA
npm run e2e:massa   # cria qa1@ e qa2@minhagrana.test; pode ser repetido
npm run e2e
npm run test:massa  # testes do preparo, sem API
docker compose -f e2e/ambiente/docker-compose.yml down -v   # descarta a API e o banco
```

O smoke do front (casos do MG-30, `e2e/smoke.spec.ts`) roda no job `e2e` do CI, em 1366 px e
Pixel 7, com o código do próprio PR e a API em container. Se a API não subir, o job falha na etapa
`Subir a API em container`. O artefato `e2e-smoke` traz o relatório, um print por cenário e o log,
e só é enviado depois que a varredura confirma que a senha não aparece neles.

A imagem da API é fixada em `e2e/ambiente/docker-compose.yml`; `API_IMAGE` a substitui.

Se `qa1` ou `qa2` já existirem com outra senha, o preparo falha: recrie o banco do ambiente de teste.

Para a senha não parar em logs e artefatos:

- no CI (`CI=true`) o trace do Playwright fica desligado, porque grava o que foi digitado e enviado;
- campos de senha são preenchidos com `preencherSegredo` (`e2e/support/segredo.ts`), não com `fill()`;
- o `LoginPage` limpa o campo quando o login falha, antes do retrato da página.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
