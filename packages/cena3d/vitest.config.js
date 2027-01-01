import {defineConfig} from "vitest/config";
import path from "node:path";

// Testes da cena em 3D, sem desenhar nada (o three monta a cena sem WebGL), com a base fictícia
export default defineConfig({
  resolve: {alias: {"@dados": path.resolve(import.meta.dirname, "../dados/src/ficticio.ts")}},
  test: {include: ["tests/**/*.test.js"], testTimeout: 60000, hookTimeout: 60000}
});
