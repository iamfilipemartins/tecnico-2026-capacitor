// Testes de ponta a ponta do app no navegador (export web do Expo, em dist-web/), numa tela de celular. O mesmo
// código das telas roda no Android e no iOS; o fluxo no emulador Android fica com o Maestro (.maestro/).
import {defineConfig, devices} from "@playwright/test";
import fs from "node:fs";

// no contêiner de desenvolvimento o Chromium já vem instalado neste caminho; fora dele, o Playwright usa o próprio
const chromium = "/opt/pw-browsers/chromium";
const launchOptions = fs.existsSync(chromium) && !process.env.CI ? {executablePath: chromium} : {};

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: {baseURL: "http://localhost:4180", trace: "off", launchOptions},
  projects: [{name: "android", use: {...devices["Pixel 7"], browserName: "chromium", launchOptions}}],
  // SEM_EXPORT=1: usa o dist-web que já existe (o CI monta antes, para conferir os nomes)
  webServer: [
    {command: `${process.env.SEM_EXPORT ? "" : "npx expo export --platform web --output-dir dist-web && "}node e2e/servir.mjs dist-web 4180`, url: "http://localhost:4180", reuseExistingServer: !process.env.CI, timeout: 300_000},
    // a build web (apps/web), para o teste de paridade (e2e/paridade.spec.js)
    {command: "npx vite build && npx vite preview --port 4173 --strictPort", cwd: "../web", url: "http://localhost:4173", reuseExistingServer: !process.env.CI, timeout: 120_000}
  ]
});
