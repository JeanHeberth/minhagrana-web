# MinhagranaWeb

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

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
| `API_BASE_URL` | não | Raiz da API sem `/api/v1`. Padrão `http://localhost:8089`. |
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
