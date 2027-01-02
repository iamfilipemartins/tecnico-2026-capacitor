// O campinho ao vivo em 3D: a câmera mostra a bola e quem está com ela, os corpos são os dos que estão em campo (mais o
// árbitro), a saída de bola começa na marca do meio, e, numa substituição, a cena vai para a lateral, dura o que o motor diz e
// volta para o jogo. As jogadas são conferidas em jogadas.test.js.
import {Raycaster, Vector3} from "three";
import {describe, expect, test} from "vitest";
import {CAMPINHO} from "@jogo/motor/campo";
import {CLUBES} from "@jogo/motor/data/base";
import {CAMPO} from "@jogo/motor/replay";
import {campoDeMolde, cenaDeMolde} from "../src/aquecer.ts";
import {criarRadar} from "../src/arena.ts";
import {MEDIDAS_CAMPO, criarCampo} from "../src/campo.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";

const [h, a] = Object.keys(CLUBES), W = CAMPINHO.larg, H = CAMPINHO.alt, DT = 1 / 60;
const abre = () => criarCampo(opcoesDoCampo({P: []}, {h, a}, {proporcao: 106 / 70, sombra: 64, todos: true, numero: id => id % 99 + 1}));
// um sorteio que se repete
const sorte = n => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
// um quadro com os 22, cada um numa posição da formação, mexida pelo sorteio
function quadro(n, dono, extra = {}) {
  const r = sorte(n * 977 + 13), jog = [];
  for (const [l, base] of [["h", 0], ["a", 100]]) for (let i = 0; i < 11; i++) {
    const s = i === 0 ? "G" : i < 5 ? "D" : i < 8 ? "M" : "A", fundo = {G: 4, D: 24, M: 44, A: 62}[s] + (s === "G" ? 0 : r() * 14), k = i === 0 ? 0.5 : i < 5 ? (i - 0.5) / 4 : i < 8 ? (i - 4.5) / 3 : (i - 7.5) / 3;
    jog.push({id: base + i + 1, l, s, x: l === "h" ? fundo : W - fundo, y: 6 + k * 52 + (s === "G" ? 0 : (r() - 0.5) * 6)});
  }
  const d = jog.find(j => j.id === dono), tatica = Object.fromEntries(jog.map(j => [j.id, {com: [j.x, j.y], sem: [j.x + (j.l === "h" ? -5 : 5) * (j.s === "G" ? 0 : 1), 32 + (j.y - 32) * 0.7]}]));
  return {jog, bola: {x: d.x, y: d.y, dono}, posse: d.l, ataque: false, lance: `t${n}`, tatica, chutes: {h: [n >> 2, n >> 3], a: [n >> 3, n >> 4]}, est: {h: "equilibrado", a: "equilibrado"}, nivel: {}, ...extra};
}
const SEGUNDOS = (c, s) => { for (let k = 0; k < s * 60; k++) c.passo(DT); };
// os corpos na cena (os 22, o árbitro e o quarto árbitro) e os que aparecem
const corpos = c => c.cena.children.filter(o => o.getObjectByName("quadril")), vistos = c => corpos(c).filter(o => o.visible), bola = c => c.cena.children.find(o => o.geometry?.type === "SphereGeometry").position;
const ARBITROS = 2, placa = c => c.cena.getObjectByName("placa");
/** a dupla k: sai um titular do time l e entra o reserva id */
const dupla = (l, sai, entra) => ({l, sai: {id: sai, gol: false}, entra: {id: entra, gol: false}});
const comTroca = (q, ds) => { const s = structuredClone(q); for (const d of ds) { const j = s.jog.find(j => j.id === d.sai.id); j.id = d.entra.id; j.marca = "ent"; s.tatica[d.entra.id] = s.tatica[d.sai.id]; delete s.tatica[d.sai.id]; } return s; };

// o que há de tinta branca no chão em (x, z), visto de cima (uma face virada para baixo não aparece)
const linhaEm = (cena, x, z) => { const [q] = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0)).intersectObjects(cena.children, true).filter(q => q.object.receiveShadow && q.point.y < 0.05), cor = q?.object.geometry.attributes.color; return !!cor && Math.min(cor.getX(q.face.a), cor.getY(q.face.a), cor.getZ(q.face.a)) > 0.7; };
const redor = (x, z, r, de = 0, ate = 360) => Array.from({length: 24}, (_, k) => (de + (ate - de) * (k + 0.5) / 24) * Math.PI / 180).map(a => [x + r * Math.cos(a), z + r * Math.sin(a)]);

describe("o campinho em 3D", () => {
  test("as linhas do campo aparecem: o círculo central, as meias-luas, as marcas e os cantos, também no replay", () => {
    const {raio, marca, area: [ax]} = CAMPINHO, ab = Math.acos((ax - marca) / raio) * 180 / Math.PI - 2, c = abre(); c.cena.updateMatrixWorld(true);
    const l = {circulo: redor(W / 2, H / 2, raio), meio: [[W / 2, H / 2]], marcas: [[marca + 0.05, H / 2], [W - marca, H / 2 + 0.05]], meiaLua: redor(marca, H / 2, raio, -ab, ab), outra: redor(W - marca, H / 2, raio, 180 - ab, 180 + ab), canto: redor(0, 0, 0.95, 5, 85), reta: [[30, 0], [W / 2, 10], [ax, H / 2]]};
    for (const [n, p] of Object.entries(l)) for (const [x, z] of p) expect(linhaEm(c.cena, x, z), `${n} ${x.toFixed(1)} ${z.toFixed(1)}`).toBe(true);
    expect(linhaEm(c.cena, W / 2 + 4, H / 2 + 4)).toBe(false); c.livrar();
    const r = cenaDeMolde(1.42), b = Math.asin((CAMPO.area[2] - CAMPO.marca) / CAMPO.raio) * 180 / Math.PI + 2; r.cena.updateMatrixWorld(true);
    for (const [n, p] of Object.entries({marca: [[50.1, CAMPO.marca]], meiaLua: redor(50, CAMPO.marca, CAMPO.raio, b, 180 - b), circulo: redor(50, CAMPO.fundo, CAMPO.raio, 185, 355), canto: redor(0, 0, 1.5, 5, 85)})) for (const [x, z] of p) expect(linhaEm(r.cena, x, z), `replay: ${n} ${x.toFixed(1)} ${z.toFixed(1)}`).toBe(true);
    r.livrar();
  });
  test("o radar também tem o círculo central, a linha do meio e as áreas", () => {
    // a cor mais clara do desenho em (x, z), visto de frente, como a câmera o vê
    const r = criarRadar(W + 6), claro = (x, z) => new Raycaster(new Vector3(x - W / 2, H / 2 - z, 1), new Vector3(0, 0, -1)).intersectObject(r.grupo.children[0]).some(q => q.object.geometry.attributes.color.getX(q.face.a) > 0.5); r.grupo.updateMatrixWorld(true);
    for (const [x, z] of [...redor(W / 2, H / 2, CAMPINHO.raio), [W / 2, 10], [CAMPINHO.area[0], H / 2], [W - CAMPINHO.area[0], H / 2]]) expect(claro(x, z), `${x.toFixed(1)} ${z.toFixed(1)}`).toBe(true);
    expect(claro(W / 2 + 4, H / 2 + 4)).toBe(false); r.livrar();
  });
  test("durante o jogo, a câmera mostra a bola e o nome de quem está com ela, e todos são desenhados onde estão", () => {
    const c = abre(), donos = [7, 9, 106, 3, 110, 5, 101, 11], v = new Vector3(), fora = []; let nomes = 0, quadros = 0;
    c.jogada(quadro(0, donos[0]), true); expect(vistos(c).length).toBe(22 + 1);
    for (let k = 1; k <= 48; k++) {
      c.jogada(quadro(k, donos[k % donos.length]), false);
      for (let q = 0; q < 30; q++) {
        c.passo(DT); const b = bola(c); c.camera.updateMatrixWorld(); v.copy(b).project(c.camera); if (c.jogo.dono) quadros++;
        // (no escanteio, outra bola é posta no canto, e a câmera ainda leva um instante até lá)
        const p = c.jogo.parada, canto = p?.tipo === "esc" && c.jogo.tempo - p.t < 1.1; if (!canto && (Math.abs(v.x) > 1 || Math.abs(v.y) > 1)) fora.push([k, q, b.x.toFixed(0), b.z.toFixed(0), v.x.toFixed(2), v.y.toFixed(2)].join(" "));
        for (const o of corpos(c)) for (const n of [o.position.x, o.position.y, o.position.z]) expect(Number.isFinite(n)).toBe(true);
        const n = c.nome(); if (n) { nomes++; expect(n.x).toBeGreaterThan(-0.02); expect(n.x).toBeLessThan(1.02); expect(n.y).toBeGreaterThan(-0.02); expect(n.y).toBeLessThan(1.02); }
      }
    }
    expect(fora).toEqual([]); expect(nomes / quadros, "com a bola de alguém").toBeGreaterThan(0.8); c.livrar(); expect(corpos(c).length).toBeLessThanOrEqual(ARBITROS);
  });
  test("só quem aparece na tela é desenhado, e quem volta a ela volta em pé, com os pés embaixo do corpo", () => {
    const c = criarCampo(opcoesDoCampo({P: []}, {h, a}, {proporcao: 106 / 70, sombra: 64, numero: () => 9})), E = MEDIDAS_CAMPO.corpo, v = new Vector3(), sumidos = new Map(), errados = []; let n = 0, quadros = 0, voltas = 0; c.jogada(quadro(0, 7), true);
    for (let k = 1; k <= 40; k++) {
      c.jogada(quadro(k, [7, 9, 106, 3, 110, 5, 101, 11][k % 8]), false);
      for (let q = 0; q < 30; q++) {
        c.passo(DT); c.camera.updateMatrixWorld(); quadros++;
        for (const g of c.jogo.gente.values()) {
          const o = c.corpo(g.id).raiz; if (o.visible) n++; v.set(g.x, 0.9, g.z).project(c.camera); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) expect(o.visible, `${g.id} está na tela`).toBe(true);
          if (o.visible && sumidos.get(g.id) > 30 && !g.acao) { voltas++; o.updateMatrixWorld(true); for (const p of ["peE", "peD"]) { o.getObjectByName(p).getWorldPosition(v); if (Math.hypot(v.x - g.x, v.z - g.z) / E > 0.75) errados.push(`${g.id} ${(Math.hypot(v.x - g.x, v.z - g.z) / E).toFixed(2)}`); } }
          sumidos.set(g.id, o.visible ? 0 : (sumidos.get(g.id) ?? 0) + 1);
        }
      }
    }
    expect(n / quadros).toBeLessThan(15); expect(voltas).toBeGreaterThan(10); expect(errados).toEqual([]); c.livrar();
  });
  test("a câmera não dá trancos: nada muda de velocidade de um quadro para o outro", () => {
    const c = abre(); let era = null, v0 = null; const trancos = []; c.jogada(quadro(0, 7), true);
    for (let k = 1; k <= 60; k++) { c.jogada(quadro(k, [7, 9, 106, 3, 110, 5, 101, 11][k % 8]), false); for (let q = 0; q < 24; q++) { c.passo(DT); const p = c.camera.position.clone(), v = era && p.clone().sub(era).multiplyScalar(60); if (v && v0) trancos.push(v.distanceTo(v0)); era = p; v0 = v; } }
    trancos.sort((a, b) => a - b); expect(trancos.at(-1), "o maior (unidades por segundo, num quadro)").toBeLessThan(2.5); expect(trancos[Math.floor(trancos.length * 0.99)]).toBeLessThan(1.5); c.livrar();
  });
  test("no corte, todos já aparecem no lugar; quem sai do jogo vai embora correndo", () => {
    const c = abre(), q = quadro(5, 9); c.jogada(quadro(4, 7), true); SEGUNDOS(c, 1); c.jogada(q, true);
    const lugar = q.jog.map(j => [j.x, j.y].map(n => n.toFixed(1)).join()), onde = corpos(c).map(o => [o.position.x, o.position.z].map(n => n.toFixed(1)).join()); for (const l of lugar) expect(onde).toContain(l);
    const t = quadro(6, 9); t.jog = t.jog.filter(j => j.id !== 6); delete t.tatica[6];
    c.jogada(t, false); expect(vistos(c).length).toBe(22 + 1); SEGUNDOS(c, 12); expect(vistos(c).length).toBe(21 + 1); c.livrar();
  });
  test("com o jogo parado logo depois do corte (o intervalo, um jogo reaberto), todos estão em pé, com os pés embaixo do corpo", () => {
    const c = abre(), E = MEDIDAS_CAMPO.corpo, v = new Vector3(), osso = (o, n) => o.getObjectByName(n).getWorldPosition(v).clone(), errados = [];
    const confere = quando => {
      c.cena.updateMatrixWorld(true); expect(vistos(c).length).toBe(22 + 1);
      for (const o of vistos(c)) {
        const pes = ["peE", "peD"].map(n => osso(o, n)), cabeca = osso(o, "cabeca"), longe = Math.max(...pes.map(p => Math.hypot(p.x - o.position.x, p.z - o.position.z))) / E, alto = Math.max(...pes.map(p => p.y)) / E;
        if (longe > 0.45 || alto > 0.16 || cabeca.y / E < 1.2) errados.push([quando, longe.toFixed(2), alto.toFixed(2), (cabeca.y / E).toFixed(2)].join(" "));
      }
    };
    c.jogada(quadro(4, 7), true); confere("no começo"); c.passo(0); confere("no começo, redesenhado");
    // no meio de cada jogada (correndo, chutando, o goleiro no salto), o intervalo
    for (let k = 1; k <= 24; k++) { c.jogada(quadro(k, [7, 9, 106, 3, 110, 5][k % 6]), false); SEGUNDOS(c, 0.9 + k % 5 / 7); c.jogada(quadro(k + 40, 9, {lance: `s${k}`, bola: {x: 50, y: 32, dono: 9}}), true); confere(`corte ${k}`); c.passo(0); }
    expect(errados).toEqual([]); c.livrar();
  });
  test("a saída de bola: a bola espera na marca do meio, com quem dá a saída, e o jogo começa com um passe", () => {
    const c = abre(), s = quadro(8, 9, {lance: "s0", bola: {x: 50, y: 32, dono: 9}}), d = s.jog.find(j => j.id === 9); d.x = 48.6; d.y = 32; c.jogada(s, true);
    expect([bola(c).x, bola(c).z]).toEqual([50, 32]); expect(c.nome().id).toBe(9);
    let saiu = -1; for (let k = 0; k < 240 && saiu < 0; k++) { c.passo(DT); if (c.nome() && c.nome().id !== 9) saiu = k; }
    expect(saiu).toBeGreaterThan(5); c.livrar();
  });
  test("a substituição: a câmera vai para a lateral, só aparece quem está nela, com a placa; dura o que o motor diz e o jogo volta com quem entrou", () => {
    for (const n of [1, 3]) for (const dur of [3.1 + 0.9 * (n - 1), 2.2]) {
      const c = abre(), ds = [dupla("h", 6, 71), dupla("a", 107, 171), dupla("h", 8, 72)].slice(0, n), q = quadro(9, 7); c.jogada(q, true); SEGUNDOS(c, 1);
      const b0 = bola(c).clone(), depois = comTroca(q, ds); c.jogada(depois, false); c.troca(ds, dur); expect(c.trocando).toBe(true); expect(c.nome()).toBe(null); expect(placa(c).visible).toBe(true);
      expect(vistos(c).length).toBe(2 * n + 1); const v = new Vector3(); let s = 0, juntos = 9;
      while (c.trocando && s < 20) {
        c.passo(DT); s += DT; if (!c.trocando) break;
        c.camera.updateMatrixWorld(); v.copy(placa(c).position).project(c.camera); expect(Math.abs(v.x)).toBeLessThan(1); expect(Math.abs(v.y)).toBeLessThan(1);
        const l = vistos(c).map(o => o.position); for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) juntos = Math.min(juntos, l[i].distanceTo(l[k]));
      }
      expect(Math.abs(s - dur), `${n} em ${dur} s`).toBeLessThan(0.1); expect(juntos, "ninguém passa por dentro do outro").toBeGreaterThan(0.3 * MEDIDAS_CAMPO.corpo);
      // de volta ao jogo: os 22 de antes, com os que entraram, a bola onde estava
      expect(placa(c).visible).toBe(false); expect(vistos(c).length).toBe(22 + 1); expect(bola(c).distanceTo(b0)).toBeLessThan(1.5); SEGUNDOS(c, 2); expect(vistos(c).length).toBe(22 + 1); c.livrar();
    }
  });
  test("a substituição pulada: o jogo volta na hora", () => {
    const c = abre(), ds = [dupla("a", 107, 171)], q = quadro(9, 7); c.jogada(q, true); c.jogada(comTroca(q, ds), false); c.troca(ds, 3.1); SEGUNDOS(c, 0.5); c.troca([], 0);
    expect(c.trocando).toBe(false); expect(vistos(c).length).toBe(22 + 1); expect(c.nome()).not.toBe(null); c.livrar();
  });
  test("no 2º tempo, os times trocam de lado: a câmera, a luz, os bancos, o radar e a substituição acompanham, e as posições não mudam", () => {
    const c = abre(), v = new Vector3(), na = (x, y, z) => { v.set(x, y, z).project(c.camera); return [v.x, v.y]; }, sol = c.cena.children.find(o => o.isDirectionalLight), q = quadro(3, 7), ver = () => {
      const b = bola(c), [x0, y0] = na(b.x, 0, b.z), g = corpos(c).find(o => o.visible), radar = c.camera.children[0].children[1], m = new Vector3(20, 0, 10).applyMatrix4(c.cena.children.find(o => o.type === "Group" && o.children.length > 8).matrixWorld);
      return {bola: [b.x, b.z], tela: [x0, y0], atacaPraDireita: na(b.x + 5, 0, b.z)[0] > x0, luz: [sol.position.x - sol.target.position.x, sol.position.z - sol.target.position.z], de: c.camera.position.z, arena: [m.x, m.z], radar: radar.rotation.z, g: !!g}; };
    c.jogada(q, true); c.cena.updateMatrixWorld(true); const um = ver(); c.jogada({...quadro(4, 7), virado: true}, false); c.jogada({...q, lance: "t9", virado: true}, true); c.cena.updateMatrixWorld(true); const dois = ver();
    expect(um.atacaPraDireita).toBe(true); expect(dois.atacaPraDireita).toBe(false); expect(dois.bola).toEqual(um.bola); expect(um.de).toBeGreaterThan(H / 2); expect(dois.de).toBeLessThan(H / 2);
    // (o que se vê é o mesmo estádio, com a mesma luz: só os times giraram meia-volta)
    expect(dois.luz[0]).toBeCloseTo(-um.luz[0], 3); expect(dois.luz[1]).toBeCloseTo(-um.luz[1], 3); expect(dois.arena[0]).toBeCloseTo(W - um.arena[0], 3); expect(dois.arena[1]).toBeCloseTo(H - um.arena[1], 3); expect([um.radar, dois.radar]).toEqual([0, Math.PI]);
    // com a bola andando, a câmera a acompanha do mesmo jeito
    for (let k = 0; k < 600; k++) { c.passo(DT); const b = bola(c), [x, y] = na(b.x, b.y, b.z); expect(Math.max(Math.abs(x), Math.abs(y)), `a bola na tela, ${k}`).toBeLessThan(1); }
    // a substituição, na lateral dos bancos: os dois e a placa de frente, na tela
    const d = dupla("h", 9, 77); c.jogada({...comTroca(q, [d]), lance: "t9", virado: true}, false); c.troca([d], 2); for (let k = 0; k < 60; k++) c.passo(DT); c.cena.updateMatrixWorld(true); const pl = placa(c), frente = new Vector3(0, 0, 1).transformDirection(pl.matrixWorld), l = vistos(c).filter(o => o.visible);
    expect(pl.visible).toBe(true); expect(frente.dot(new Vector3().subVectors(c.camera.position, pl.position))).toBeGreaterThan(0); expect(pl.position.z).toBeGreaterThan(H); expect(l.length).toBe(3); for (const o of l) { const [x, y] = na(o.position.x, 1, o.position.z); expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(1); }
    SEGUNDOS(c, 2); expect(c.jogo.gente.get(77).z, "quem entrou veio do banco").toBeGreaterThan(H / 2 - 6); c.livrar();
  });
  test("o molde do preparo mostra o gol e a placa, para deixar prontos também os programas deles", () => {
    const c = campoDeMolde(1.5), v = new Vector3(W, 2, H / 2).project(c.camera); expect(Math.abs(v.x)).toBeLessThan(1); expect(Math.abs(v.y)).toBeLessThan(1); expect(placa(c).visible).toBe(true); c.livrar();
  });
});
