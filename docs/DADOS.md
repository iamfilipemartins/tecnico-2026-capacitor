# Dados

O conjunto de dados é um módulo com estas exportações (o alias `@dados` aponta para ele):

| Exportação | O que é |
|---|---|
| `CLUBES_TXT` | uma linha por clube: `sigla,nome,série,cor1,cor2` (20 na Série A, 20 na B) |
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

### Outro nome para o jogo

O nome também pode vir da base, em `NOMES.jogo` (todos os campos são opcionais):

| Campo | Onde aparece | Padrão |
|---|---|---|
| `nome` | título da página, cabeçalho, manifesto da versão web, mensagens de erro ao abrir um jogo salvo | `Técnico 2026` |
| `arquivo` | começo do nome do arquivo exportado e campo `app` dentro dele | `Tecnico 2026` |
| `chamada` | primeira linha embaixo do nome, na escolha de clube | vazio |
| `intro` | parágrafo na escolha de clube e no começo das regras | vazio |

`NOMES.titulo` muda só o título do artefato. No app de Android e iOS (`apps/mobile`), o nome, o identificador, os
ícones e a abertura vêm de uma pasta de marca, lida pelo `app.config.ts` quando o `expo prebuild` gera os projetos:

```sh
TITULO="Outro nome" PASTA=/caminho/da/marca/expo node apps/mobile/scripts/gerar-icones.mjs   # ícones e abertura com o nome
DADOS=/caminho/da/base.js MARCA=/caminho/da/marca npx expo prebuild --clean                  # dentro de apps/mobile
```

`marca.json` tem `nome` e `appId`. A pasta `expo/`, se existir, tem `icone.png`, `icone-frente.png` e `splash.png`
(o que faltar vem do padrão).

## Trocar a base

Basta outro módulo (JavaScript ou TypeScript) com as mesmas exportações, descritas em `packages/dados/src/tipos.ts`
(interface `Dados`). Aponte `@dados` para ele com `DADOS=caminho` (ou em `apps/web/vite.config.js`). Dentro
do jogo também dá para importar elencos em CSV (“Importar elencos”, na escolha de clube).
