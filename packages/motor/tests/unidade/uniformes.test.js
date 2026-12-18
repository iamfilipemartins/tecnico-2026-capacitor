// As camisas da partida (src/uniformes.ts): o visitante troca para a camisa 2 só quando o corpo das duas camisas 1 se
// confunde, a camisa 2 se distingue da camisa da casa, e o replay do gol usa a mesma escolha que a tela.
import {beforeAll, expect, test} from "vitest";
import {motorNovo} from "../motor.js";

let U, R, B;
beforeAll(async () => {
  await motorNovo();
  U = await import("../../src/uniformes.ts");
  R = await import("../../src/replay.ts");
  B = await import("../../src/data/base.ts");
});

test("troca só quando as camisas se confundem, e a camisa 2 se distingue", () => {
  const S = Object.keys(B.CLUBES);
  let trocas = 0, mantem = 0;
  for (const h of S) for (const a of S) {
    if (h === a) continue;
    const u = U.uniformesDoJogo(h, a), perto = U.distCor(U.coresCorpo(h)[0][0], U.coresCorpo(a)[0][0]) < U.LIM_COR;
    expect(u.h.um).toBe(true);
    if (perto) expect(u.a.um, `${h} × ${a}`).toBe(false);
    if (u.a.um) { mantem++; continue; }
    trocas++;
    // a camisa 2 fica longe da cor principal da casa
    expect(U.distCor(u.a.corpo, U.coresCorpo(h)[0][0]), `${h} × ${a}`).toBeGreaterThanOrEqual(U.LIM_COR);
    // o replay desenha as mesmas camisas
    const cg = R.coresDaCena({h, a}, "a"), cd = R.coresDaCena({h, a}, "h");
    expect(cg.at).toEqual([u.a.corpo, u.a.mangas]); expect(cg.um.at).toBe(null);
    expect(cd.def).toEqual([u.a.corpo, u.a.mangas]); expect(cd.um).toEqual({at: h, def: null});
  }
  expect(trocas).toBeGreaterThan(0); expect(mantem).toBeGreaterThan(trocas);
  // sempre a mesma escolha para o mesmo jogo
  expect(U.uniformesDoJogo(S[0], S[1])).toBe(U.uniformesDoJogo(S[0], S[1]));
});
