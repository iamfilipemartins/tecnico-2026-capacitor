// A partida ao vivo do motor (src/aovivo.ts) é igual à da interface web antiga nos casos raros, forçados com as constantes
// do motor: muitas lesões e expulsões (goleiro expulso, lesão sem troca, improviso no gol) e jogos quase sem gols (disputas
// de pênaltis ao vivo na Copa). O técnico automático e a comparação estão em tests/aovivo-tecnico.js.
import {afterAll, beforeAll, describe, expect, test} from "vitest";
import {comparar, preparar, restaurar, temporada} from "../aovivo-tecnico.js";

beforeAll(preparar);
afterAll(restaurar);

describe("partida ao vivo igual à da interface web antiga: casos raros", () => {
  const vistos = {};
  const junta = c => { for (const [k, v] of Object.entries(c)) vistos[k] = (vistos[k] || 0) + v; };
  test("muitas lesões e expulsões", () => {
    const r = temporada({semente: 304, clube: "TRO", mais: {lesao: 5, vermelho: 12, segundo: 3}}); comparar(r); junta(r.antigo.cont);
  });
  test("quase sem gols: disputas de pênaltis ao vivo na Copa", () => {
    // a disputa vai até o apito (a que é pulada no meio está em aovivo-equivalencia.test.js)
    const r = temporada({semente: 406, clube: "AUR", mais: {golJogo: 0.03}, pularCopa: false}); comparar(r); junta(r.antigo.cont);
  });
  test("as situações raras apareceram", () => {
    for (const k of ["lesão", "painel semTroca", "painel goleiro", "painel improvisar", "sem goleiro", "disputa", "apito depois da disputa", "pausa disputa", "pênaltis"])
      expect(vistos[k] ?? 0, k).toBeGreaterThan(0);
  });
});
