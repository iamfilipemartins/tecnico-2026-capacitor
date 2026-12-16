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

## Resultado (dezembro de 2026)

Máquina: Intel Xeon de 2,3 GHz (servidor). Base fictícia, uma temporada (156 passos).

| | Node 24 | Hermes 0.12 (bytecode) |
|---|---:|---:|
| Temporada inteira | 4,5 s | 16,1 s |
| Rodada do campeonato (começar + simular os 20 jogos) | ~90 ms | ~290 ms |
| Passo mais lento: abertura da janela do meio do ano (rodada 14) | 373 ms | 1.627 ms |
| Virada de temporada (fim) | 209 ms | 763 ms |
| Um dia de pré-temporada | ~100 ms | ~370 ms |
| Salvar e abrir o jogo | 17 ms | 28 ms |
| Gerar o código do jogo (gzip, 91 mil caracteres) | 38 ms | 176 ms |

O Hermes fica cerca de 3,5 vezes mais lento. Num celular bom, a conta deve ficar parecida (o núcleo de um celular
recente é comparável ao deste servidor); num Android de entrada, pode dobrar. O Hermes do React Native atual é mais novo
que o 0.12 (o único executável que o npm oferece) e deve ir um pouco melhor.

## Onde o tempo vai (perfil no Node)

- **~30%: folha e elencos.** `folhaMes`, `elenco`/`elencoDe` e `titularDe` percorrem todos os jogadores a cada chamada, e
  são chamados por clube, muitas vezes por passo. É o caso clássico de um índice de jogadores por clube, refeito quando
  alguém muda de clube.
- **~25%: a partida minuto a minuto.** `minuto`, `idxLado`, `proj`, `meioDe`, `subsIA` e `folegoSetor`.
- **~7%: coleta de lixo.**

## O que isso muda no plano do React Native

- Uma rodada leva cerca de 0,3 s no Hermes: dá para usar, mas a tela tem de mostrar que está trabalhando.
- Os passos pesados (janela de transferências, virada de temporada, dias de pré-temporada) travariam a tela por 0,4
  a 1,6 s, mais num aparelho fraco. Antes de mexer na tela, o app deve:
  1. deixar a tela desenhar o "processando" antes de chamar o motor (`requestAnimationFrame`/`setTimeout`);
  2. ganhar velocidade nos pontos acima (índice por clube) sem mudar resultado: o teste `motor-fixo` garante isso;
  3. medir de novo num aparelho de verdade na fase 2. Se ainda travar, rodar o motor fora da linha da tela (um
     segundo runtime JavaScript, como `react-native-worklets`).
