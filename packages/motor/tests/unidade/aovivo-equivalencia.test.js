// A partida ao vivo do motor (src/aovivo.ts) é igual à da interface web antiga: temporadas normais, com um time da Série A
// e um da Série B (o técnico automático e a comparação estão em tests/aovivo-tecnico.js).
import {afterAll, beforeAll, describe, expect, test} from "vitest";
import {CLUBES, comparar, preparar, restaurar, temporada} from "../aovivo-tecnico.js";

beforeAll(preparar);
afterAll(restaurar);

describe("partida ao vivo igual à da interface web antiga", () => {
  const vistos = {};
  const junta = c => { for (const [k, v] of Object.entries(c)) vistos[k] = (vistos[k] || 0) + v; };
  test("time da Série A, temporada inteira", () => {
    const r = temporada({semente: 101, clube: "TEM"}); comparar(r); junta(r.antigo.cont);
  });
  test("time da Série B, temporada inteira", () => {
    const r = temporada({semente: 202, clube: Object.values(CLUBES).find(c => c.d === "B").s}); comparar(r); junta(r.antigo.cont);
  });
  test("as situações do jogo ao vivo apareceram", () => {
    for (const k of ["jogo liga", "jogo copa", "assiste à Copa", "jogo copa assistindo", "jogo playoff assistindo", "pular assistindo copa", "pular assistindo playoff",
      "lesão", "painel trocar", "painel acabou", "painel semTroca", "troca", "intervalo", "gol aos 45", "pular", "estratégia", "velocidade", "voltar", "narração", "pular disputa"]) expect(vistos[k] ?? 0, k).toBeGreaterThan(0);
  });
});
