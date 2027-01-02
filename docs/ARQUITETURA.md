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
├─ aovivo.ts             a partida ao vivo sem timers nem tela: o minuto (passo), pausas, festa do gol, intervalo,
│                        disputa de pênaltis, apito final, pular para o fim, velocidade e o painel de trocas
├─ narrador.ts           o narrador do seu jogo: textos, comentários de cada lance e o registro (P.narr), sem HTML de tela
├─ painel.ts             textos do cabeçalho e do botão principal fora do jogo ao vivo; força do clube na escolha
├─ consultas.ts          o que as telas (web e app) leem do jogo: agenda do clube, formatos, notas, potencial, capitão
├─ campo.ts              onde está cada um no campinho a cada minuto, a posse, as saídas de bola e o campo visto de cima
├─ replay.ts             o roteiro de um gol ou de uma chance: por onde andam todos e a bola, a partir da frase do narrador
├─ escrever.ts           o lance escrito na hora: a jogada que cabe de onde cada um está no campinho agora
├─ rever.ts              os lances do seu jogo que se revêm depois do apito final, e a cena de cada um
├─ rotulos.ts            os textos em volta da cena de um lance: quem é o autor, os nomes, o rodapé e o grito
├─ camisa.ts             as camisas, iguais em todas as telas: cores, corte da gola, escudo, cor do número, e as formas em SVG
├─ letras.ts             os números e as letras das camisas, em contornos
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
packages/cena3d/src/     @jogo/cena3d (TypeScript, three.js): o replay e o campinho ao vivo em 3D, sem DOM; a tela dá o renderer
├─ corpo.ts              o corpo dos jogadores: a malha, o esqueleto e a aparência (sorteada pelo id)
├─ tronco.ts             a camisa em volta do corpo, a abertura do pescoço e as golas (redonda, em V e polo)
├─ letras.ts             os números e os nomes pintados nas camisas, a partir dos contornos do motor
├─ postura.ts            o que é uma postura (o ângulo de cada junta) e como uma passa para a outra
├─ passada.ts            andar, trotar e correr: o pé de apoio preso no chão, a inclinação e a passagem de um gesto para outro
├─ elenco.ts             por onde anda cada um num lance: o caminho até a bola, do toque para trás, no limite do que alguém corre
├─ compasso.ts           o tempo de cada quadro, sem o tremor das horas da tela nem pulo depois de um engasgo, e o quanto o desenho alivia
├─ movimento.ts          as posturas: chutar, cabecear, comemorar, a partir do roteiro do motor; as mãos que buscam a bola
├─ goleiro.ts            o goleiro no lance: a ponte para o lado da bola, cair aos pés do atacante, sair no alto e socar, a bola que o encobre
├─ voo.ts                o caminho da bola: o do roteiro até o chute (as altas, em parábolas) e, dali em diante, a mesma direção e velocidade até a rede
├─ estadio.ts            o gol e a rede, que cede em volta da bola; as linhas do campo
├─ camisa.ts             as pinturas: a camisa com o desenho do clube, o nome e o número, a bola, a grama, a rede, a torcida
├─ aquecer.ts            o preparo antes do jogo: as formas, as pinturas e as cenas de molde (o replay e o campinho)
├─ campo.ts              o campinho ao vivo: o desenho de quem aparece, do árbitro, da bola e do radar, e a câmera
├─ lance.ts              um gol ou uma chance dentro do campinho: o roteiro do motor a partir de onde cada um está
├─ angulos.ts            a câmera do replay curto, conforme o gol: de lado, atrás de quem chuta ou atrás do gol
├─ palco.ts              o lance no campinho de quadro em quadro, igual na web e no app: o relógio, os sons, o grito, o replay curto e a transição
├─ jogadas.ts            o jogo do campinho, sem desenho: passes, lançamentos, cruzamentos, chutes, defesas, cortes e marcação
├─ livre.ts              antes de um lance, a procura da jogada a cada toque, aos poucos (quem a escreve é escrever.ts, no motor)
├─ estilo.ts             o que muda no jeito de jogar com a estratégia do time (posse, retranca, ataque total)
├─ perda.ts              como se perde a bola com ela nos pés: o passe cortado, o errado, a bola aérea e o chutão (só a escolha)
├─ ideia.ts              a jogada que o time tenta: saída, tabela, ultrapassagem, virada, pivô e bola nas costas (quem corre e para onde)
├─ duelo.ts              o drible e o desarme no meio do jogo
├─ parada.ts             o lateral, o escanteio e a falta comum, com a cobrança rápida
├─ penalti.ts            o pênalti, da falta na área à cobrança: quem fica onde em cada etapa, e o que falta para poder bater
├─ lancamento.ts         a bola pelo alto: a altura e o tempo pela distância, o ar, os quiques e a rolagem
├─ sons.ts               os sons da partida, criados por conta: a torcida, o gol, o "uuh", o toque, o chute, a luva, a trave e o apito
├─ trilha.ts             o que se ouve, quando e em que volume: no campinho, numa cena e no relógio (sem 3D e sem tela)
├─ troca.ts              a cena da substituição: a placa, quem sai, quem entra e o quarto árbitro
├─ arena.ts              o que há em volta do campo: a grama, as placas, os bancos, a arquibancada (a torcida e os reservas vibram); e o radar
├─ cena.ts               o campo, os jogadores, a luz e a câmera (MEDIDAS: o tamanho dos corpos e da bola)
└─ opcoes.ts             as camisas, os calções e as meias a partir do roteiro
apps/web/src/            @jogo/web (JavaScript)
├─ main.js               importa tudo na ordem em que estava no artefato e chama iniciarApp(start)
├─ save/                 jogos salvos, arquivo .json, código do jogo, banco do artefato
├─ ui/                   telas (render*), partida ao vivo (vivo, narrador, painel: desenho e timers), ações (acoes.js: todos os cliques)
├─ platform/             @plataforma: web.js (artefato) ou site.js (versão web, com modo offline), escolhido na build
└─ estado.js             S (estado da página) e, repassados do motor, G, BASE e EM
apps/mobile/             @jogo/mobile (TypeScript, Expo + expo-router): o app de Android e iOS
├─ app/                  rotas: _layout (fontes, jogo salvo), index (escolha do clube), regras, jogo (cabeçalho, abas, barra)
├─ src/motor.ts          importa o motor na ordem da versão web
├─ src/jogo.ts           o jogo aberto para as telas: useJogo (contador de versão), agir (comando + salvar)
├─ src/plataforma/       a Plataforma do app: arquivos do app (expo-file-system), compartilhar, tela ligada, vibrar; som.ts toca os sons (expo-audio)
├─ src/ui.ts             estado da tela que passa de uma aba a outra (aba aberta, série da Tabela, ficha do jogador)
├─ src/telas/            uma pasta por aba (escalacao, calendario, mercado, tabela, carreira, rodada) e as regras
├─ src/telas/aovivo/     a partida ao vivo: relógio (relogio.ts chama passo() do motor), placar, narrador,
│                        barra de controles e painel de trocas; o estado da tela (vv) fica em estado.ts
├─ src/componentes/      o kit das telas: texto, súmula, seção, aviso, botões, seletor, segmentos, placar, camisa…
├─ src/tema.ts           cores (claro e escuro) da camada de jogo da versão web, superfícies (grama e súmula), fontes;
│                        useEscuro: um só ouvinte do modo claro/escuro para o app todo
├─ src/linhas.ts         linhas de lista que só redesenham quando o que mostram muda (ao vivo e Mercado)
├─ src/aosPoucos.ts      listas longas abertas aos poucos: primeiro o que cabe na tela, o resto logo depois
├─ assets/fontes/        Archivo (largura 92%) e Big Shoulders em arquivos estáticos (scripts/fontes.py)
├─ assets/som/           os sons da partida em .wav, gravados por scripts/sons.mjs a partir de packages/cena3d/src/sons.ts
├─ e2e/                  Playwright no export web do app: uma carreira do começo, a partida ao vivo, o som, a paridade
│                        com a versão web e o axe (acessibilidade) nas telas
└─ .maestro/             fluxo de ponta a ponta no emulador Android
```

O app não versiona `android/` e `ios/`: o `expo prebuild` gera as duas pastas a partir de `app.config.ts` (nome,
identificador, ícones e abertura; outra marca com `MARCA=pasta`, veja `docs/DADOS.md`).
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
  O app React Native chama os mesmos comandos. O texto de regras que o jogador lê está em `regras.ts`.
- **Partida ao vivo.** As regras dela estão em `aovivo.ts`; a tela só tem o relógio e o desenho. O estado da tela
  (`AoVivo`: pausa, painel de trocas aberto, jogador selecionado, festa do gol, intervalo esperando a festa) não vai
  para o jogo salvo. A tela cria esse estado com `novoAoVivo()`, liga o relógio dela (`setInterval` de
  `msPorMinuto(G)` ms) e a cada disparo chama `passo(G, vv, agora)`, que devolve o que aconteceu (`nada`, `minuto`,
  `intervalo`, `lesao`, `disputa`, `cobranca` ou `fim`), se houve gol no seu jogo e se é hora de salvar. O motor não lê
  relógio: `agora` vem de quem chama (na web, `performance.now()`), para a comemoração do gol (`GOL_MS`). Os toques
  (pausar, continuar, velocidade, pular para o fim, pular a disputa, trocas, goleiro expulso, lesão sem troca, voltar)
  são funções de `aovivo.ts`; `painelTrocas(G, vv)` devolve o que o painel de trocas mostra (quem pode sair, quem pode
  entrar, quem pode ir para o gol e por que não dá para trocar). O narrador (`narrador.ts`) escreve os comentários: o
  card no alto do jogo (`cartaoNarrador`) e o registro do seu jogo (`P.narr`, até onde já foi em `P.nst`), que aparece
  nos eventos depois do jogo. Na web, `ui/vivo.js` desenha e guarda os timers, `ui/narrador.js` transforma o
  comentário em HTML, `ui/painel.js` desenha o placar do jogo e `acoes.js` liga os botões às funções do motor.
- **Som da partida.** Nenhum som é gravação: `sons.ts` cria cada um, sempre igual, com um acaso próprio. O campinho anota o que fez barulho
  em cada quadro (`campo.ouvir()`), as cenas têm os instantes no roteiro (`daCena`) e o relógio diz os apitos (`doPasso`); `trilha.ts` traduz
  tudo em sons e volumes, e a tela só toca. Nada disso sorteia nem muda o jogo. Na web, `ui/som.js` cria os sons na hora (Web Audio); o app
  toca os arquivos de `assets/som` (`plataforma/som.ts`). Depois de mudar `sons.ts`, rode `node apps/mobile/scripts/sons.mjs`: o teste
  `sons.test.js` falha se os arquivos ficam para trás. A escolha de ligar ou desligar fica no aparelho (`<id>-som`), e não no jogo salvo.
- **Campinho.** O motor decide tudo, e o campinho só encena: `quadroVivo` diz a cada minuto quem tem a bola, o que houve, a estratégia e a
  força de cada um. O que fica a cargo dele (passes, dribles, desarmes, laterais, escanteios e faltas comuns) tem de caber entre um minuto e
  outro, acabar com a bola do time que o motor manda e ceder a vez na hora de um gol ou de um cartão. Nada disso entra nas estatísticas nem
  no jogo salvo. Depois de um gol, a comemoração dura `LANCE_MS.festa` e dá lugar ao replay curto (`trechoDoGol`).
  **O lance nasce do jogo.** O motor diz quem marca, quem dá o passe e no que deu, e entrega um escritor (`escritorDoGol` e
  `escritorDaChance`, em `escrever.ts`). O time segue jogando, à procura de quem participa do lance (`levaLivre`), e a cada toque de quem pode
  começá-lo o escritor procura, entre as jogadas que combinam com o que aconteceu, a que sai mais natural de onde todos estão: quem passa, a
  defesa, o goleiro e a linha do impedimento. As que já passaram há pouco perdem a vez (`repete`), e com o tempo valem as mais forçadas (`aceita`,
  em `livre.ts`). Achada uma, `mudaJogada` troca a cena, o replay, o "rever" e a frase do narrador pelos dela; só isso vai para o jogo salvo
  (`como`, opcional: a lista de frases e a posição nela). Sem 3D ou pulando a partida, vale a frase sorteada. Se nenhuma cabe a tempo, e na bola
  parada, a deixa (`deixa` no motor, `levaAte` no campinho) leva a bola até onde o roteiro começa: `duraDeixa(inicio)` diz quanto ela
  dura, e o relógio espera um pouco mais se a bola vem de longe. A de um pênalti (`PENALTI_MS`) tem a falta dentro da área (`inicio.falta`),
  a área vazia e a cobrança. Numa bola pelo alto, quem recebe nunca muda a altura dela: se ele está longe, ela cai antes e quica
  (`lancamento.ts`). E todos se posicionam por onde ela vai cair (`aonde`, em `jogadas.ts`), para o time subir junto.
  Com o lance longe demais para um passe (`LONGE_DEMAIS`, 44 m), a deixa não atravessa o campo com a bola: ela passa por quem estiver no caminho, ou é conduzida enquanto o time sobe.
  Quando o motor quer a bola com o outro time, ninguém a entrega no pé dele: `perda.ts` acha o jeito mais natural de perdê-la dali, sempre
  com um adversário na disputa. Antes de um lance do outro time, quem a tem livre toca para um companheiro marcado, se der tempo, e é em cima
  deste que ela se perde (`aoMarcado`); o goleiro quase só a perde num lançamento. Fora isso, uma posse quase sempre passa por vários jogadores antes
  de vencer (`TOQUES` e `CURTA`, em `perdeu`): o que um time tem a mais é descontado na posse seguinte.
  Com a bola, cada posse tenta uma ideia (`ideia.ts`), que dá preferência ao próximo passe e diz quem corre; se o caminho fecha, vale a
  escolha normal (`escolhe`). No meio do ataque a jogada acaba ali: se o lance começa na ponta ou mais atrás, a defesa trava a bola, e a
  sobra é de quem o começa (`segundaBola`).
  Sem a bola, o time joga junto: a última linha sobe e desce com ela, e só entra na área quando a bola chega perto; o meio fica a até
  `FRENTE_DA_ZAGA` dela, e todos andam no ritmo da bola (`NO_RITMO`). Uma bola mais longa do que `LONGO` precisa de um motivo, e antes de um
  lance que começa longe o time sobe com mais passes (`maisUm`, `aoMeio`) em vez de um lançamento, o que custa cerca de um segundo a mais. Quem
  começa o lance recebe a bola quando os outros já estão chegando (`faltaPro`). Ninguém muda de velocidade de repente (`TRANCO`), e dois que se
  cruzam abrem caminho antes de encostar (`VE` e `DESVIA`). Os testes `bloco`, `goleiro`, `movimento` e `compasso` guardam os limites.
- **As regras no campinho.** Na saída de bola, todos esperam o toque no próprio campo, com os adversários fora do círculo; no tiro de meta, fora da
  área; na falta, a 9,15 m (a cobrança espera por eles, até o limite de `TEMPO`, em `parada.ts`). O impedimento é julgado quando a bola sai do pé, e
  ninguém passa para quem está adiante da linha (`linha` e `impedido`, em `jogadas.ts`). O goleiro não usa as mãos fora da área nem num recuo. Um
  lance anunciado durante uma falta espera a cobrança (`aguarda`). O teste `regras` confere tudo isso em partidas inteiras.
- **O goleiro fora do gol.** A distância dele até a linha depende da bola (`adiantado`, em `goleiro.ts`): perto, colado; com ela no outro campo, quase
  na entrada da área. Numa bola que ele alcança antes do atacante, ele sai e fica com ela, ou a afasta com o pé se está fora da área; cara a cara, ele
  avança para fechar o ângulo (`fechaOAngulo`).
- **Troca de lado.** As posições nunca mudam: o mandante ataca sempre para x = 100. Do intervalo em diante, `QuadroCampo.virado` diz que os times
  trocaram, e quem desenha gira: em 3D, a câmera, o estádio e o radar (`campo.ts`); visto de cima, `comoSeVe`. Nada mais precisa saber disso, a não ser
  o que fica num lado fixo do estádio, como os bancos (a troca de jogadores e a saída de quem foi expulso).
- **Quadros por segundo.** De longe, o corpo e a cabeça são uma malha só (`inteiro`, em `corpo.ts`), e um material com esqueleto não serve também a uma
  malha sem ele: o three refaria as contas do material a cada quadro. O que é caro é feito antes do jogo (`aquecer.ts`) ou aos poucos
  (`prepara`, em `lance.ts`), nunca no quadro em que um lance chega. Abaixo de uns 45 por segundo, a web desce um degrau de cada vez
  (`criarQualidade`: nitidez, sombra leve, nitidez) e, se chega ao último sem ganho, volta ao melhor; o app usa a sombra leve e, depois, 30
  quadros por segundo. Um engasgo é recuperado aos poucos (`compasso(300)`).
- **Curva da bola.** O desvio da reta sai da física: a força do efeito vezes o quadrado do tempo no ar, sobre oito (`desvioDaCurva`, em
  `replay.ts`, com um efeito por tipo de chute em `EFEITO`). O lado vem do pé de quem bate (`peBom`). A cena do gol, o campinho e o "rever os
  gols" usam a mesma conta.
- **Rever os lances.** `lancesParaRever(G, j)` lista os gols, os pênaltis perdidos e as cobranças do seu último jogo, e `cenaParaRever` devolve
  a cena: a que passou ao vivo, se o jogo ainda está na memória (`guardarCena`), ou uma refeita com o mesmo autor, passe e tipo de jogada.
- **Elencos.** `doClube(G, s)` (em `engine/nucleo.ts`) devolve os jogadores de um clube por um índice, sem percorrer
  `G.P` inteiro. Quem muda o clube de um jogador (`p.c = ...`) chama `mudouElenco()` logo em seguida; jogador novo
  em `G.P` e um `G.P` novo já invalidam o índice sozinhos. A lista devolvida é só para leitura (`elenco` devolve
  uma cópia). Nos testes, cada consulta confere o índice contra um `filter` (`docs/DESEMPENHO.md`).
- **Nomes.** Liga, Copa, estádio da final e os textos que citam dados (`NOMES`, `FINAL_COPA`) vêm do conjunto
  de dados. Trocar a base troca também esses textos.

## Tipos

`npm run typecheck` confere a base (`packages/dados`), o motor (`packages/motor`), a cena em 3D (`packages/cena3d`) e as plataformas da interface web
(`apps/web/src/platform/conferir.ts` compara `web.js` e `site.js` com `motor/src/plataforma.ts`) e o app
(`apps/mobile`, que implementa o mesmo contrato em `src/plataforma`). O CI roda isso
antes dos testes. As regras: `strict`, sem `any` implícito, só sintaxe que some ao tirar os tipos (`erasableSyntaxOnly`),
imports com a extensão `.ts`. Os nomes dos campos de `G` são curtos porque vêm do formato do jogo salvo: `tipos.ts`
comenta cada um.

## Plataforma (`@plataforma`)

| | web.js / site.js (artefato / versão web) | app (`apps/mobile/src/plataforma`) |
|---|---|---|
| Onde o jogo fica | `localStorage` (+ banco do artefato, se houver) | arquivos em `<documentos do app>/jogos/` (`expo-file-system`) |
| Salvar arquivo | download / `downloads` do Claude | arquivo no cache + menu de compartilhar (`expo-sharing`) |
| Tela ligada no jogo ao vivo | — | `expo-keep-awake` |
| Gol do seu time | — | vibração (`expo-haptics`) |
| Voltar (Android) | — | fecha o que está por cima → pausa o jogo → volta à aba principal → minimiza |

A versão web (`apps/web/dist/`, GitHub Pages) usa `site.js`: a plataforma do navegador mais o service worker (`sw.js`,
gerado de `apps/web/src/platform/sw-modelo.js` com a lista de arquivos da build), que guarda tudo para abrir sem
internet. O artefato usa `web.js` e não tem service worker (o Claude não permite).

No app, o armazenamento é um `Map` em memória, lido dos arquivos ao abrir. As gravações vão para o disco em
segundo plano, uma por vez. Cada arquivo é gravado primeiro como `.tmp` e só depois substitui o anterior. A pasta e
os nomes dos arquivos são os do app Capacitor que o app Expo substituiu (com o mesmo identificador): instalado por
cima dele, o app novo acha os jogos salvos.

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
- `packages/motor/tests/unidade/aovivo.test.js`: a partida ao vivo como uma tela usa (`passo` de minuto em minuto): o
  apito aos 90', o salvamento de 10 em 10 minutos, o gol aos 45' que faz o intervalo esperar a festa, a lesão que para
  o jogo e exige a troca, o goleiro expulso (goleiro do banco, depois o improviso) e a disputa de pênaltis cobrança a
  cobrança.
- `packages/motor/tests/unidade/aovivo-equivalencia*.test.js`: a partida ao vivo do motor é igual à da interface web
  antiga (a cópia dela está em `tests/referencia/`). Um técnico automático (`tests/aovivo-tecnico.js`) joga temporadas
  inteiras ao vivo nos dois lados, com as mesmas decisões: pausa, trocas, estratégia, velocidade, lesões, goleiro
  expulso, Copa e playoff assistidos, pular para o fim e disputas de pênaltis (forçadas com as constantes do motor). A
  cada minuto são comparados o estado da tela, o placar, os eventos, a narração e o painel de trocas; a cada salvamento,
  o jogo compactado.
- `apps/web/e2e/`: Playwright numa tela de iPhone. Escolhe o clube, joga a rodada 1, recarrega e confere que o jogo continua;
  joga uma partida ao vivo inteira com o relógio da página controlado (pausa, troca, velocidade, intervalo, apito e pular).
  `E2E_URL=http://… npm run test:e2e` roda os mesmos testes em outra build (por exemplo, a do artefato).
- `apps/mobile/e2e/`: Playwright no export web do app, numa tela de Android. Uma carreira do começo (escolher o clube,
  jogar a rodada, passar pelas abas, recarregar) e a **paridade**: `estado-ref.mjs` gera um jogo salvo no meio da
  temporada direto no motor (o Node 24 lê o TypeScript sem compilar), o teste abre esse jogo na build web e no app, e o
  topo, as chances do próximo jogo, a classificação, o caixa e a folha salarial têm de ser iguais. `MOSTRAR=1` imprime o
  que foi comparado.
