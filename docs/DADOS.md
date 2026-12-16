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

`src/data/ficticio.js` é a base do jogo. Ela foi gerada uma vez, com semente fixa, e agora é editada à mão.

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
DADOS=/caminho/para/minha-base.js npm run build:artefato   # → dist-artefato-outra-base/index.html
DADOS=/caminho/para/minha-base.js npm run build            # → dist-outra-base/ (app)
```

Use um `NOMES.id` diferente de `t26f` para os jogos salvos não se misturarem com os da base fictícia.

## Trocar a base

Basta outro módulo com as mesmas exportações. Aponte `@dados` para ele em `vite.config.js`, ou edite o gerador. Dentro
do jogo também dá para importar elencos em CSV (“Importar elencos”, na escolha de clube).
