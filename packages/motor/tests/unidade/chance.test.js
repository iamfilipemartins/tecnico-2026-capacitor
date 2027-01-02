// As cenas das grandes chances perdidas e dos pênaltis perdidos no jogo (src/replay.ts: montarChance, roteiroChance,
// roteiroPenaltiPerdido): cada frase de chance do narrador tem a sua jogada, o roteiro fecha (tempos, campo, velocidades),
// e a bola termina como o lance diz: no goleiro, na trave, fora ou no pé do zagueiro em cima da linha. Numa temporada,
// toda chance do jogo tem cena, sempre a mesma para o mesmo lance.
import {beforeAll, describe, expect, test} from "vitest";
import {motorNovo} from "../motor.js";

let M, R, N, C, A, Ro;
beforeAll(async () => {
  M = await motorNovo();
  R = await import("../../src/replay.ts");
  N = await import("../../src/narrador.ts");
  C = await import("../../src/comandos.ts");
  A = await import("../../src/aovivo.ts");
  Ro = await import("../../src/engine/rodada.ts");
});

// o que toda cena de lance perdido cumpre
function confere(cena, onde) {
  const {atores, bola, tGol, dur, toques} = cena, [p0, p1] = R.CAMPO.gol;
  expect(dur, onde).toBeGreaterThan(2400); expect(dur, onde).toBeLessThan(9000);
  expect(tGol, onde).toBeGreaterThan(0.2); expect(tGol, onde).toBeLessThan(0.86);
  for (const t of toques) { expect(t, onde).toBeGreaterThanOrEqual(0); expect(t, onde).toBeLessThanOrEqual(tGol + 1e-6); }
  expect(atores.filter(a => a.papel === "a").length, onde).toBe(1);
  expect(atores.filter(a => a.papel === "g").length, onde).toBe(1);
  expect(atores.length, onde).toBeLessThanOrEqual(12);
  expect(new Set(atores.map(a => a.k)).size, onde).toBe(atores.length);
  for (const a of atores) for (let j = 0; j < a.q.length; j++) {
    const [t, x, y] = a.q[j];
    if (j) expect(t, `${onde} ${a.k}`).toBeGreaterThanOrEqual(a.q[j - 1][0]);
    expect(t, onde).toBeLessThanOrEqual(1);
    expect(x, `${onde} ${a.k} x`).toBeGreaterThanOrEqual(1); expect(x, `${onde} ${a.k} x`).toBeLessThanOrEqual(99);
    expect(y, `${onde} ${a.k} y`).toBeGreaterThanOrEqual(a.k === "g" ? 0.4 : 1.4); expect(y, `${onde} ${a.k} y`).toBeLessThanOrEqual(R.CAMPO.fundo);
    if (j) { const [t0, x0, y0] = a.q[j - 1], dt = (t - t0) * dur / 1000; expect(Math.hypot(x - x0, y - y0) * R.METRO, `${onde} ${a.k} em ${t}`).toBeLessThan((a.papel === "g" ? 19 : 9.8) * dt + 0.15); }
  }
  expect(bola[0][0], onde).toBe(0);
  for (let j = 1; j < bola.length; j++) {
    const [t, x, y, h] = bola[j], [t0, x0, y0] = bola[j - 1], dt = (t - t0) * dur / 1000;
    expect(t, `${onde} bola`).toBeGreaterThanOrEqual(t0);
    expect(h, onde).toBeGreaterThanOrEqual(0); expect(h, onde).toBeLessThanOrEqual(3.2);
    expect(x, `${onde} bola x`).toBeGreaterThanOrEqual(0); expect(x, `${onde} bola x`).toBeLessThanOrEqual(100);
    if (t < tGol - 1e-6) expect(y, `${onde} bola em ${t}`).toBeGreaterThanOrEqual(0);
    expect(Math.hypot(x - x0, y - y0) * R.METRO, `${onde} bola em ${t}`).toBeLessThan(30.5 * dt + 0.3);
  }
  // como termina: em nenhum caso a bola entra
  const q = R.quadroEm(cena, cena.tGol), [bx, by, bh] = q.bola, f = bola[bola.length - 1];
  const entrou = (x, y, h) => y < 0 && x > p0 && x < p1 && h < 1;
  expect(bola.some(([, x, y, h]) => entrou(x, y, h)), `${onde} entrou`).toBe(false);
  expect(R.estufaCena(cena), `${onde} rede`).toBeNull();
  if (cena.fim === "def") {  // a bola para no goleiro e volta para o campo
    const g = q.atores[atores.findIndex(a => a.papel === "g")];
    expect(Math.hypot(g[0] - bx, g[1] - by), onde).toBeLessThan(3); expect(by, onde).toBeGreaterThan(0.5);
    // na cobertura ele pega a bola no alto e fica com ela, como diz a frase ("recua e segura firme"); nas outras, ela volta para o campo
    expect(!!cena.segura, onde).toBe(cena.jogada.includes("x:cob"));
    if (cena.segura) { const [gx, gy] = R.quadroEm(cena, 1).atores[atores.findIndex(a => a.papel === "g")]; expect(bh * R.ALTURA * R.METRO, onde).toBeGreaterThan(1.5); expect(Math.hypot(gx - f[1], gy - f[2]), onde).toBeLessThan(1); } else expect(f[2], onde).toBeGreaterThan(4);
  } else if (cena.fim === "trave") {  // na trave ou no travessão, e volta
    expect(Math.min(Math.abs(bx - p0), Math.abs(bx - p1)) < 0.3 || (cena.alto && bh > 0.9), onde).toBe(true); expect(f[2], onde).toBeGreaterThan(5);
  } else if (cena.fim === "fora") {  // ao lado do gol ou por cima dele
    expect(Math.abs(by), onde).toBeLessThan(0.3); expect(bx < p0 - 1 || bx > p1 + 1 || bh > 1.04, onde).toBe(true); expect(f[2], onde).toBeLessThan(0);
  } else {  // em cima da linha: um defensor está na bola, que ainda não entrou
    expect(cena.fim, onde).toBe("linha");
    expect(by, onde).toBeGreaterThan(0.4); expect(by, onde).toBeLessThan(2); expect(bx, onde).toBeGreaterThan(p0); expect(bx, onde).toBeLessThan(p1);
    const perto = atores.filter(a => a.papel === "d").map(a => q.atores[atores.indexOf(a)]).some(([x, y]) => Math.hypot(x - bx, y - by) < 3);
    expect(perto, onde).toBe(true); expect(f[2], onde).toBeGreaterThan(6);
  }
}

describe("tabela das chances", () => {
  test("uma jogada para cada frase de chance, combinando com ela", () => {
    for (const [tipo, L] of Object.entries(N.NARRA.chance)) for (const lista of ["txt", "zag", "vivo"]) {
      const frases = L[lista], jogadas = R.JOGADAS_CHANCE[tipo][lista];
      expect(jogadas.length, `${tipo}.${lista}`).toBe(frases.length);
      frases.forEach((frase, k) => {
        const j = jogadas[k], f = frase.toLowerCase();
        expect(j, frase).toMatch(/ x:/);
        if (/cabece|de cabeça|testa|pelo alto/.test(f)) expect(j, frase).toMatch(/x:cab/);
        if (/^escanteio|(no|do) escanteio|bola parada/.test(f)) expect(j, frase).toMatch(/:(esc|fal):/);
        if (/falta/.test(f)) expect(j, frase).toMatch(/:fal:/);
        if (/travessão|por cima|isola/.test(f)) expect(j, frase).toMatch(/:alto/);
        if (/cara a cara|na cara do gol/.test(f)) expect(j, frase).toMatch(/costas av/);
      });
    }
  });
  test("todo roteiro fecha e termina como deve, vindo da esquerda ou da direita", () => {
    const lados = {e: 0, d: 0};
    for (const [tipo, L] of Object.entries(R.JOGADAS_CHANCE)) for (const lista of ["txt", "zag", "vivo"]) L[lista].forEach((jogada, k) => {
      for (let sd = 1; sd <= 12; sd++) {
        const cena = R.montarChance(jogada, tipo, N.semente("chance", tipo, lista, k, sd));
        expect(cena.fim).toBe(tipo);
        confere(cena, `${tipo}.${lista}[${k}] ${jogada} (${sd})`);
        lados[cena.atores.find(a => a.papel === "a").q[0][1] < 50 ? "e" : "d"]++;
      }
    });
    expect(lados.e).toBeGreaterThan(100); expect(lados.d).toBeGreaterThan(100);
  });
});

describe("as chances de uma temporada", () => {
  test("toda chance e todo pênalti perdido têm cena, com quem finalizou, o goleiro e quem estava em campo", () => {
    globalThis.reiniciarSorte(5);
    const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G;
    let chances = 0, pps = 0; const tipos = new Set();
    for (let rod = 0, n = 0; rod < 6 && n < 60; n++) {
      if (C.proximoPasso(G) !== "jogo") continue;
      rod++;
      const vv = A.novoAoVivo(); A.iniciarAoVivo(vv);
      Ro.rodarAte(G, 90, true);
      for (const P of [...G.partida.A, ...G.partida.B]) {
        (P.ch || []).forEach((x, j) => {
          const rot = R.roteiroChance(G, P, j), onde = `${P.h}x${P.a} ${x[0]}' ${x[2]} ${rot?.jogada}`;
          expect(rot, onde).toBeTruthy(); chances++; tipos.add(x[2]);
          expect(rot.fim, onde).toBe(x[2]); expect(rot.ch, onde).toBe(j); expect(rot.i).toBe(-1); expect(rot.l).toBe(x[1]);
          const como = N.comoDaChance(G, P, x); expect(rot.jogada, onde).toBe(R.JOGADAS_CHANCE[x[2]][como.lista][como.k]);
          confere(rot, onde);
          const de = p => rot.atores.find(a => a.papel === p);
          expect(de("a").id, onde).toBe(x[3]); expect(de("g").id, onde).toBe(x[4]);
          const o = x[1] === "h" ? "a" : "h", at = R.emCampoNoLance(P, x[1], x[5] - 1), df = R.emCampoNoLance(P, o, x[5] - 1);
          for (const a of rot.atores) if (a.id != null && a.papel !== "g") expect((a.papel === "d" ? df : at).includes(a.id), `${onde} ${a.k}`).toBe(true);
          const ids = rot.atores.map(a => a.id).filter(v => v != null); expect(new Set(ids).size, onde).toBe(ids.length);
          expect(JSON.stringify(R.roteiroChance(G, P, j)), onde).toBe(JSON.stringify(rot));
          expect(rot.cores).toEqual(R.coresDaCena(P, x[1]));
        });
        P.ev.forEach((e, i) => {
          const rot = R.roteiroPenaltiPerdido(G, P, i);
          if (e[1] !== "pp") { expect(rot).toBeNull(); return; }
          pps++; const onde = `${P.h}x${P.a} ${e[0]}' pp ${e[5]} ${rot.jogada}`;
          expect(rot.fim, onde).toBe(e[5]); expect(rot.i).toBe(i);
          confere(rot, onde);
          expect(rot.atores.find(a => a.papel === "a").id, onde).toBe(e[2]);
          expect(JSON.stringify(R.roteiroPenaltiPerdido(G, P, i)), onde).toBe(JSON.stringify(rot));
        });
      }
      A.apitoFinal(G, vv);
    }
    expect(chances).toBeGreaterThan(100); expect(tipos.size).toBe(4); expect(pps).toBeGreaterThan(0);
  });
});
