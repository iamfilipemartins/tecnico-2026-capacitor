// O replay do gol (src/replay.ts): cada frase de "como saiu o gol" do narrador tem a sua jogada, e o roteiro de cada uma
// fecha: os tempos andam para a frente, todo mundo fica dentro do campo, a bola termina na rede e quem a frase cita está em
// cena. Com uma temporada jogada, todo gol tem roteiro, sempre o mesmo para o mesmo lance.
import {writeFileSync} from "node:fs";
import {beforeAll, describe, expect, test} from "vitest";
import {motorNovo} from "../motor.js";

let M, R, N, C, A, Ro, Q, B;
beforeAll(async () => {
  M = await motorNovo();
  R = await import("../../src/replay.ts");
  N = await import("../../src/narrador.ts");
  C = await import("../../src/comandos.ts");
  A = await import("../../src/aovivo.ts");
  Ro = await import("../../src/engine/rodada.ts");
  Q = await import("../../src/consultas.ts");
  B = await import("../../src/data/base.ts");
});
const temB = g => g.endsWith(".com") || g === "pas" || g === "driAst";
// a bola do gol, do jeito que é desenhada (DESENHO.bola de raio; menor dentro do gol): cruza a linha sem encostar nas
// traves, não passa do fundo da rede e para lá no fundo, entre as traves; e a rede estufa onde ela bate
function dentroDoGol(cena, onde) {
  const [p0, p1] = R.CAMPO.gol, {bola: rb, dentro, esc} = R.DESENHO, na = R.quadroEm(cena, cena.tGol).bola, f = cena.bola[cena.bola.length - 1];
  expect(na[0] - rb, `${onde} trave esquerda`).toBeGreaterThan(p0); expect(na[0] + rb, `${onde} trave direita`).toBeLessThan(p1);
  for (const [t, x, y] of cena.bola) if (y < 0) {
    expect(y, `${onde} bola em ${t}`).toBeGreaterThanOrEqual(-R.CAMPO.rede);
    expect(x - rb * dentro, `${onde} bola em ${t}`).toBeGreaterThan(p0); expect(x + rb * dentro, `${onde} bola em ${t}`).toBeLessThan(p1);
  }
  expect(f[2] - rb * dentro / esc, `${onde} no fundo`).toBeLessThan(-R.CAMPO.rede + 0.3);
  const es = R.estufaCena(cena);
  expect(es, onde).not.toBeNull();
  const bs = es.q.map(p => p[1]), pico = es.q[bs.indexOf(Math.max(...bs))];
  expect(es.x, onde).toBeGreaterThan(p0); expect(es.x, onde).toBeLessThan(p1);
  expect(es.q[0], onde).toEqual([0, 0]); expect(pico[0], onde).toBeGreaterThan(cena.tGol);
  for (let k = 1; k < es.q.length; k++) expect(es.q[k][0], onde).toBeGreaterThan(es.q[k - 1][0]);
}
// o que o roteiro de uma jogada precisa cumprir, espelhado ou não
function confere(cena, onde) {
  const {atores, bola, tGol, gx, dur, toques} = cena;
  expect(dur, onde).toBeGreaterThan(3000); expect(dur, onde).toBeLessThan(10800);
  expect(tGol, onde).toBeGreaterThan(0.2); expect(tGol, onde).toBeLessThan(0.82);
  expect(gx, onde).toBeGreaterThan(R.CAMPO.gol[0] + 0.3); expect(gx, onde).toBeLessThan(R.CAMPO.gol[1] - 0.3);
  for (const t of toques) { expect(t, onde).toBeGreaterThanOrEqual(0); expect(t, onde).toBeLessThanOrEqual(tGol + 1e-6); }
  expect(atores.filter(a => a.papel === "a").length, onde).toBe(1);
  expect(atores.filter(a => a.papel === "g").length, onde).toBe(1);
  expect(atores.length, onde).toBeLessThanOrEqual(11);
  expect(new Set(atores.map(a => a.k)).size, onde).toBe(atores.length);
  for (const a of atores) {
    expect(a.q[0][0], onde).toBe(0);
    for (let j = 0; j < a.q.length; j++) {
      const [t, x, y] = a.q[j];
      if (j) expect(t, `${onde} ${a.k}`).toBeGreaterThanOrEqual(a.q[j - 1][0]);
      expect(t, onde).toBeLessThanOrEqual(1);
      expect(x, `${onde} ${a.k} x`).toBeGreaterThanOrEqual(1); expect(x, `${onde} ${a.k} x`).toBeLessThanOrEqual(99);
      expect(y, `${onde} ${a.k} y`).toBeGreaterThanOrEqual(a.k === "g" ? 0.4 : 1.4); expect(y, `${onde} ${a.k} y`).toBeLessThanOrEqual(R.CAMPO.fundo);
      // ninguém corre mais do que uma pessoa: uns 9,5 m/s (o goleiro, no salto, vai mais depressa); os lugares são arredondados
      if (j) { const [t0, x0, y0] = a.q[j - 1], dt = (t - t0) * dur / 1000; expect(Math.hypot(x - x0, y - y0) * R.METRO, `${onde} ${a.k} em ${t}`).toBeLessThan((a.papel === "g" ? 19 : 9.8) * dt + 0.15); }
    }
  }
  expect(bola[0][0], onde).toBe(0);
  for (let j = 1; j < bola.length; j++) {
    const [t, x, y, h] = bola[j], [t0, x0, y0] = bola[j - 1], dt = (t - t0) * dur / 1000;
    expect(t, `${onde} bola`).toBeGreaterThanOrEqual(t0);
    expect(h, onde).toBeGreaterThanOrEqual(0); expect(h, onde).toBeLessThanOrEqual(3.2);
    expect(x, `${onde} bola x`).toBeGreaterThanOrEqual(0); expect(x, `${onde} bola x`).toBeLessThanOrEqual(100);
    expect(y, `${onde} bola y`).toBeLessThanOrEqual(R.CAMPO.fundo);
    // antes do gol a bola fica dentro do campo; e não salta de um lugar para outro
    if (t < tGol - 1e-6) expect(y, `${onde} bola em ${t}`).toBeGreaterThanOrEqual(0);
    expect(Math.hypot(x - x0, y - y0) * R.METRO, `${onde} bola em ${t}`).toBeLessThan(30.5 * dt + 0.3);
  }
  // cruza a linha entre as traves na hora do gol e termina na rede
  const q = R.quadroEm(cena, tGol).bola, f = bola[bola.length - 1];
  expect(Math.abs(q[1]), onde).toBeLessThan(0.3); expect(Math.abs(q[0] - gx), onde).toBeLessThan(0.6);
  expect(f[2], onde).toBeLessThan(0); expect(f[2], onde).toBeGreaterThan(-R.CAMPO.rede);
  dentroDoGol(cena, onde);
  // quem marca é o último do time dele a tocar na bola: está perto dela no último toque
  const ult = toques[toques.length - 1], qa = R.quadroEm(cena, ult), ia = atores.findIndex(a => a.papel === "a");
  expect(Math.hypot(qa.atores[ia][0] - qa.bola[0], qa.atores[ia][1] - qa.bola[1]), `${onde} último toque`).toBeLessThan(cena.jogada.includes("x:desvio") || cena.jogada.includes("fal:desvio") || cena.jogada.includes("fal:quica") ? 40 : 6.5);
}

describe("tabela de jogadas", () => {
  test("uma jogada para cada frase de gol, nas mesmas listas", () => {
    const lista = R.frasesComJogada();
    expect(lista.length).toBe(144);
    for (const g of Object.keys(R.JOGADAS)) { const [j, m] = g.split("."); expect(R.JOGADAS[g].length, g).toBe((m ? N.NARRA.gol[j][m] : N.NARRA.gol[j]).length); }
    for (const x of lista) expect(x.jogada, x.frase).toMatch(/^(cruz|sobra|reb|pas|solo|da|erro|pen|fal):/);
  });
  test("a jogada combina com o que a frase diz", () => {
    for (const {frase, jogada, grupo} of R.frasesComJogada()) {
      const f = frase.toLowerCase();
      if (grupo === "pen") expect(jogada, frase).toMatch(/^pen:/);
      else if (grupo === "fal") expect(jogada, frase).toMatch(/^fal:/);
      else {
        if (/cabe[cç]|testa|de cabeça|pelo alto|peixinho/.test(f) && !f.includes("ajeita de cabeça")) expect(jogada, frase).toMatch(/x:(cab|peixe)/);
        if (/escanteio/.test(f)) expect(jogada, frase).toMatch(/:esc:/);
        if (/lateral cobrado/.test(f)) expect(jogada, frase).toMatch(/:lat:/);
        if (/da direita/.test(f)) expect(jogada, frase).toContain("@D");
        if (/da esquerda|pela esquerda/.test(f)) expect(jogada, frase).toContain("@E");
        if (/\{g\} (solta|rebate|espalma)/.test(f)) expect(jogada, frase).toMatch(/^reb:/);
        if (/saída de \{g\}/.test(f)) expect(jogada, frase).toMatch(/:sai$/);
        if (/no ângulo/.test(f)) expect(jogada, frase).toMatch(/:angz?( |$)/);
        if (/dribla \{g\}|dribla o goleiro/.test(f)) expect(jogada, frase).toContain("driG");
        if (/lança|lançamento/.test(f)) expect(jogada, frase).toMatch(/pas:(lanca|lanca40|vira|divide)/);
      }
    }
  });
  test("todo roteiro fecha, vindo da esquerda ou da direita", () => {
    const todas = [];
    for (const {grupo, k, frase, jogada} of R.frasesComJogada()) for (const sd of [1, 2, 3, 4, 5, 6]) {
      const cena = R.montarCena(jogada, N.semente("teste", grupo, k, sd), temB(grupo)), onde = `${grupo}[${k}] ${jogada} (${sd})`;
      confere(cena, onde);
      // quem a frase cita está em cena; sem passe, ninguém faz o papel de quem deu o passe
      expect(cena.atores.some(a => a.papel === "b"), onde).toBe(frase.includes("{b}"));
      if (sd === 1) todas.push({grupo, k, frase, ...cena});
    }
    if (process.env.REPLAY_SAIDA) writeFileSync(process.env.REPLAY_SAIDA, JSON.stringify(todas));
  });
  test("o lado que a frase diz", () => {
    for (const sd of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const d = R.montarCena(R.JOGADAS["cab.com"][3], sd, true), e = R.montarCena(R.JOGADAS["cab.com"][5], sd, true);
      expect(d.atores.find(a => a.papel === "b").q[0][1]).toBeGreaterThan(70);
      expect(e.atores.find(a => a.papel === "b").q[0][1]).toBeLessThan(30);
    }
    const lados = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(sd => R.montarCena(R.JOGADAS["cab.com"][0], sd, true).atores.find(a => a.papel === "b").q[0][1] < 50));
    expect(lados.size).toBe(2);
  });
});

describe("a cena no desenho", () => {
  test("a câmera acompanha a jogada sem sair do desenho, e a cena do adversário é a mesma, de cabeça para baixo", () => {
    const D = R.DESENHO, prop = D.larg / D.alt;
    for (const g of Object.keys(R.JOGADAS)) R.JOGADAS[g].forEach((j, k) => { for (const inv of [false, true]) {
      const cena = R.montarCena(j, 31 * k + 5, temB(g)), V = R.cameraCena(cena, inv), [ox, oy] = R.origemCena(inv), onde = `${g} ${j} ${inv}`;
      expect(V).toHaveLength(17); expect(V[0][0]).toBe(0); expect(V[16][0]).toBe(1);
      for (const [, x, y, larg] of V) {
        expect(larg, onde).toBeGreaterThanOrEqual(60); expect(larg, onde).toBeLessThanOrEqual(D.larg);
        expect(x, onde).toBeGreaterThanOrEqual(ox); expect(x + larg, onde).toBeLessThanOrEqual(ox + D.larg + 0.02);
        expect(y, onde).toBeGreaterThanOrEqual(oy); expect(y + larg / prop, onde).toBeLessThanOrEqual(oy + D.alt + 0.02);
      }
      // na hora do gol, a bola e o gol estão na vista
      const q = V.findLast(v => v[0] <= cena.tGol), [bx, by] = R.pontoCena(inv, cena.gx, 0);
      expect(bx, onde).toBeGreaterThan(q[1]); expect(bx, onde).toBeLessThan(q[1] + q[3]);
      expect(by, onde).toBeGreaterThan(q[2] - 0.01); expect(by, onde).toBeLessThan(q[2] + q[3] / prop + 0.01);
    } });
    expect(R.pontoCena(false, 30, 10)).toEqual([30, 8.6]);
    expect(R.pontoCena(true, 30, 10)).toEqual([70, Math.round((R.CAMPO.fundo - 10) * D.esc * 100) / 100]);
    expect(R.origemCena(false)).toEqual([-3, -6.2]); expect(R.origemCena(true)).toEqual([-3, -1.9]);
  });
  test("a bola: seis gomos (o do meio e cinco na borda, que o círculo corta), cinco costuras e cinco beiras", () => {
    const {gomos, costuras, beiras} = R.BOLA, rb = R.DESENHO.bola;
    const pontos = d => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [+m[1], +m[2]]), dist = ([x, y]) => Math.hypot(x, y);
    expect(gomos.match(/M/g)).toHaveLength(6); expect(gomos.match(/Z/g)).toHaveLength(6);
    expect(costuras.match(/M/g)).toHaveLength(5); expect(beiras.match(/M/g)).toHaveLength(5);
    expect(pontos(gomos)).toHaveLength(30); expect(pontos(costuras)).toHaveLength(10); expect(pontos(beiras)).toHaveLength(10);
    // o pentágono do meio cabe na bola; cada gomo da borda aparece em parte (o centro dele fica perto da borda); as costuras
    // ficam dentro da bola e as beiras chegam até a borda dela
    for (const p of pontos(gomos).slice(0, 5)) expect(dist(p)).toBeLessThan(rb / 2);
    for (let k = 1; k < 6; k++) { const g = pontos(gomos).slice(5 * k, 5 * k + 5), c = g.reduce((s, p) => [s[0] + p[0] / 5, s[1] + p[1] / 5], [0, 0]); expect(Math.abs(dist(c) - rb)).toBeLessThan(0.15); expect(Math.min(...g.map(dist))).toBeLessThan(rb); }
    for (const p of pontos(costuras)) expect(dist(p)).toBeLessThan(rb);
    for (const p of pontos(beiras)) expect(dist(p)).toBeLessThan(rb + 0.05);
  });
});

describe("as camisas da cena", () => {
  test("em qualquer jogo entre dois clubes, os dois times e o goleiro não se confundem", () => {
    const CL = B.CLUBES, ss = Object.keys(CL);
    expect(ss.length).toBeGreaterThan(30);
    for (const h of ss) for (const a of ss) if (h !== a) for (const l of ["h", "a"]) {
      const c = R.coresDaCena({h, a}, l), onde = `${h}x${a} ${l}`;
      // o mandante joga com a sua camisa; o visitante, com a dele se as duas não se confundem
      const dh = l === "h" ? "at" : "def", da = l === "h" ? "def" : "at";
      expect(c[dh], onde).toEqual([CL[h].c1, CL[h].c2]); expect(c.um[dh], onde).toBe(h);
      expect(c.um[da], onde).toBe(c[da][0] === CL[a].c1 ? a : null);
      if (Q.distCor(CL[h].c1, CL[a].c1) > 45) expect(c.um[da], onde).toBe(a);
      expect(Q.distCor(c.at[0], c.def[0]), onde).toBeGreaterThan(38);
      for (const k of [c.at[0], c.def[0]]) expect(Q.distCor(c.gol, k), onde).toBeGreaterThan(38);
      expect(Q.distCor(c.gol, "#2f7a3d"), onde).toBeGreaterThan(28);  // nem com o gramado
    }
  });
});

describe("os gols de uma temporada", () => {
  test("todo gol tem roteiro, com quem marcou, quem deu o passe e o goleiro; o mesmo lance, a mesma cena", () => {
    globalThis.reiniciarSorte(7);
    const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G;
    let gols = 0, comB = 0; const jogadas = new Set(), curvas = [0, 0];
    for (let rod = 0, n = 0; rod < 6 && n < 60; n++) {
      if (C.proximoPasso(G) !== "jogo") continue;
      rod++;
      const vv = A.novoAoVivo(); A.iniciarAoVivo(vv);
      const partidas = () => [...G.partida.A, ...G.partida.B];
      Ro.rodarAte(G, 90, true);
      for (const P of partidas()) P.ev.forEach((e, i) => {
        const rot = R.roteiroGol(G, P, i);
        if (e[1] !== "gol") { expect(rot).toBeNull(); return; }
        gols++; jogadas.add(rot.jogada);
        const cg = N.comoDoGol(G, P, i), onde = `${P.h}x${P.a} ${e[0]}' ${rot.jogada}`;
        expect(rot.jogada, onde).toBe(R.JOGADAS[cg.grupo][cg.k]);
        confere(rot, onde);
        expect(rot.l).toBe(e[3]); expect(rot.i).toBe(i);
        const de = p => rot.atores.find(a => a.papel === p);
        expect(de("a").id, onde).toBe(e[2]);
        if (e[4] != null) { comB++; expect(de("b").id, onde).toBe(e[4]); } else expect(de("b"), onde).toBeUndefined();
        expect(de("g").id, onde).toBe(cg.gid);
        // cada um aparece uma vez, do lado certo, e estava em campo
        const ids = rot.atores.map(a => a.id).filter(x => x != null);
        expect(new Set(ids).size, onde).toBe(ids.length);
        const o = e[3] === "h" ? "a" : "h", at = R.emCampoNoLance(P, e[3], i), df = R.emCampoNoLance(P, o, i);
        for (const a of rot.atores) if (a.id != null) expect((a.papel === "d" || a.papel === "g" ? df : at).includes(a.id), `${onde} ${a.k}`).toBe(true);
        expect(JSON.stringify(R.roteiroGol(G, P, i)), onde).toBe(JSON.stringify(rot));
        // a curva fecha para o lado do pé de quem bate: o direito, para a esquerda dele
        for (const [p, q] of rot.arcos) { const [t, x, y] = rot.bola[p], z = rot.bola[q], m = rot.bola[(p + q) >> 1], dx = z[1] - x, dy = z[2] - y, n = Math.hypot(dx, dy) || 1, abre = ((m[1] - x) * dy - (m[2] - y) * dx) / n; if (Math.abs(abre) < 0.3) continue;
          const quem = rot.atores.filter(a => a.papel !== "g" && a.id != null).map(a => { const [px, py] = R.lugarEm(a.q, t); return {id: a.id, d: Math.hypot(px - x, py - y)}; }).sort((a, b) => a.d - b.d)[0]; if (quem?.d < 5) { curvas[R.peBom(quem.id)]++; expect(abre < 0, `${onde}: o pé de ${quem.id}`).toBe(R.peBom(quem.id) === 1); } }
        // as camisas não se confundem
        expect(rot.cores).toEqual(R.coresDaCena(P, e[3]));
      });
      A.apitoFinal(G, vv);
    }
    expect(gols).toBeGreaterThan(80); expect(comB).toBeGreaterThan(30); expect(jogadas.size).toBeGreaterThan(30); expect(Math.min(...curvas), "canhotos e destros").toBeGreaterThan(3);
  });
});
