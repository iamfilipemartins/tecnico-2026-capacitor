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

### Outro nome para o jogo

O nome também pode vir da base, em `NOMES.jogo` (todos os campos são opcionais):

| Campo | Onde aparece | Padrão |
|---|---|---|
| `nome` | título da página, cabeçalho, manifesto da versão web, mensagens de erro ao abrir um jogo salvo | `Técnico 2026` |
| `arquivo` | começo do nome do arquivo exportado e campo `app` dentro dele | `Tecnico 2026` |
| `chamada` | primeira linha embaixo do nome, na escolha de clube | vazio |
| `intro` | parágrafo na escolha de clube e no começo das regras | vazio |

`NOMES.titulo` muda só o título do artefato. Para o app nativo, o nome e o identificador ficam nos projetos Android e
iOS; aplique outra marca depois de `npm ci` e antes de `npx cap sync`, dentro de `apps/web`:

```sh
TITULO="Outro nome" PASTA=/tmp/marca/arte node scripts/gerar-icones.mjs   # ícone e tela de abertura com o nome
node scripts/aplicar-marca.mjs /caminho/da/marca                          # marca.json e, se houver, nativo/
```

`marca.json` tem `nome` e `appId`. A pasta `nativo/`, se existir, é copiada por cima do projeto nos mesmos caminhos
(por exemplo, os ícones gerados pelo `@capacitor/assets`).

## Trocar a base

Basta outro módulo (JavaScript ou TypeScript) com as mesmas exportações, descritas em `packages/dados/src/tipos.ts`
(interface `Dados`). Aponte `@dados` para ele com `DADOS=caminho` (ou em `apps/web/vite.config.js`). Dentro
do jogo também dá para importar elencos em CSV (“Importar elencos”, na escolha de clube).
