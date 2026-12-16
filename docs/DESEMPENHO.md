# Desempenho do motor

O app de hoje roda o jogo num WebView, com o JavaScript do sistema e compilação JIT (JavaScriptCore no iOS, V8 no
Android): o desempenho fica perto do Node. O React Native usa o Hermes, que interpreta bytecode sem JIT. Antes de
começar o app em React Native, medimos o motor nos dois.

## Como medir

`packages/motor/bench/temporada.js` joga uma temporada inteira pelo botão principal (`proximoPasso`), com cada partida
simulada de uma vez, como "pular para o fim". Depois salva e abre o jogo e gera o código do jogo. A sorte é fixa.

```sh
cd packages/motor
npx esbuild@0.25 bench/temporada.js --bundle --format=iife --target=es2019 \
  --alias:@dados=../dados/src/ficticio.ts --outfile=/tmp/temporada.js
node /tmp/temporada.js
```

Para o Hermes, use o `hermes` de `npm pack hermes-engine-cli@0.12.0` (pasta `linux64-bin/`). Antes, passe as classes
pelo Babel (`@babel/plugin-transform-classes`), como o Metro faz no app, e compile com
`hermesc -O -emit-binary -out temporada.hbc temporada.js`. Depois rode `hermes temporada.hbc`.

Para conferir que uma mudança de desempenho não mexeu em nada, além do `npm test` (o teste `motor-fixo` compara um
snapshot do estado), dá para fixar o `Date.now` e comparar um hash de `JSON.stringify(G)` a cada passo da temporada,
antes e depois, no Node e no Hermes. Com a sorte e a hora fixas, os dois dão exatamente o mesmo jogo em todos os passos.

## Resultado (dezembro de 2026)

Máquina: Intel Xeon de 2,3 GHz (servidor). Base fictícia, uma temporada (156 passos). "Antes" é o motor da fase 1;
"depois" é o da fase 1b, com o mesmo resultado passo a passo.

| | Node 24 antes | Node 24 depois | Hermes 0.12 antes | Hermes 0.12 depois |
|---|---:|---:|---:|---:|
| Temporada inteira | 3,4 s | 1,8 s | 14,8 s | 6,5 s |
| Rodada do campeonato (começar, simular os 20 jogos, fechar) | ~63 ms | ~40 ms | ~265 ms | ~143 ms |
| Passo mais lento: abertura da janela do meio do ano (rodada 14) | 319 ms | 59 ms | 1.600 ms | 245 ms |
| Virada de temporada (fim) | 167 ms | 30 ms | 756 ms | 72 ms |
| Pré-temporada inteira (dias de mercado) | 612 ms | 108 ms | 2.944 ms | ~365 ms |
| Salvar e abrir o jogo | 12 ms | 13 ms | 26 ms | 28 ms |
| Gerar o código do jogo (gzip, 91 mil caracteres) | 22 ms | 24 ms | 167 ms | 173 ms |

As duas colunas de cada lado foram medidas na mesma sessão, uma em seguida da outra (a mesma máquina, em outro dia,
deu 4,5 s e 16,1 s para o "antes": compare as colunas entre si, não com medições de outro dia).

O Hermes fica cerca de 3,5 vezes mais lento que o Node. Num celular bom, a conta deve ficar parecida (o núcleo de um
celular recente é comparável ao deste servidor); num Android de entrada, pode dobrar. O Hermes do React Native atual é
mais novo que o 0.12 (o único executável que o npm oferece) e deve ir um pouco melhor.

## O que a fase 1b mudou

Nada no resultado: só o caminho das contas. O snapshot do motor e o hash de cada passo ficaram iguais.

- **Índice de jogadores por clube** (`doClube`, em `engine/nucleo.ts`). Antes, `elenco`, `folhaMes`, `titularDe` e a
  busca de livres percorriam os milhares de jogadores a cada chamada. Agora um mapa clube → jogadores é montado uma vez
  e refeito quando alguém muda de clube: quem muda `p.c` chama `mudouElenco()`, e um jogador novo ou um `G.P` novo
  também invalidam o mapa. A lista sai na ordem de `G.P`, como no `filter` de antes. Nos testes
  (`globalThis.conferirIndiceElenco`, ligado em `tests/sorte.js`), cada consulta confere o mapa contra o `filter`.
  Isso derrubou a janela de transferências, a virada de temporada e a pré-temporada.
- **A partida minuto a minuto sem listas temporárias.** `idxLado` usa a própria escalação quando não há goleiro
  improvisado nem expulsos; `meioDe`, `folegoSetor`, a força da linha e a contagem de meias somam num laço, na mesma
  ordem de antes, em vez de `filter` + `reduce`; a posse de bola não cria funções a cada minuto.
- **A IA de estratégia sem contas repetidas.** Ao avaliar as opções, o adversário projetado (fôlego no tempo que falta)
  e a força dele são calculados uma vez, não uma por opção; a força de cada time do minuto é passada para os fatores de
  estratégia em vez de calculada de novo.

## Onde o tempo vai agora (perfil no Node sem JIT, parecido com o Hermes)

- **~80%: a partida minuto a minuto.** O que resta é conta de verdade: fôlego de cada jogador a cada minuto (`minuto`,
  ~17% só no próprio corpo), força dos times (`indices`, `idxLado`), posse e a IA de estratégia (`ajustarIA`, ~19%).
- **~8%: o resto do passo** (fechar a rodada, calendário, mercado).

Daqui para a frente, ganhar mais exigiria mudar o formato da partida no save (o fôlego guardado por jogador num
objeto) ou guardar contas entre minutos, com mais risco. Não é preciso para o app.

## O que isso muda no plano do React Native

- Uma rodada leva cerca de 0,15 s no Hermes, e o passo mais pesado do ano 0,25 s. A tela ainda deve mostrar que está
  trabalhando: desenhar o "processando" antes de chamar o motor (`requestAnimationFrame`/`setTimeout`).
- Na partida ao vivo, cada minuto custa cerca de 1,6 ms (os 20 jogos da rodada): sobra folga para animar.
- Medir de novo num aparelho de verdade na fase 2. Só se ainda travar, rodar o motor fora da linha da tela (um segundo
  runtime JavaScript, como `react-native-worklets`).
