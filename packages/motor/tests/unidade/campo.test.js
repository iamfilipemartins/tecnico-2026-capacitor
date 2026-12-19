// O campinho ao vivo (src/campo.ts): minuto a minuto, todo mundo dentro do campo, quem está em campo é quem o motor diz (sem
// os expulsos e os lesionados), a bola está com quem tem a posse e troca de pé uma vez por jogada (LANCE minutos), e o
// mesmo minuto dá sempre o mesmo quadro.
import {beforeAll, expect, test} from "vitest";
import {motorNovo} from "../motor.js";

let M, C, A, Ro, F;
beforeAll(async () => {
  M = await motorNovo();
  C = await import("../../src/comandos.ts");
  A = await import("../../src/aovivo.ts");
  Ro = await import("../../src/engine/rodada.ts");
  F = await import("../../src/campo.ts");
});

test("o campinho de cada minuto de algumas rodadas", () => {
  globalThis.reiniciarSorte(11);
  const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G;
  let mesmo = 0, quadros = 0, ataques = 0, marcas = 0, comGol = 0; const posse = {h: 0, a: 0};
  for (let rod = 0, n = 0; rod < 3 && n < 40; n++) {
    if (C.proximoPasso(G) !== "jogo") continue;
    rod++;
    const vv = A.novoAoVivo(); A.iniciarAoVivo(vv);
    const P = G.partida.A.find(p => p.h === G.t || p.a === G.t) || G.partida.A[0];
    let ant = null;
    for (let m = 1; m <= 90; m++) {
      Ro.rodarAte(G, m, false);
      const q = F.quadroDoCampo(G, P, m), onde = `${P.h}x${P.a} ${m}'`;
      quadros++; posse[q.posse]++; if (q.ataque) ataques++;
      for (const l of ["h", "a"]) {
        const ids = q.jog.filter(j => j.l === l && j.marca !== "vm").map(j => j.id).sort();
        expect(ids, `${onde} ${l}`).toEqual([...P.L[l].on].sort());
      }
      expect(new Set(q.jog.map(j => j.id)).size, onde).toBe(q.jog.length);
      for (const j of q.jog) {
        expect(j.x, onde).toBeGreaterThanOrEqual(0); expect(j.x, onde).toBeLessThanOrEqual(F.CAMPINHO.larg);
        expect(j.y, onde).toBeGreaterThanOrEqual(0); expect(j.y, onde).toBeLessThanOrEqual(F.CAMPINHO.alt);
        if (j.marca) marcas++;
      }
      // a bola com alguém do time que tem a posse, perto dele
      const d = q.jog.find(j => j.id === q.bola.dono);
      expect(d, onde).toBeTruthy(); expect(d.l, onde).toBe(q.posse);
      expect(Math.hypot(d.x - q.bola.x, d.y - q.bola.y), onde).toBeLessThan(4);
      // num minuto de gol, a bola é de quem marcou, perto do gol do adversário
      const gol = P.ev.filter(e => e[0] === m && e[1] === "gol").pop();
      if (gol) { comGol++; expect(q.bola.dono, onde).toBe(gol[2]); expect(gol[3] === "h" ? q.bola.x > 70 : q.bola.x < 30, onde).toBe(true); }
      expect(JSON.stringify(F.quadroDoCampo(G, P, m)), onde).toBe(JSON.stringify(q));
      // a jogada dura LANCE minutos: na mesma jogada, a bola segue com o mesmo jogador
      if (ant && ant.lance === q.lance) { mesmo++; expect(q.bola.dono, onde).toBe(ant.bola.dono); expect(q.posse, onde).toBe(ant.posse); }
      ant = q;
    }
    Ro.rodarAte(G, 90, false);
    A.apitoFinal(G, vv);
  }
  expect(quadros).toBe(270);
  expect(posse.h).toBeGreaterThan(40); expect(posse.a).toBeGreaterThan(40);
  expect(ataques).toBeGreaterThan(20); expect(marcas).toBeGreaterThan(0);
  void comGol;
  expect(mesmo).toBeGreaterThan(100);
});
