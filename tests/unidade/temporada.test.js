// Uma temporada inteira com a base fictícia: formato do campeonato, acesso e rebaixamento, Copa, médias de gols e
// salvamento (o jogo salvo e reaberto continua idêntico).
import {beforeAll, describe, expect, test} from "vitest";
import {motorNovo, passo} from "../motor.js";

let M, resumo, jogos = [], meio = null;
beforeAll(async () => {
  M = await motorNovo();
  globalThis.reiniciarSorte(2026);
  M.G = M.novoJogo(M.BASE, "TEM", false);
  const G = M.G;
  let n = 0;
  while (G.fase !== "fim" && n++ < 200) {
    passo(M, G);
    if (G.ult) for (const d of ["A", "B"]) for (const j of G.ult[d] || []) if (j.gh != null) jogos.push(j);
    if (G.rod === 19 && !meio) meio = M.compactar(G);
  }
  resumo = G.resumo;
});

describe("temporada com a base fictícia", () => {
  test("38 rodadas, todos contra todos em turno e returno", () => {
    for (const d of ["A", "B"]) {
      const t = M.classificacao(M.G, d);
      expect(t).toHaveLength(20);
      for (const x of t) expect(x.j, x.s).toBe(38);
    }
  });
  test("caem 4 da A; sobem os 2 primeiros da B e os 2 vencedores do playoff", () => {
    expect(resumo.rebaixados).toHaveLength(4);
    expect(new Set(resumo.promovidos).size).toBe(4);
    const tB = M.classificacao(M.G, "B");
    expect(resumo.promovidos.slice(0, 2)).toEqual([tB[0].s, tB[1].s]);
  });
  test("a Copa termina com campeão", () => { expect(resumo.campC).toBeTruthy(); });
  test("média de gols e vantagem do mandante dentro da calibragem (~2,4 gols, mandante vence ~48%)", () => {
    expect(jogos.length).toBeGreaterThan(300);
    const gols = jogos.reduce((a, j) => a + j.gh + j.ga, 0) / jogos.length;
    const casa = jogos.filter(j => j.gh > j.ga).length / jogos.length;
    expect(gols).toBeGreaterThan(2.0); expect(gols).toBeLessThan(3.0);
    expect(casa).toBeGreaterThan(0.36); expect(casa).toBeLessThan(0.6);
  });
  test("salvar e abrir de novo dá o mesmo jogo", () => {
    const c = M.compactar(M.G), g2 = M.descompactar(c.meta, c.jog, M.BASE);
    expect(M.compactar(g2)).toEqual(c);
    const m = M.descompactar(meio.meta, meio.jog, M.BASE);
    expect(M.compactar(m)).toEqual(meio);
  });
});
