# Burro ou Gênio

Na arquibancada, técnico só tem dois nomes: burro, quando perde, e gênio, quando ganha. Assuma um clube, cumpra as
metas da diretoria e faça sucesso em cada time por onde passar.

Jogo de gerenciamento de futebol: 40 clubes nas Séries A e B, 38 rodadas, Copa, playoff de acesso, mercado, finanças,
categoria de base e partida ao vivo narrada. Nasceu como o artefato **Técnico 2026** do Claude; este repositório o leva
para app de Android e iOS com [Capacitor](https://capacitorjs.com), sem mudar a lógica do jogo.

- **O mesmo motor do artefato.** O código do artefato foi dividido em módulos sem mudar a lógica. Um teste joga
  temporadas inteiras com sorte fixa e compara o jogo depois de cada passo com o registrado, então nenhuma regra muda
  sem querer.
- **Base fictícia.** Clubes, jogadores, estádios e clássicos são inventados (`src/data/ficticio.js`). Uma conferência
  barra nomes reais no código e nas builds. Outra base, e até outro nome para o jogo e o app, pode vir de fora do
  repositório. Veja [docs/DADOS.md](docs/DADOS.md).
- **Três jeitos de jogar, do mesmo código.** O app de Android e iOS (Capacitor), a versão web no GitHub Pages
  (instalável na Tela de Início e jogável sem internet) e um HTML único para publicar como artefato.

**Jogar no navegador:** https://iamfilipemartins.github.io/tecnico-2026-capacitor/

## Comandos

Node 24 ou mais novo (o Capacitor 9 exige).

```sh
npm ci
npm run dev              # navegador, com recarga automática
npm test                 # motor igual ao registrado, base fictícia, salvamento, temporada inteira
npm run test:e2e         # escolher clube, jogar, salvar e reabrir numa tela de iPhone (Playwright)
npm run build            # app e versão web → dist/
npm run build:artefato   # artefato → dist-artefato/index.html
npm run conferir         # nenhum nome real no código e nas builds
npm run ios              # build + cap sync + abre no Xcode
npm run android          # build + cap sync + abre no Android Studio
```

## Testar no iPhone

| Caminho | Precisa de | Dura |
|---|---|---|
| **Xcode no Mac (mais simples)** | Mac com Xcode, cabo USB, Apple ID gratuito | 7 dias, depois é só rodar de novo |
| **IPA da CI + Sideloadly/AltStore** | Windows ou Mac (sem Xcode), Apple ID gratuito | 7 dias |
| **TestFlight** | Conta paga de desenvolvedor da Apple (US$ 99/ano) | 90 dias por build, instala pelo app TestFlight |
| **Versão web (GitHub Pages)** | Só o iPhone | Sempre: atualiza sozinha a cada push |

### Com Mac

1. Instale o Xcode (App Store) e entre com o seu Apple ID em *Xcode › Settings › Accounts*.
2. No iPhone: *Ajustes › Privacidade e Segurança › Modo de Desenvolvedor* → ativar (o iPhone reinicia).
   A opção só aparece depois de conectar o iPhone ao Mac com o Xcode aberto uma vez.
3. Neste repositório: `npm ci && npm run ios`.
4. No Xcode: alvo **App** › *Signing & Capabilities* › *Team*: escolha o seu Apple ID (*Personal Team*).
   Se o Xcode reclamar do identificador, troque `io.github.iamfilipemartins.burroougenio` por outro único.
5. Escolha o seu iPhone no topo do Xcode e aperte ▶. Na primeira vez, no iPhone:
   *Ajustes › Geral › VPN e Gerenciamento de Dispositivos* › confiar no seu Apple ID.

Com o iPhone ligado ao Mac, `npm run ios:run` faz tudo pelo terminal. A assinatura gratuita vale 7 dias. Depois disso
o app não abre até você rodar de novo pelo Xcode. Os jogos salvos continuam lá.

### Sem Mac

A CI (`.github/workflows/ios.yml`) compila num Mac do GitHub e gera um `.ipa` **sem assinatura**:

1. Faça push para `main` (ou *Actions › iOS › Run workflow*).
2. Baixe `burro-ou-genio-ipa-sem-assinatura` em *Actions › iOS › (execução) › Artifacts* e descompacte.
3. Instale com o [Sideloadly](https://sideloadly.io) (Windows/Mac): iPhone no cabo, arraste o `.ipa`, entre com o
   Apple ID. Ou use o [AltStore](https://altstore.io).
4. Ative o Modo de Desenvolvedor e confie no perfil, como nos passos 2 e 5 acima.

O app pede **iOS 17.5 ou mais novo**: as cores dos temas claro e escuro usam `light-dark()` do CSS.

## Versão web (GitHub Pages)

`.github/workflows/pages.yml` publica a build do app (`dist/`) a cada push na `main`. Antes de publicar, ele confere
que nenhum nome real (clube, estádio, jogador, competição) foi parar na build.

**No iPhone:** abra o link no **Safari**, toque em *Compartilhar* › *Adicionar à Tela de Início*. O jogo abre em tela
cheia, como um app, e funciona sem internet depois da primeira visita. No Android (Chrome): menu › *Instalar app*.

- Os jogos ficam no armazenamento do navegador **daquele aparelho**. O jogo da Tela de Início e o do Safari são
  separados. Para levar a outro aparelho, use *Salvar jogo* (arquivo) ou o código do jogo.
- Com o app na Tela de Início, o iOS não apaga os dados por falta de uso. Mesmo assim, salve um arquivo de vez em
  quando.
- Com internet, o jogo sempre abre na versão mais recente publicada. Sem internet, abre a última que baixou.

**Ativar (uma vez):** *Settings › Pages › Build and deployment › Source: GitHub Actions*. Depois, rode de novo o
workflow *Pages* (*Actions › Pages › Re-run*). Em repositório privado, o GitHub Pages pede o plano GitHub Pro. O site
publicado é sempre público, mas só leva a base fictícia.

## Android

Mais simples: baixe `burro-ou-genio-apk` em *Actions › Android › Artifacts*, passe o `.apk` para o celular e
abra (o Android pede para permitir instalar de fontes desconhecidas). Com o Android Studio: `npm run android`.

## Estrutura

```
src/engine/     motor do jogo (sem tela): partida, rodada, tabela, temporada, Copa, mercado, finanças…
src/ui/         telas e ações (render, partida ao vivo, mercado, ficha, carreira…) e estilos/
src/save/       compactar e descompactar o jogo, jogos salvos, arquivo e código do jogo, banco do artefato
src/platform/   web.js (artefato), nativo.js (Capacitor e versão web) e sw-modelo.js (modo offline da versão web)
src/data/       base.js (leitura) e ficticio.js (a base fictícia)
scripts/        conferência de nomes reais (a lista fica só como hashes), ícones e marca do app
tests/          motor registrado, base fictícia, temporada inteira, salvar e reabrir
e2e/            Playwright numa tela de iPhone
android/ ios/   projetos nativos do Capacitor
```

Mais em [docs/ARQUITETURA.md](docs/ARQUITETURA.md) e [docs/FORMATO-SAVE.md](docs/FORMATO-SAVE.md).
