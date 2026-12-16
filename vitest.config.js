import {defineConfig} from "vitest/config";
import path from "node:path";

const r = p => path.resolve(import.meta.dirname, p);
// Testes do motor com a base fictícia (a que vai no app), com números aleatórios e relógio fixos (tests/sorte.js).
export default defineConfig({
  resolve: {alias: {"@dados": r("src/data/ficticio.js"), "@plataforma": r("src/platform/web.js")}},
  test: {
    setupFiles: [r("tests/sorte.js")],
    testTimeout: 300000,
    include: ["tests/unidade/**/*.test.js"]
  }
});
