// Testes de ponta a ponta na build do app (dist/), numa tela de celular.
import {defineConfig, devices} from "@playwright/test";
import fs from "node:fs";

// no contêiner de desenvolvimento o Chromium já vem instalado neste caminho; fora dele, o Playwright usa o próprio
const chromium = "/opt/pw-browsers/chromium";
const launchOptions = fs.existsSync(chromium) && !process.env.CI ? {executablePath: chromium} : {};

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  // E2E_URL: roda os mesmos testes em outra build já servida (por exemplo, a do artefato em dist-artefato/)
  use: {baseURL: process.env.E2E_URL || "http://localhost:4173", trace: "off", launchOptions},
  projects: [{name: "iphone", use: {...devices["iPhone 13"], browserName: "chromium", launchOptions}}],
  webServer: process.env.E2E_URL ? undefined : {command: "npx vite build && npx vite preview --port 4173 --strictPort", url: "http://localhost:4173", reuseExistingServer: !process.env.CI, timeout: 120_000},
});
