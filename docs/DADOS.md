# Dados

O conjunto de dados é um módulo com estas exportações (o alias `@dados` aponta para ele):

| Exportação | O que é |
|---|---|
| `CLUBES_TXT` | uma linha por clube: `sigla,nome,série,cor1,cor2` (20 na Série A, 20 na B e, opcional, 4 na C) e, opcional, a série na temporada anterior |
| `BASE_TXT` | uma linha por jogador: `clube;nome;número;posição;setor(G/D/M/A);idade;força;potencial;características;` |
| `MANDO` | fator de mando de campo por clube |
| `TORCIDA` | tamanho da torcida (1 a 5) |
| `ESTADIOS` | `sigla: [nome, capacidade]` |
| `FEM` | clubes com time feminino |
| `CLASSICOS` | `"S1\|S2": nome do clássico` |
| `FINAL_COPA` | `[estádio, capacidade, cidade]` da final da Copa |
| `PICO`, `HAB_REAL` | auge e características especiais de alguns jogadores (`"nome\|clube"`) |
| `CHAVES_ANT`, `F_ANT` | migração de jogos salvos muito antigos de outra base (vazias aqui) |
| `NOMES` | `id` (prefixo do armazenamento), `liga`, `copa`, textos das regras e a descrição do artefato |
| `UNIFORMES` | opcional: o desenho da camisa 1 por clube (listras, faixa diagonal, faixas no peito ou lisa; veja abaixo) |
| `CALCOES` | opcional: `[calção, meião]` de cada clube com a camisa 1, nas cenas em 3D |
| `APARENCIA` | opcional: a aparência dos jogadores nas cenas em 3D, por `nome\|clube` do começo do jogo (veja abaixo) |

### Camisas

Sem desenho em `UNIFORMES`, a camisa do clube é lisa: corpo na cor 1, mangas e gola na cor 2 (como as da base fictícia).
Com ele, a camisa 1 ganha o desenho do clube, na versão web, no artefato e no app (`Uniforme`, em
`packages/dados/src/tipos.ts`; as formas saem de `packages/motor/src/camisa.ts`). As medidas são
as do viewBox `0 0 24 24` da camisa, em que o corpo vai de x 6,7 a 17,3 e de y 2,5 a 21,5:

| Campo | O que é |
|---|---|
| `t` | `v` listras verticais, `h` listras horizontais, `f` faixa diagonal, `p` faixas no peito, `l` lisa (para dizer a cor das mangas e da gola) |
| `s` | `v` e `h`: `[cor, largura]` que se repetem pelo corpo; `p`: as faixas do peito, de cima para baixo |
| `b`, `k`, `y` | cor de fundo (`f`, `p` e `l`), cor da faixa diagonal (`f`) e onde começam as faixas do peito (`p`) |
| `m`, `g` | cor das mangas (sem ela, as listras seguem pelas mangas) e cor da gola e dos punhos (sem ela, a cor 2) |

```js
export const UNIFORMES = {
  TRO: {t: "v", s: [["#000000", 2.12], ["#FFFFFF", 2.12]], m: "#000000", g: "#000000"},  // 5 listras pretas e brancas
  TUI: {t: "f", b: "#FFFFFF", k: "#000000", m: "#FFFFFF", g: "#000000"}                  // branca com faixa preta
};
```

A mesma camisa aparece em todas as telas: `formasDaCamisa` dá o desenho dela em formas de SVG, que a web
(`apps/web/src/ui/camisa.js`) e o app (`componentes/Camisa.tsx`) só põem na tela, e as cenas em 3D a pintam no corpo.

- **Gola**: redonda, em V ou polo, sempre a mesma em cada clube, escolhida pela sigla.
- **Número**: só nas costas (nas cenas em 3D, com o nome em cima). Onde há um número na tela (prancheta, campo visto de cima, ficha
  do jogador, craque do jogo), a camisa aparece de costas; no resto, de frente, com o escudo, que não é o do clube.
- **Cor do número**: a primeira cor do clube que se lê em tudo o que passa atrás dele, ou branco ou preto. Se nenhuma se lê
  (listras claras e escuras), uma tarja lisa vai atrás; com a faixa diagonal, as costas ficam lisas.
- **Listras verticais**: ficam centradas no peito.

As cores do placar, do cachecol do cabeçalho e da camisa de goleiro continuam saindo das cores 1 e 2.

### Aparência dos jogadores

Cada jogador tem um código curto, como `"6dp4f185+"`. O que o código não diz é sorteado pelo id do jogador, sempre do mesmo
jeito; só a altura (`"183"`), por exemplo, já vale. Quem muda de clube leva a aparência junto. As letras e os tons estão em
`packages/cena3d/src/aparencia.ts`.

| Parte | Valores |
|---|---|
| pele | `0` (mais clara) a `9` (mais escura) |
| cabelo | `z` careca, `r` raspado, `c` curto, `d` disfarçado dos lados, `t` topete, `x` crespo, `k` cachos, `b` black power, `n` tranças, `e` dreads, `l` comprido, `q` coque, `m` moicano |
| cor do cabelo | `p` preto, `s` castanho-escuro, `c` castanho, `m` castanho-claro, `l` loiro, `d` descolorido, `r` ruivo, `g` grisalho |
| barba | `0` sem, `1` rala, `2` bigode, `3` cavanhaque, `4` cheia |
| faixa na cabeça | `f`, opcional |
| altura | em cm, opcional; na cena, de 1,63 m a 2 m |
| porte | `-` magro ou `+` forte, opcional |

As quatro primeiras partes vêm sempre juntas.

## Base fictícia

`packages/dados/src/ficticio.ts` é a base do jogo. Ela foi gerada uma vez, com semente fixa, e agora é editada à mão.

- 40 clubes inventados (Tempestade, Trovão, Aurora…), 20 em cada série, com cores, torcida, mando de campo e
  estádio próprios.
- 1.665 jogadores com nomes inventados, com idade, força, potencial e características equilibrados entre os elencos.
- Estádios e clássicos com nomes inventados.
- `NOMES.id = "t26f"`: os jogos salvos ficam separados dos de outras versões do jogo, mesmo no mesmo navegador.

Jogos salvos com outra base **não abrem** com esta: os jogadores não batem, e o jogo avisa que o salvamento é
incompatível.

## Nomes reais

`npm test` e `npm run conferir` barram nomes reais de clubes, estádios, clássicos, competições e jogadores, no código e
nas builds. A lista fica em `scripts/nomes-proibidos.json` só como hashes: o repositório não guarda os nomes. A
conferência quebra o texto em palavras e compara o hash de cada sequência de palavras com a lista.

## Outra base, fora do repositório

Uma versão pessoal com outra base (por exemplo, com nomes reais) não vai para este repositório. Gere o módulo da base
fora dele e aponte a build para ele:

```sh
DADOS=/caminho/para/minha-base.js npm run build:artefato   # → apps/web/dist-artefato-outra-base/index.html
DADOS=/caminho/para/minha-base.js npm run build            # → apps/web/dist-outra-base/ (app)
```

Use um `NOMES.id` diferente de `t26f` para os jogos salvos não se misturarem com os da base fictícia.

### Outra temporada inicial

`NOMES.ano` diz em que temporada o jogo começa (sem ele, 2026): aparece na escolha de clube, antes do primeiro jogo,
na ficha ("Desde 2027") e no texto de importação do CSV. As idades de `BASE_TXT` continuam na escala de 2026: numa
base de 2027, use a idade que o jogador tinha no fim de 2026, e o jogo mostra um ano a mais na primeira temporada.

### Série C

Clubes com série `C` em `CLUBES_TXT` passam a primeira temporada fora das competições e voltam para a B na seguinte, no
lugar dos 4 últimos da B, que vão para a C. Quem está na C perde os melhores (vendidos barato ou liberados), recebe menos
e se reforça na pré-temporada da volta. Sem clubes na C, o jogo é o do artefato original.

### Regras de acesso e queda

Com `NOMES.acessoQueda: true`, quem volta da Série C ganha força como quem sobe para a A (metade da distância até o mais
fraco que ficou na divisão), e quem cai (para a B ou para a C) perde um pouco, mas guarda o maior overall da carreira (o
potencial): na temporada seguinte, a faixa da forma vai `MOT.faixaQueda` pontos mais alto. Quem sai do clube (vendido, emprestado ou
dispensado) perde a faixa maior. A 6ª coluna de `CLUBES_TXT` (a série na temporada anterior) marca quem caiu antes da primeira temporada: a base
traz a força depois da queda e, no potencial dos jogadores formados, a de antes. Sem `acessoQueda`, valem as regras do
artefato original (e o jogo salvo fica igual ao dele).

### Começo na pré-temporada

Com `NOMES.preTemporada: true`, a carreira começa na pré-temporada da primeira temporada (`NOMES.ano`), e não na rodada
1: a janela de transferências fica aberta por `ECO.dias` dias, com o patrocínio e a categoria de base para escolher. O
jogo fica como entre duas temporadas (`G.temp` na anterior, fase `mercado`); contratos, patrocínio e aposentadorias já
são os da primeira temporada, e a tabela, a Copa e o calendário sorteados no começo continuam valendo quando ela começa.
As telas mostram o ano da temporada que vai começar (`temporadaTela`). Sem `preTemporada`, o jogo começa na rodada 1,
como no artefato original.

### Os lances em 3D e o replay do gol

Com `NOMES.replayGol: true`, os gols, as grandes chances e os pênaltis perdidos da partida ao vivo acontecem no campinho, embaixo do placar:
quem está em campo faz a jogada, e o narrador conta a que se viu ("O lance nasce do jogo", em `ARQUITETURA.md`). Depois do gol passa um replay curto, visto de trás do gol. O motor
escreve o roteiro (`packages/motor/src/replay.ts`): cada frase de "como saiu o gol" tem a sua jogada em `JOGADAS`, na
mesma ordem das listas do narrador, e `roteiroGol(G, P, i)` devolve, sempre igual para o mesmo lance, por onde andam
quem marcou, quem deu o passe, o goleiro, os companheiros, os marcadores e a bola (com a altura dela), quando ela cruza
a linha, quanto tempo dura a jogada e as cores das camisas (o visitante troca de camisa quando as duas se confundem; quem
está com a camisa 1 aparece com o desenho dela, de `UNIFORMES`). A cena em 3D do replay e de "Rever os gols" é a de
`packages/cena3d` (three.js), a mesma na web (`apps/web/src/ui/replay3d.js`, com WebGL) e no app
(`apps/mobile/src/telas/aovivo/Replay3D.tsx`, com expo-gl). A aparência de cada jogador é a de
`APARENCIA` ou, sem ela, sorteada pelo id dele (não retrata ninguém). O calção e as meias da camisa 1 são os de `CALCOES`;
sem eles, e com a camisa trocada, usam as duas cores da camisa. O nome e o número vão só nas costas.

**O lance no campinho** (`packages/cena3d/src/lance.ts`). Quando a bola chega ao lugar, `encena` (em `campo.ts`) põe o roteiro para andar com os
corpos que já estão ali. Cada um sai de onde está, na velocidade em que vem, e entra no caminho dele aos poucos, sem correr mais do que uma
pessoa; a bola pode sair do roteiro antes da finalização, mas o gol, a defesa e o que vem depois são sempre no lugar deles. Se alguém está longe
demais (o goleiro, também), a jogada espera por ele. As contas são feitas em pedaços enquanto a bola vai até lá, para não travar o quadro. Quem não
participa sai do caminho e acompanha. No fim, `jogadas.ts` continua dali: a bola fica com o goleiro, sobra ou sai. O relógio espera por etapas
(`etapaDaFesta`, em `aovivo.ts`): a bola chegando, o lance, a comemoração e o replay. Um toque passa à etapa seguinte (`pularEtapa`). Os testes
`lance.test.js` (do motor e da cena) conferem.

**O replay curto** (`trechoDoGol`, em `replay.ts`): do último passe até a bola na rede, com a finalização em câmera lenta, uns 3 s ao todo. Usa a
cena inteira do gol, no mesmo lugar da tela, preparada durante a comemoração. Entra e sai com uma faixa nas cores do time que marcou (`vinheta`, em
`VINHETA_MS`), e a troca acontece quando ela cobre tudo; a cena da substituição usa a mesma faixa. O campinho já volta na saída de bola.

**Sem o campinho em 3D** (campinho desligado, aparelho sem WebGL ou que não acompanha), cada gol, chance e pênalti perdido abre uma cena separada
e inteira, como descrito daqui em diante. É também a cena da disputa de pênaltis e a de "Rever os gols".

O 3D é preparado antes do jogo começar (`prepara3D`: a biblioteca, as formas dos corpos e os programas da placa de vídeo).
Os lances vão na velocidade de um jogo de verdade: uma unidade do campo são 0,68 m, e o tempo da cena em 1x são segundos.
Cada chute tem a velocidade dele (`VEL`, em `replay.ts`); a bola pelo alto sobe e cai na gravidade, e por isso um lançamento ou
uma cobertura demoram mais, com uma cena maior; ninguém corre mais do que uma pessoa. O teste `tempos.test.js` confere.

Tudo está na proporção de um campo de verdade, no replay (`MEDIDAS`, em `cena.ts`) e no campinho (`MEDIDAS_CAMPO`, em `campo.ts`):
os corpos, o gol de 7,32 × 2,44 m e a gravidade. Só a bola do campinho é um terço maior, para ser vista no celular.

A jogada pode ter dribles (`Roteiro.dribles`: finta de corpo, pedalada, elástico, corte seco, caneta, chapéu, giro e drible no
goleiro), com o movimento de quem dribla e a reação do marcador em `drible.ts`. A frase manda: "pedala", "elástico", "caneta",
"chapéu", "corte seco" e "gira" mostram isso mesmo; nas outras, é sorteado. Carrinho, voleio, peixinho, cavadinha e chute caindo também
têm o movimento deles (`movimento.ts` e, para quem vai ao chão, `chao.ts`), e na cabeçada o marcador sobe junto. Quem está sem a bola
acompanha a jogada (`acompanha`, em `replay.ts`), sem cruzar o caminho dela nem ficar impedido. Depois do gol, a câmera mostra a
bola na rede e corta para quem marcou, que comemora de um de quatro jeitos (`Roteiro.festa`). O teste `lances.test.js` confere.

A rede (`rede.ts`) é um pano quadrado, em caixa: a bola a empurra, a onda corre pelo fundo, pelo teto e pelos lados, e ela
sossega. A mesma força freia a bola (`voo.ts`), que escorre pelo pano e para dentro do gol. No app, o pano tem menos nós. O teste
`rede.test.js` confere que a bola nunca a atravessa.

O tempo da cena só conta com o primeiro quadro na tela; se o aparelho engasga, a cena espera em vez de pular um pedaço, e a
comemoração acaba mais tarde (`atrasarFesta`, no motor). Um lance que chega durante o preparo espera até 2,5 s por ele.

Sem WebGL (ou só com o desenhado pelo processador), a cena é a metade do campo vista de cima, com as camisas: na web,
`apps/web/src/ui/replay.js` (um SVG animado); no app, `apps/mobile/src/telas/aovivo/Replay.tsx` (o campo em SVG e as
camisas, a bola e a câmera movidas pelo `Animated`, no driver nativo). A geometria do desenho e a câmera que acompanha a bola também são do motor
(`DESENHO`, `pontoCena`, `cameraCena`), para as duas telas mostrarem a mesma cena.

Na cena separada, a comemoração do gol dura a cena (em 2x ela passa mais rápido; em 4x não há lance nem cena) e o relógio espera por ela; um
toque a encerra (`pularFesta`). Na cena vista de cima, o gol do adversário é mostrado ao contrário, com o ataque para baixo. Em Carreira >
Opções, o técnico escolhe entre o replay de todos os gols, só o dos gols do seu time ou nenhum (`G.rep`); os lances no campinho não dependem disso; com a preferência do aparelho por
menos movimento, a comemoração é a de sempre. Sem `replayGol`, o jogo ao vivo é o do artefato original.

O campinho ao vivo, logo abaixo do placar, também é em 3D: `packages/cena3d/src/campo.ts`, mostrado por
`apps/web/src/ui/campinho3d.js` e `apps/mobile/src/telas/aovivo/Campo3D.tsx`. A cada minuto, o motor diz a posse, as
finalizações até ali e onde cada um fica com e sem a bola (`quadroVivo`); a cena joga sozinha entre um minuto e outro
(`jogadas.ts`): quem tem a bola conduz, passa, lança, cruza ou chuta, os companheiros se oferecem, e quem defende aperta,
cobre e marca. Ela só encena: não decide nada da partida, a posse acompanha a do motor pelo total e só aparecem os chutes que
ele contou (nem todos cabem no tempo da cena). O campinho, a deixa e a cena de um lance andam no mesmo ritmo, que acompanha a
velocidade do jogo (`RITMO_CAMPO`, em `aovivo.ts`): 1,2 segundo de bola rolando por segundo de tela em 1x, 2 em 2x e 2,8 em 4x. O minuto do
relógio é `MIN_MS`, no mesmo arquivo: 0,6 s em 1x (0,3 em 2x e 0,15 em 4x). Para o jogo todo andar mais depressa ou mais devagar, é
só mudar esse número. A câmera segue a bola aos poucos, vai para onde ela vai chegar e ignora idas e voltas curtas (`SEGUE`, `FOLGA` e
`ARRANQUE`, em `campo.ts`). Só quem aparece na tela é calculado e desenhado, e a tela alivia o desenho aos poucos (a nitidez e a sombra
na web; a sombra e os quadros por segundo no app) se o aparelho não acompanha, e volta quando ele se recupera (`compasso.ts`). Na saída de bola e na volta de um replay
(`quadrosDaCena`), todos já aparecem no lugar. Com o jogo pausado, a cena para. Na web há um canvas só, que passa do campinho
para o replay e volta. Sem 3D, ou num aparelho que não acompanha, fica o campo visto de cima (`campinho.js` e `Campinho.tsx`).

Num lance com a bola rolando, a jogada é escrita de onde cada um está (`escrever.ts`). Na bola parada, ou se nada cabe a tempo, o campinho leva a
bola até onde ele começa: é a deixa. O
relógio espera até `DEIXA_MS` (2,8 s na tela em 1x e 1,7 s em 2x), e o lance começa assim que a bola chega; um toque no campinho o começa já. O motor diz de
quem é a bola, quem começa e onde (`inicioDaCena`, em `replay.ts`), e o campinho faz a jogada (`levaAte`, em `campo.ts`); na bola
parada, um aviso diz "Escanteio", "Falta", "Lateral" ou "Pênalti". O escanteio nasce de um ataque, e por isso pode levar até
`DEIXA_ESC_MS` (3,7 s em 1x e 2,2 s em 2x): o time que vai cobrar recupera a bola, chega perto do gol pelo lado da cobrança, e ela sai num desvio de quem
defende (cruzamento ou chute travado, cabeçada da zaga, defesa do goleiro, ou o corte de um zagueiro apertado perto do gol). Ninguém
manda a bola de longe contra o próprio gol. Quando ela está longe, o campinho apressa um pouco o ritmo para dar tempo. No lateral é igual, no tempo das outras. No campo visto de cima são duas etapas: o ataque e a
saída (`quadrosDaDeixa`). Até a jogada se resolver, a tela conta a partida como ela estava
antes do lance (`partidaNaTela` e `emSuspense`), para o placar, o narrador e os lances não entregarem o resultado. Na volta de uma chance,
a bola fica com quem o lance mostrou (`quadroDepois`). Não há deixa em 4x, sem o campinho ou o replay, com a preferência por menos
movimento, na disputa de pênaltis nem numa tela que não a pede (`vv.deixas`). A partida é a mesma com ou sem ela.

Numa substituição do seu jogo, dos dois times, o relógio para e o campinho mostra a troca na lateral, com uma tarja com os
nomes; um toque pula. A parada é do motor (`vv.parada` em `aovivo.ts`: `TROCA_MS` para a primeira troca e `TROCA_MAIS_MS` para
cada outra na mesma parada, mais curtas em 2x). As trocas que o técnico faz com o jogo parado aparecem juntas quando ele
continua, e as do minuto de um gol, depois da comemoração. Não há parada nas trocas do intervalo, em 4x, com o campinho
desligado, com a preferência por menos movimento nem numa tela que não a pede (`vv.trocas`). A partida é a mesma com ou sem ela.

Os cartões e as lesões do seu jogo, dos dois times, acontecem no campinho. O relógio para, a jogada vai até a falta (`ocorre`, em
`campo.ts`), quem a sofre cai, o árbitro chega e mostra o cartão, e o jogo recomeça com a cobrança. O campinho encena a
frase do narrador (`jeitoDoCaso`, em `narrador.ts`): carrinho, chegada atrasada ou tranco; reclamação, cera ou simulação, sem falta em
ninguém; na lesão, uma dividida ou a queda sozinho. O motor diz quanto dura cada parte (`CASO_MS`), a tela avisa quando a falta
aconteceu (`houveCaso`), e só com o cartão na mão do árbitro o narrador, os lances e a escalação o contam (`partidaNaTela`). Um toque
pula. Na lesão do seu time, o painel da troca obrigatória abre depois da cena. No campo visto de cima, os dois e a bola se encontram
(`quadroDoCaso` e `quadroNoCaso`). Não há parada em 4x, com o campinho desligado, com a preferência por menos movimento, numa tela que não a pede
(`vv.casos`) nem no minuto de um gol que fecha um tempo. A partida é a mesma com ou sem ela.

Quem foi expulso deixa o campo pela lateral mais perto, com a câmera nele, e a cobrança espera por isso: a tela diz quando ele saiu
(`expulsoSaiu`), em até `CASO_MS.sair`. No campo visto de cima, ele vai até a lateral dos bancos (`quadroDoExpulso`, em `SAI_DE_CIMA`).

A tarja do amarelo fica até a cobrança. Depois do cartão, o minuto só volta a andar quando a falta é batida (`vv.cobrar`). `Volta`, em `aovivo.ts`, diz como: `fal`, a falta;
`livre`, o tiro livre depois de reclamação, cera ou simulação; `meta`, o tiro de meta depois da cera do goleiro. Antes dela vêm os outros
casos do minuto e as trocas, como a do goleiro expulso. A bola fica fora da área de quem fez a falta (dentro, seria pênalti), os
adversários ficam a 9,15 m, com barreira se o gol está perto, e o árbitro autoriza quando todos estão no lugar, ou perto do fim do prazo
(`CASO_MS.cobranca`). O campinho em 3D começa a preparação em `cobra`, a tela avisa quando a bola sai do pé (`cobrouCaso`), e no campo
visto de cima os jogadores vão para o lugar (`quadroDaCobranca`) e o relógio volta depois de `COBRA_DE_CIMA`. Uma lesão não tem cobrança.

No começo de cada tempo e depois de cada gol, o minuto só anda quando a bola sai do círculo central: o campinho diz em `vv.noMeio` se
ela ainda está lá, e o relógio espera até `SAIDA_MAX_MS`. No campo visto de cima, espera `SAIDA_MS`. Vale nas mesmas condições
(`vv.saidas`), e também em 4x.

Uma frase nova de cartão ou de lesão é encenada pelas palavras dela (`JEITOS`, em `narrador.ts`); sem nenhuma conhecida, é uma chegada
atrasada. O teste `caso.test.js` confere.

Uma frase nova de gol no narrador pede a sua jogada em `JOGADAS`, na mesma posição: o teste `replay.test.js` confere
que as duas listas têm o mesmo tamanho, que a jogada combina com a frase (cabeçada, escanteio, lado do campo, saída do
goleiro...) e que todo roteiro fecha (ninguém sai do campo ou se teletransporta, a bola termina na rede).

Depois do jogo, os gols, os pênaltis perdidos e as cobranças do seu time e do adversário podem ser vistos de novo, pelo botão embaixo do
placar ou tocando no gol da lista (`rever.ts` no motor; `apps/web/src/ui/rever.js` e `apps/mobile/src/telas/rodada/Rever.tsx`). Também só
com `replayGol`. O som da partida não depende dela: sem o campinho e as cenas, ficam a torcida, os apitos e os gols.

### Outro nome para o jogo

O nome também pode vir da base, em `NOMES.jogo` (todos os campos são opcionais):

| Campo | Onde aparece | Padrão |
|---|---|---|
| `nome` | título da página, cabeçalho, manifesto da versão web, mensagens de erro ao abrir um jogo salvo | `Técnico 2026` |
| `arquivo` | começo do nome do arquivo exportado e campo `app` dentro dele | `Tecnico 2026` |
| `chamada` | primeira linha embaixo do nome, na escolha de clube | vazio |
| `intro` | parágrafo na escolha de clube e no começo das regras | vazio |
| `simbolo` | o desenho no cabeçalho antes da escolha do clube: `{vb, svg}`, o viewBox e o miolo de um SVG só com formas (sem texto, estilos nem transformações), na versão web e no app | a bola |

`NOMES.titulo` muda só o título do artefato. No app de Android e iOS (`apps/mobile`), o nome, o identificador, os
ícones e a abertura vêm de uma pasta de marca, lida pelo `app.config.ts` quando o `expo prebuild` gera os projetos:

```sh
TITULO="Outro nome" PASTA=/caminho/da/marca/expo node apps/mobile/scripts/gerar-icones.mjs   # ícones e abertura com o nome
DADOS=/caminho/da/base.js MARCA=/caminho/da/marca npx expo prebuild --clean                  # dentro de apps/mobile
```

`marca.json` tem `nome` e `appId`. A pasta `expo/`, se existir, tem `icone.png`, `icone-frente.png` e `splash.png`
(o que faltar vem do padrão). O `splash.png` é a abertura do iOS; no Android a abertura é o `icone-frente.png`, porque
desde o Android 12 o sistema recorta a imagem num círculo, que cortaria o nome.

## Trocar a base

Basta outro módulo (JavaScript ou TypeScript) com as mesmas exportações, descritas em `packages/dados/src/tipos.ts`
(interface `Dados`). Aponte `@dados` para ele com `DADOS=caminho` (ou em `apps/web/vite.config.js`). Dentro
do jogo também dá para importar elencos em CSV (“Importar elencos”, na escolha de clube).
