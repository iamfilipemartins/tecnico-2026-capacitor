# Técnico 2026 (Capacitor)

Jogo de gerenciamento de futebol: 40 clubes nas Séries A e B, 38 rodadas, Copa, playoff de acesso, mercado, finanças,
categoria de base e partida ao vivo narrada. Este repositório leva o artefato **Técnico 2026** do Claude para app de
Android e iOS com [Capacitor](https://capacitorjs.com), sem mudar a lógica do jogo.

- **O mesmo motor do artefato.** O código do artefato foi dividido em módulos sem mudar a lógica. Um teste joga
  temporadas inteiras com sorte fixa e compara o jogo depois de cada passo com o registrado, então nenhuma regra muda
  sem querer.
- **Base fictícia.** Clubes, jogadores, estádios e clássicos são inventados (`packages/dados/src/ficticio.ts`). Uma conferência
  barra nomes reais no código e nas builds. Outra base, e até outro nome para o jogo e o app, pode vir de fora do
  repositório. Veja [docs/DADOS.md](docs/DADOS.md).
- **Três jeitos de jogar, do mesmo código.** O app de Android e iOS (Capacitor), a versão web no GitHub Pages
  (instalável na Tela de Início e jogável sem internet) e um HTML único para publicar como artefato.

**Jogar no navegador:** https://iamfilipemartins.github.io/tecnico-2026-capacitor/

## Comandos

Node 24 ou mais novo (o Capacitor 9 exige). É um monorepo (npm workspaces): os comandos abaixo rodam na raiz.

```sh
npm ci
npm run dev              # navegador, com recarga automática
npm test                 # motor igual ao registrado, base fictícia, salvamento, temporada inteira, comandos
npm run typecheck        # tipos do motor, da base e do app (TypeScript estrito)
npm run test:e2e         # escolher clube, jogar, salvar e reabrir numa tela de iPhone (Playwright)
npm run build            # app e versão web → apps/web/dist/
npm run build:artefato   # artefato → apps/web/dist-artefato/index.html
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
   Se o Xcode reclamar do identificador, troque `io.github.iamfilipemartins.tecnico2026` por outro único.
5. Escolha o seu iPhone no topo do Xcode e aperte ▶. Na primeira vez, no iPhone:
   *Ajustes › Geral › VPN e Gerenciamento de Dispositivos* › confiar no seu Apple ID.

Com o iPhone ligado ao Mac, `npm run ios:run` faz tudo pelo terminal. A assinatura gratuita vale 7 dias. Depois disso
o app não abre até você rodar de novo pelo Xcode. Os jogos salvos continuam lá.

### Sem Mac

A CI (`.github/workflows/ios.yml`) compila num Mac do GitHub e gera um `.ipa` **sem assinatura**:

1. Faça push para `main` (ou *Actions › iOS › Run workflow*).
2. Baixe `tecnico-2026-ipa-sem-assinatura` em *Actions › iOS › (execução) › Artifacts* e descompacte.
3. Instale com o [Sideloadly](https://sideloadly.io) (Windows/Mac): iPhone no cabo, arraste o `.ipa`, entre com o
   Apple ID. Ou use o [AltStore](https://altstore.io).
4. Ative o Modo de Desenvolvedor e confie no perfil, como nos passos 2 e 5 acima.

O app pede **iOS 17.5 ou mais novo**: as cores dos temas claro e escuro usam `light-dark()` do CSS.

## Versão web (GitHub Pages)

`.github/workflows/pages.yml` publica a build do app (`apps/web/dist/`) a cada push na `main`. Antes de publicar, ele confere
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

Mais simples: baixe `tecnico-2026-debug-apk` em *Actions › Android › Artifacts*, passe o `.apk` para o celular e
abra (o Android pede para permitir instalar de fontes desconhecidas). Com o Android Studio: `npm run android`.

## App React Native (em construção)

O app de Android e iOS está passando do Capacitor para React Native com [Expo](https://expo.dev), em `apps/mobile`
(plano em fases; hoje: escolher o clube, jogar as rodadas simuladas de uma vez, e o jogo fica salvo no aparelho).
Ele usa o mesmo motor e tem um identificador próprio, então dá para instalar junto do app atual.

- **APK:** baixe `tecnico-2026-app-apk` em *Actions › App › Artifacts*. A mesma CI roda o fluxo de ponta a ponta
  (Maestro) num emulador Android.
- **No computador:** `npm run start -w @jogo/mobile` e o app Expo Go no celular, ou `npm run web -w @jogo/mobile`
  no navegador.
- **Fontes:** `apps/mobile/assets/fontes` sai de `python3 apps/mobile/scripts/fontes.py` (instâncias estáticas das
  fontes variáveis da versão web).

## Estrutura

```
packages/motor/      @jogo/motor: o motor do jogo, sem tela (partida, rodada, tabela, temporada, Copa, mercado,
                     finanças…), o jogo compactado e os testes do motor (registrado, base fictícia, temporada inteira)
packages/dados/      @jogo/dados: a base fictícia
apps/web/            @jogo/web: a interface (telas, partida ao vivo, estilos), jogos salvos, plataforma (web.js para o
                     artefato, nativo.js para o Capacitor e a versão web), e2e/ (Playwright), android/ e ios/
                     (Capacitor), scripts/ de ícones e marca do app
apps/mobile/         @jogo/mobile: o app React Native (Expo + expo-router), com a Plataforma do app, tema, fontes
                     e o fluxo Maestro em .maestro/
scripts/             conferência de nomes reais (a lista fica só como hashes)
```

Mais em [docs/ARQUITETURA.md](docs/ARQUITETURA.md) e [docs/FORMATO-SAVE.md](docs/FORMATO-SAVE.md).
