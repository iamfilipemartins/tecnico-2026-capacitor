# Arquitetura

O jogo era um único `index.html` (artefato do Claude) com ~7.800 linhas de JavaScript num bloco só. Aqui ele foi
dividido em módulos ES **sem reescrever a lógica**: cada função foi para um arquivo, com os `import` que ela usa.
Depois da divisão, os arquivos são mantidos à mão. O motor e a base passaram depois para TypeScript estrito, também
sem mudar a lógica: só entraram anotações de tipo (veja *Tipos*, abaixo).

## Camadas

```
packages/motor/src/      @jogo/motor (TypeScript): sem DOM e sem plataforma; só depende de @dados e do fflate
├─ engine/               regras: partida, rodada, tabela, temporada, Copa, mercado, finanças…
├─ comandos.ts           o que cada toque do jogador muda no jogo (botão principal, fim dos jogos, escalação, convites…)
├─ painel.ts             textos do cabeçalho e do botão principal fora do jogo ao vivo; força do clube na escolha
├─ consultas.ts          o que as telas (web e app) leem do jogo: agenda do clube, formatos, notas, potencial, capitão
├─ regras.ts             o texto das regras que o jogador lê (antes do primeiro jogo e na aba Carreira)
├─ marca.ts              nome e proposta do jogo (do conjunto de dados)
├─ save/compactar.ts     o jogo compactado (o que vai para o jogo salvo)
├─ save/local.ts         o jogo aberto no armazém do aparelho (as chaves "<id>-meta/-jog/-base"); base em texto
├─ save/codigo.ts        código do jogo (T26Z/T26J) e arquivo .json; pacote compactado do banco do artefato
├─ data/base.ts          leitura da base (@dados)
├─ estado.ts             G, BASE e o estado do motor fora de G (EM)
├─ tipos.ts              o formato de G e das peças dele (Jogo, Jogador, Partida, Copa, Negociacao…)
├─ plataforma.ts         o contrato que cada plataforma cumpre (armazenamento, arquivo, tela ligada, vibração…)
└─ texto.ts
packages/motor/bench/    medição de uma temporada no Node e no Hermes (docs/DESEMPENHO.md)
packages/dados/src/      @dados: ficticio.ts (a base fictícia) e tipos.ts (o que uma base exporta)
apps/web/src/            @jogo/web (JavaScript)
├─ main.js               importa tudo na ordem em que estava no artefato e chama iniciarApp(start)
├─ save/                 jogos salvos, arquivo .json, código do jogo, banco do artefato
├─ ui/                   telas (render*), partida ao vivo (vivo, narrador, painel), ações (acoes.js: todos os cliques)
├─ platform/             @plataforma: web.js ou nativo.js, escolhido na build
└─ estado.js             S (estado da página) e, repassados do motor, G, BASE e EM
apps/mobile/             @jogo/mobile (TypeScript, Expo + expo-router): o app React Native, que vai substituir o Capacitor
├─ app/                  rotas: _layout (fontes, jogo salvo), index (escolha do clube), regras, jogo (cabeçalho, abas, barra)
├─ src/motor.ts          importa o motor na ordem da versão web
├─ src/jogo.ts           o jogo aberto para as telas: useJogo (contador de versão), agir (comando + salvar)
├─ src/plataforma/       a Plataforma do app: arquivos do app (expo-file-system), compartilhar, tela ligada, vibrar
├─ src/ui.ts             estado da tela que passa de uma aba a outra (aba aberta, série da Tabela, ficha do jogador)
├─ src/telas/            uma pasta por aba (escalacao, calendario, mercado, tabela, carreira, rodada) e as regras
├─ src/componentes/      o kit das telas: texto, súmula, seção, aviso, botões, seletor, segmentos, placar, camisa…
├─ src/tema.ts           cores (claro e escuro) da camada de jogo da versão web, superfícies (grama e súmula), fontes
├─ assets/fontes/        Archivo (largura 92%) e Big Shoulders em arquivos estáticos (scripts/fontes.py)
├─ e2e/                  Playwright no export web do app: uma carreira do começo e a paridade com a versão web
└─ .maestro/             fluxo de ponta a ponta no emulador Android
```

O app ainda não versiona `android/` e `ios/`: o `expo prebuild` gera as duas pastas a partir de `app.config.ts`.
O Metro resolve `@dados` como o Vite (a base fictícia, ou `DADOS=caminho`).

A interface importa o motor por `@jogo/motor/<caminho>` (por exemplo, `@jogo/motor/engine/rodada`). O Vite e o Vitest
leem o TypeScript do motor direto, sem etapa de compilação.

- **Estado.** `@jogo/motor/estado` exporta `G` (o jogo aberto) e `BASE` (a base de jogadores) como *live bindings*:
  quem importa sempre vê o valor atual. Só `setG`/`setBASE` os trocam. `EM` guarda o que o motor precisa fora de `G`
  (competição e dia do jogo em andamento, jogo salvo incompatível). As variáveis da página que mais de um módulo
  altera (aba aberta, banco, timers de salvamento…) ficam no objeto `S`, em `apps/web/src/estado.js`.
- **Regras do jogo.** Estão no motor (`engine/`). Os números de calibragem (gols por jogo, vantagem do mandante,
  lesões, cartões…) ficam em `engine/nucleo.ts`. Os cliques da interface (`acoes.js`) chamam os comandos do motor
  (`comandos.ts`) para tudo o que muda o jogo e cuidam só da tela (aba aberta, redesenho, relógio do jogo ao vivo, salvar).
  O app React Native vai chamar os mesmos comandos. A partida ao vivo (trocas, goleiro expulso, lesões) ainda usa as
  funções de `engine/` direto. O texto de regras que o jogador lê está em `regras.ts`.
- **Elencos.** `doClube(G, s)` (em `engine/nucleo.ts`) devolve os jogadores de um clube por um índice, sem percorrer
  `G.P` inteiro. Quem muda o clube de um jogador (`p.c = ...`) chama `mudouElenco()` logo em seguida; jogador novo
  em `G.P` e um `G.P` novo já invalidam o índice sozinhos. A lista devolvida é só para leitura (`elenco` devolve
  uma cópia). Nos testes, cada consulta confere o índice contra um `filter` (`docs/DESEMPENHO.md`).
- **Nomes.** Liga, Copa, estádio da final e os textos que citam dados (`NOMES`, `FINAL_COPA`) vêm do conjunto
  de dados. Trocar a base troca também esses textos.

## Tipos

`npm run typecheck` confere a base (`packages/dados`), o motor (`packages/motor`) e as plataformas da interface web
(`apps/web/src/platform/conferir.ts` compara `web.js` e `nativo.js` com `motor/src/plataforma.ts`). O CI roda isso
antes dos testes. As regras: `strict`, sem `any` implícito, só sintaxe que some ao tirar os tipos (`erasableSyntaxOnly`),
imports com a extensão `.ts`. Os nomes dos campos de `G` são curtos porque vêm do formato do jogo salvo: `tipos.ts`
comenta cada um.

## Plataforma (`@plataforma`)

| | web.js (navegador, artefato) | nativo.js (Android, iOS) |
|---|---|---|
| Onde o jogo fica | `localStorage` (+ banco do artefato, se houver) | arquivos em `Directory.Data/jogos/` |
| Salvar arquivo | download / `downloads` do Claude | arquivo no cache + menu de compartilhar |
| Tela ligada no jogo ao vivo | — | `@capacitor-community/keep-awake` |
| Gol do seu time | — | vibração (`@capacitor/haptics`) |
| Voltar (Android) | — | fecha ficha → painel de trocas → pausa o jogo → volta à aba principal → minimiza |

A build `apps/web/dist/` é a mesma no app e no GitHub Pages: fora do app, `nativo.js` usa a plataforma web e registra o
service worker (`sw.js`, gerado de `apps/web/src/platform/sw-modelo.js` com a lista de arquivos da build), que guarda tudo
para abrir sem internet. O artefato não tem service worker (o Claude não permite).

No app, o armazenamento é um `Map` em memória, lido dos arquivos ao abrir. As gravações vão para o disco em
segundo plano (400 ms depois da última mudança, e na hora em que o app vai para segundo plano). Cada arquivo é
gravado primeiro como `.tmp` e só depois substitui o anterior.

## Ordem dos módulos

Módulos ES são avaliados em profundidade, pelos imports. Código que roda no topo de um módulo (por exemplo,
`addEventListener` em `jogos-salvos.js`) pode rodar antes de um módulo que ele importa terminar. Por isso, funções
usadas no topo de outros módulos (`$`) são declarações `function`, que já existem antes da avaliação.

## Testes

- `packages/motor/tests/unidade/motor-fixo.test.js`: joga temporadas inteiras (liga, Copa, playoff, mercado, entressafra) com sorte e
  relógio fixos e compara o jogo depois de cada passo com o registro em `__snapshots__/`. O registro foi feito com o
  motor já conferido contra o artefato, passo a passo. Mudar uma constante do motor faz o teste falhar; para uma mudança
  de propósito, `npm test -w @jogo/motor -- -u` atualiza o registro.
- `packages/motor/tests/unidade/`: base fictícia (formato, elencos mínimos, nada de nomes reais), uma temporada completa
  (38 rodadas, acesso e rebaixamento, Copa, média de gols, salvar e abrir de novo), o código do jogo (inclusive os
  gerados pela versão anterior, com `CompressionStream`) e os comandos (o botão principal é comparado, passo a passo ao
  longo de uma temporada e da virada, com uma cópia do código que estava em `acoes.js`).
- `apps/web/e2e/`: Playwright numa tela de iPhone. Escolhe o clube, joga a rodada 1, recarrega e confere que o jogo continua.
  `E2E_URL=http://… npm run test:e2e` roda os mesmos testes em outra build (por exemplo, a do artefato).
- `apps/mobile/e2e/`: Playwright no export web do app, numa tela de Android. Uma carreira do começo (escolher o clube,
  jogar a rodada, passar pelas abas, recarregar) e a **paridade**: `estado-ref.mjs` gera um jogo salvo no meio da
  temporada direto no motor (o Node 24 lê o TypeScript sem compilar), o teste abre esse jogo na build web e no app, e o
  topo, as chances do próximo jogo, a classificação, o caixa e a folha salarial têm de ser iguais. `MOSTRAR=1` imprime o
  que foi comparado.
