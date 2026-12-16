# Formato do jogo salvo

## O jogo compactado (`src/save/compactar.js`)

`compactar(G)` devolve duas strings JSON:

- `meta`: o estado do jogo sem a lista de jogadores (`G.v = 5`, temporada, rodada, tabela, finanças, Copa,
  negociações…). Jogadores criados durante o jogo (categoria de base) vão inteiros em `meta.xp`.
- `jog`: `{k, d}`. Em `k` vão as chaves dos jogadores da base (`clube|nome`). Em `d` vão os valores de cada
  jogador na ordem de `CHAVES`.

`descompactar(meta, jog, base)` casa os jogadores pela chave. A base pode mudar (novas forças, elencos maiores) sem
perder o jogo, desde que pelo menos 60% das chaves existam. Se não existirem, o jogo é marcado como incompatível.

## Onde fica

| Onde | Chaves / caminho |
|---|---|
| Navegador e artefato (`localStorage`) | `<id>-meta`, `<id>-jog`, `<id>-base` (base importada), `<id>-lista`, `<id>-s-<carreira>` |
| App (arquivos) | as mesmas chaves, em `Directory.Data/jogos/<chave>.txt` |
| Artefato (banco do Claude) | `data/users/<uid>/save` (índice v2) + pedaços `a0…`/`b0…` de 180 KB (gzip em base64), em vagas alternadas; `lista` e `s-<carreira>-<vaga><i>` para os jogos da lista |

`<id>` é `NOMES.id`: `t26f` na base fictícia.

No banco, o índice só passa a apontar para a vaga nova depois que todos os pedaços dela foram gravados. Um
salvamento interrompido nunca estraga o anterior. No app, cada arquivo é gravado como `.tmp` e depois renomeado.

## Levar para outro aparelho

- **Arquivo** `Burro ou Genio <carreira>.json`: `{app, v: 1, carreira, clube, temporada, t, meta, jog, base}`.
  Arquivos com outro nome (os antigos, `Tecnico 2026 …`, ou de uma versão com outra marca) abrem do mesmo jeito: o
  campo `app` não é conferido.
  No app, ele vai pelo menu de compartilhar (Arquivos, Drive, WhatsApp…). Para abrir, use *Abrir arquivo do jogo*, na aba Carreira.
- **Código**: `T26Z:` + gzip em base64 do JSON `{v: 1, meta, jog, base}`, ou `T26J:` sem compactação.
