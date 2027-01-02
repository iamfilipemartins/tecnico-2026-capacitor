// O campinho ao vivo (src/campo.ts): minuto a minuto, todo mundo dentro do campo, quem está em campo é quem o motor diz (sem
// os expulsos e os lesionados), a bola está com quem tem a posse e troca de pé uma vez por jogada (LANCE minutos), e o
// mesmo minuto dá sempre o mesmo quadro. No começo de cada tempo e depois de um gol, a saída de bola no meio do campo. Os
// atacantes: o centroavante sozinho no meio, a dupla perto do meio e, com 3, os pontas abertos. A defesa e o meio: sem a
// bola, mais fechados e do lado da bola; na linha de 4 da defesa, os laterais abertos e os zagueiros por dentro.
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

const outro = l => l === "h" ? "a" : "h";
// a saída de bola do time l: cada time no seu lado, a bola na marca do meio com alguém do time da saída e o outro time fora
// do círculo central
function confereSaida(F, P, q, m, l, onde) {
  expect(q.lance, onde).toBe(`s${m}`); expect(q.posse, onde).toBe(l); expect(q.ataque, onde).toBe(false);
  expect([q.bola.x, q.bola.y], onde).toEqual([50, 32]);
  expect(P.L[l].on, onde).toContain(q.bola.dono);
  for (const j of q.jog.filter(j => j.marca !== "vm")) {
    expect(j.l === "h" ? j.x <= 50 : j.x >= 50, `${onde} ${j.id}`).toBe(true);
    if (j.l !== l) expect(Math.hypot(j.x - 50, j.y - 32), `${onde} ${j.id}`).toBeGreaterThanOrEqual(F.CAMPINHO.raio);
  }
}

test("o campinho de cada minuto de algumas rodadas", () => {
  globalThis.reiniciarSorte(11);
  const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G;
  let mesmo = 0, quadros = 0, ataques = 0, marcas = 0, comGol = 0, saidas = 0, depois = 0; const posse = {h: 0, a: 0}, linhaAtaque = {1: 0, 2: 0, 3: 0, abertos: 0};
  // a linha de ataque: o centroavante sozinho fica no meio (a não ser com a bola, num ataque); a dupla, perto do meio; com 3
  // ou mais, os pontas abertos
  const confereAtaque = (q, onde) => {
    for (const l of ["h", "a"]) {
      const at = q.jog.filter(j => j.l === l && j.s === "A" && j.marca !== "vm"), n = Math.min(3, at.length);
      if (!n) continue;
      linhaAtaque[n]++;
      for (const j of at) {
        const dy = Math.abs(j.y - 32), comBola = q.ataque && q.bola.dono === j.id;
        if (n === 1 && !comBola) expect(dy, `${onde} ${l} centroavante`).toBeLessThanOrEqual(1.5);
        if (n === 2) expect(dy, `${onde} ${l} dupla`).toBeLessThanOrEqual(12);
      }
      if (n === 3 && at.some(j => Math.abs(j.y - 32) > 20)) linhaAtaque.abertos++;
    }
  };
  // a defesa e o meio: sem a bola, mais fechados e deslizando para o lado da bola; a linha de 4 da defesa com os laterais
  // abertos e os zagueiros por dentro (fora da saída de bola, sem quem está com a bola num ataque)
  const largura = {posse: [], sem: []}, desliza = {mesmo: 0, total: 0}; let linha4 = 0;
  const confereLinhas = (q, onde) => {
    if (q.lance[0] === "s") return;
    for (const l of ["h", "a"]) {
      const dm = q.jog.filter(j => j.l === l && (j.s === "D" || j.s === "M") && j.marca !== "vm" && j.id !== q.bola.dono), ys = dm.map(j => j.y);
      largura[l === q.posse ? "posse" : "sem"].push(Math.max(...ys) - Math.min(...ys));
      if (l !== q.posse && Math.abs(q.bola.y - 32) > 8) { desliza.total++; if (Math.sign(ys.reduce((t, y) => t + y, 0) / ys.length - 32) === Math.sign(q.bola.y - 32)) desliza.mesmo++; }
      const def = q.jog.filter(j => j.l === l && j.s === "D" && j.marca !== "vm");
      if (def.length !== 4 || (q.ataque && def.some(j => j.id === q.bola.dono))) continue;
      linha4++;
      const pelaLargura = def.map(j => j.y).sort((a, b) => a - b), meio = pelaLargura.reduce((t, y) => t + y, 0) / 4;
      for (const k of [1, 2]) expect(Math.abs(pelaLargura[k] - meio), `${onde} ${l} zagueiro`).toBeLessThanOrEqual(12);
      for (const k of [0, 3]) expect(Math.abs(pelaLargura[k] - meio), `${onde} ${l} lateral`).toBeGreaterThanOrEqual(13);
    }
  };
  for (let rod = 0, n = 0; rod < 3 && n < 40; n++) {
    if (C.proximoPasso(G) !== "jogo") continue;
    rod++;
    const vv = A.novoAoVivo(); A.iniciarAoVivo(vv);
    const P = G.partida.A.find(p => p.h === G.t || p.a === G.t) || G.partida.A[0];
    // antes do apito inicial, a saída do time sorteado; no intervalo, a do outro, para o 2º tempo
    const s0 = F.saidaDeBola(P, 0), q0 = F.quadroDoCampo(G, P, 0);
    expect(["h", "a"], "saída").toContain(s0);
    confereSaida(F, P, q0, 0, s0, `${P.h}x${P.a} 0'`); saidas++; confereAtaque(q0, `${P.h}x${P.a} 0'`);
    expect(F.saidaDeBola(P, 45)).toBe(outro(s0));
    let ant = q0;
    for (let m = 1; m <= 90; m++) {
      Ro.rodarAte(G, m, false);
      const q = F.quadroDoCampo(G, P, m), onde = `${P.h}x${P.a} ${m}'`;
      expect(!!q.virado, onde).toBe(m >= 45);
      quadros++; posse[q.posse]++; if (q.ataque) ataques++; confereAtaque(q, onde); confereLinhas(q, onde);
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
      // no intervalo, a saída do 2º tempo; num minuto de gol, a saída de quem sofreu o gol; nos outros, nenhuma
      const gol = P.ev.filter(e => e[0] === m && e[1] === "gol").pop(), s = F.saidaDeBola(P, m);
      if (m === 45) { expect(s, onde).toBe(outro(s0)); confereSaida(F, P, q, m, s, onde); saidas++; }
      else if (gol) { comGol++; expect(s, onde).toBe(outro(gol[3])); confereSaida(F, P, q, m, s, onde); saidas++; }
      else expect(s, onde).toBe(null);
      // nos dois minutos depois de uma saída (sem gol nem chance), a bola é de quem deu a saída, na mesma jogada
      const k = [m - 1, m - 2].find(k => k >= 0 && F.saidaDeBola(P, k));
      if (!s && k != null && !(P.ch || []).some(c => c[0] === m)) { depois++; expect(q.posse, onde).toBe(F.saidaDeBola(P, k)); expect(q.lance, onde).toBe(`p${k + 1}`); }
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
  expect(saidas).toBe(6 + comGol); expect(depois).toBeGreaterThan(8);
  const media = xs => xs.reduce((t, x) => t + x, 0) / xs.length;
  expect(media(largura.sem)).toBeLessThan(media(largura.posse) * 0.9);
  expect(desliza.mesmo / desliza.total).toBeGreaterThan(0.85); expect(linha4).toBeGreaterThan(200);
  expect(linhaAtaque[1]).toBeGreaterThan(0); expect(linhaAtaque[2]).toBeGreaterThan(50); expect(linhaAtaque.abertos).toBe(linhaAtaque[3]);
  expect(mesmo).toBeGreaterThan(100);
});

test("os quadros que vão para o campinho em 3D: corte na saída de bola e na volta de um replay; o resto, correndo", () => {
  globalThis.reiniciarSorte(5);
  const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G; C.proximoPasso(G); const vv = A.novoAoVivo(); A.iniciarAoVivo(vv);
  const P = Ro.minhaPartida(G); let t = 0, era = null, saidas = 0, correndo = 0, gols = 0;
  for (let k = 0; k < 4000 && G.partida && G.partida.min < 90; k++) {
    const m = G.partida.min, l = F.quadrosDaCena(G, P, m, era, false), fim = l[l.length - 1], q = F.quadroDoCampo(G, P, m);
    expect(fim.q.lance).toBe(q.lance);
    if (era == null) expect(l[0].corte).toBe(true);
    else if (q.lance[0] === "s") { saidas += q.lance !== era ? 1 : 0; expect(l).toHaveLength(1); expect(fim.corte).toBe(q.lance !== era); }
    else { correndo++; expect(fim.corte).toBe(false); if (l.length > 1) { expect(l[0].corte).toBe(true); expect(l[0].q.lance[0]).toBe("s"); expect(q.lance[0]).toBe("p"); } }
    // depois do replay de um gol, a volta é na saída de bola, com todos no lugar
    const v = F.quadrosDaCena(G, P, m, era, true); expect(v[0].corte).toBe(true);
    if (P.ev.some(e => e[0] === m && e[1] === "gol") && m > 0) { gols++; expect(v[0].q.lance).toBe(`s${m}`); }
    era = fim.q.lance; t += 250; A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } }
  }
  expect(saidas).toBeGreaterThan(0); expect(correndo).toBeGreaterThan(20); expect(gols).toBeGreaterThan(0);
});

test("o que o motor diz para a cena jogar sozinha: onde cada um fica com e sem a bola, sem depender da jogada, e os chutes até ali", () => {
  globalThis.reiniciarSorte(5);
  const G = C.novaCarreira(M.BASE, "TEM", false); M.G = G; C.proximoPasso(G); const vv = A.novoAoVivo(); A.iniciarAoVivo(vv); const P = Ro.minhaPartida(G); let t = 0, ant = null, chutes = 0;
  for (let k = 0; k < 4000 && G.partida && G.partida.min < 90; k++) {
    const q = F.quadroVivo(G, P, F.quadroDoCampo(G, P, G.partida.min));
    expect(Object.keys(q.tatica).map(Number).sort()).toEqual(q.jog.filter(j => j.marca !== "vm").map(j => j.id).sort());
    for (const j of q.jog.filter(j => j.marca !== "vm")) for (const [x, y] of [q.tatica[j.id].com, q.tatica[j.id].sem]) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(100); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(64); }
    // com a bola, a defesa e o meio ocupam mais o campo na largura
    for (const l of ["h", "a"]) { const larg = s => { const ys = q.jog.filter(j => j.l === l && (j.s === "D" || j.s === "M") && j.marca !== "vm").map(j => q.tatica[j.id][s][1]); return Math.max(...ys) - Math.min(...ys); }; expect(larg("com")).toBeGreaterThan(larg("sem")); }
    // os chutes só aumentam, e no gol nunca mais do que o total
    for (const l of ["h", "a"]) { const [n, no] = q.chutes[l]; expect(no).toBeGreaterThanOrEqual(0); expect(no).toBeLessThanOrEqual(n); if (ant) expect(n).toBeGreaterThanOrEqual(ant.chutes[l][0]); }
    ant = q; chutes = q.chutes.h[0] + q.chutes.a[0]; t += 250; A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } }
  }
  expect(chutes).toBeGreaterThan(5);
});

test("no intervalo, os times trocam de lado: as posições são as mesmas, e o que muda é como se vê", () => {
  const q = {jog: [{id: 1, l: "h", s: "G", x: 4.5, y: 30}, {id: 2, l: "a", s: "A", x: 41.3, y: 50}], bola: {x: 60, y: 10, dono: 1}, posse: "h", ataque: false, lance: "t3"};
  expect(F.comoSeVe(q)).toBe(q); const v = F.comoSeVe({...q, virado: true}); expect(v.jog.map(j => [j.x, j.y])).toEqual([[95.5, 34], [58.7, 14]]); expect(v.bola).toEqual({x: 40, y: 54, dono: 1});
  // o expulso sai sempre pelo alto da tela, a lateral dos bancos
  for (const virado of [false, true]) expect(F.comoSeVe(F.quadroDoExpulso({...q, virado}, {id: 2})).jog[1].y).toBeLessThan(0);
});
