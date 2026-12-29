# Técnico 2026

Jogo de gerenciamento de futebol: 40 clubes nas Séries A e B, 38 rodadas, Copa, playoff de acesso, mercado, finanças,
categoria de base e partida ao vivo narrada. Este repositório leva o artefato **Técnico 2026** do Claude para app de
Android e iOS em React Native ([Expo](https://expo.dev)) e para a web, sem mudar a lógica do jogo.

- **O mesmo motor do artefato.** O código do artefato foi dividido em módulos sem mudar a lógica. Um teste joga
  temporadas inteiras com sorte fixa e compara o jogo depois de cada passo com o registrado, então nenhuma regra muda
  sem querer.
- **Base fictícia.** Clubes, jogadores, estádios e clássicos são inventados (`packages/dados/src/ficticio.ts`). Uma conferência
  barra nomes reais no código e nas builds. Outra base, e até outro nome para o jogo e o app, pode vir de fora do
  repositório. Veja [docs/DADOS.md](docs/DADOS.md).
- **Três jeitos de jogar, do mesmo motor.** O app de Android e iOS (React Native, `apps/mobile`), a versão web no
  GitHub Pages (instalável na Tela de Início e jogável sem internet) e um HTML único para publicar como artefato (as
  duas em `apps/web`).

**Jogar no navegador:** https://iamfilipemartins.github.io/tecnico-2026-capacitor/

## Comandos

Node 24 ou mais novo. É um monorepo (npm workspaces): os comandos abaixo rodam na raiz.

```sh
npm ci
npm run dev              # versão web no navegador, com recarga automática
npm test                 # motor igual ao registrado, base fictícia, salvamento, temporada inteira, comandos
npm run typecheck        # tipos do motor, da base, da versão web e do app (TypeScript estrito)
npm run test:e2e         # versão web: escolher clube, jogar, salvar e reabrir numa tela de iPhone (Playwright)
npm run test:e2e:app     # app (no export web dele): carreira, partida ao vivo, paridade com a versão web e acessibilidade
npm run build            # versão web → apps/web/dist/
npm run build:artefato   # artefato → apps/web/dist-artefato/index.html
npm run conferir         # nenhum nome real no código e nas builds
npm run app              # app no Expo (Expo Go no celular, ou "w" para abrir no navegador)
npm run ios              # app compilado no Xcode e aberto no simulador ou no iPhone ligado ao Mac
npm run android          # app compilado e aberto no emulador ou no Android ligado por cabo
```

## Baixar o app

A CI (`.github/workflows/app.yml`) monta o app sob demanda (*Actions › App › Run workflow*, no branch escolhido), sem
conta Expo nem da Apple, e roda antes os testes no navegador e o fluxo de ponta a ponta (Maestro) num emulador Android.
Os arquivos ficam em *Actions › App › (execução) › Artifacts*:

- **Android:** `tecnico-2026-app-apk`. Passe o `.apk` para o celular e abra (o Android pede para permitir instalar de
  fontes desconhecidas).
- **iPhone:** `tecnico-2026-app-ipa-sem-assinatura`, um `.ipa` sem assinatura para instalar com o
  [Sideloadly](https://sideloadly.io) (Windows/Mac: iPhone no cabo, arraste o `.ipa`, entre com o Apple ID) ou o
  [AltStore](https://altstore.io). Depois, no iPhone: ative *Ajustes › Privacidade e Segurança › Modo de
  Desenvolvedor* e confie no perfil em *Ajustes › Geral › VPN e Gerenciamento de Dispositivos*.

O app pede **iOS 16.4** ou **Android 7** ou mais novos. O identificador (`io.github.iamfilipemartins.tecnico2026`) é o
mesmo do app Capacitor que este substituiu: no iPhone, instalado por cima do antigo com o mesmo Apple ID, o app novo
abre os jogos salvos dele. No Android, o `.apk` antigo foi assinado com outra chave: desinstale o antigo antes (os
jogos dele se perdem; guarde antes o código do jogo, em *Carreira*, ou um arquivo com *Salvar jogo*).

### Testar no iPhone

| Caminho | Precisa de | Dura |
|---|---|---|
| **IPA da CI + Sideloadly/AltStore** | Windows ou Mac (sem Xcode), Apple ID gratuito | 7 dias, depois é só instalar de novo |
| **Xcode no Mac** | Mac com Xcode, cabo USB, Apple ID gratuito | 7 dias |
| **TestFlight** | Conta paga de desenvolvedor da Apple (US$ 99/ano) | 90 dias por build, instala pelo app TestFlight |
| **Versão web (GitHub Pages)** | Só o iPhone | Sempre: atualiza quando o workflow *Pages* roda |

**Com Mac:** instale o Xcode e entre com o seu Apple ID em *Xcode › Settings › Accounts*; ative o Modo de
Desenvolvedor no iPhone (a opção só aparece depois de ligar o iPhone ao Mac com o Xcode aberto uma vez). Neste
repositório: `npm ci && npm run ios -- --device`. Se o Xcode pedir a assinatura, abra `apps/mobile/ios/*.xcworkspace`,
escolha o seu Apple ID (*Personal Team*) em *Signing & Capabilities* e rode de novo. A assinatura gratuita vale 7 dias;
depois disso o app não abre até ser instalado de novo, e os jogos salvos continuam lá.

## Versão web (GitHub Pages)

`.github/workflows/pages.yml` publica a versão web (`apps/web/dist/`) da `main` sob demanda (*Actions › Pages › Run
workflow*). Antes de publicar, ele confere que nenhum nome real (clube, estádio, jogador, competição) foi parar na build.

**No iPhone:** abra o link no **Safari**, toque em *Compartilhar* › *Adicionar à Tela de Início*. O jogo abre em tela
cheia, como um app, e funciona sem internet depois da primeira visita. No Android (Chrome): menu › *Instalar app*.

- Os jogos ficam no armazenamento do navegador **daquele aparelho**. O jogo da Tela de Início e o do Safari são
  separados. Para levar a outro aparelho, use *Salvar jogo* (arquivo) ou o código do jogo.
- Com o app na Tela de Início, o iOS não apaga os dados por falta de uso. Mesmo assim, salve um arquivo de vez em
  quando.
- Com internet, o jogo sempre abre na versão mais recente publicada. Sem internet, abre a última que baixou.

**Ativar (uma vez):** *Settings › Pages › Build and deployment › Source: GitHub Actions*. Depois, rode o workflow
*Pages* (*Actions › Pages › Run workflow*). Em repositório privado, o GitHub Pages pede o plano GitHub Pro. O site
publicado é sempre público, mas só leva a base fictícia.

## Estrutura

```
packages/motor/      @jogo/motor: o motor do jogo, sem tela (partida, rodada, partida ao vivo, narrador, tabela,
                     temporada, Copa, mercado, finanças…), o jogo compactado e os testes do motor
packages/dados/      @jogo/dados: a base fictícia
packages/cena3d/     @jogo/cena3d: o replay e o campinho em 3D (three.js) e os sons da partida, os mesmos na versão web e no app
apps/mobile/         @jogo/mobile: o app de Android e iOS em React Native (Expo + expo-router): telas, partida ao
                     vivo, Plataforma do app (arquivos, compartilhar, vibrar, tela ligada), tema, fontes
                     (scripts/fontes.py), ícones (scripts/gerar-icones.mjs), sons (scripts/sons.mjs), e2e/ (Playwright no export web) e o fluxo Maestro em .maestro/
apps/web/            @jogo/web: a interface web (telas, partida ao vivo, estilos), jogos salvos, plataforma (web.js
                     para o artefato e o navegador, site.js para a versão web com modo offline) e e2e/ (Playwright)
scripts/             conferência de nomes reais (a lista fica só como hashes)
```

Mais em [docs/ARQUITETURA.md](docs/ARQUITETURA.md) e [docs/FORMATO-SAVE.md](docs/FORMATO-SAVE.md).
