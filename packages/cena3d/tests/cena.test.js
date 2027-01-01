// A cena em 3D: em todas as jogadas de gol, chances e cobranças, a câmera mostra a bola (e, na hora do lance, o gol), os
// corpos ficam no chão e do tamanho de gente, e a mesma cena sai igual em qualquer ordem de instantes. Os movimentos (pé no
// chão, pé na bola, limites do corpo) são conferidos em movimento.test.js.
import {Vector3} from "three";
import {describe, expect, test} from "vitest";
import {CAMPO, JOGADAS_CHANCE, frasesComJogada, montarChance, montarCena, montarCobranca} from "@jogo/motor/replay";
import {passosDasCamisas, pintarBola, pintarCamisa} from "../src/camisa.ts";
import {CORTE, MEDIDAS, cameraEm, criarCena, vooDa} from "../src/cena.ts";
import {aparenciaDe} from "../src/aparencia.ts";
import {criarJogador} from "../src/corpo.ts";
import {instante, prepararElenco} from "../src/elenco.ts";
import {alcancar, assentar, posar} from "../src/movimento.ts";
import {opcoesDaCena} from "../src/opcoes.ts";
import {CLUBES} from "@jogo/motor/data/base";

const [H] = Object.keys(CLUBES), cores = {at: ["#c8102e", "#111111"], def: ["#f4f4f1", "#1b4fa0"], gol: "#f2c200", um: {at: H, def: null}};
const com = c => ({...c, i: 0, l: "h", cores});
const gols = frasesComJogada().map((f, i) => com(montarCena(f.jogada, i + 3, true)));
const outras = [...Object.entries(JOGADAS_CHANCE).flatMap(([fim, l]) => [...l.txt, ...l.zag].map((j, i) => com(montarChance(j, fim, i + 5)))),
  ...["gol", "def", "trave", "fora"].flatMap(fim => ["ang", "alto", "meio", "desloca", "firme"].map((v, i) => com(montarCobranca(fim, v, i + 1))))];
const abre = r => criarCena(r, opcoesDaCena({P: []}, r, {dur: r.dur, proporcao: 106 / 74.5, sombra: 64}));

describe("a cena em 3D", () => {
  test("a bola fica na tela, do passe até balançar a rede, e o gol aparece na finalização", () => {
    const c = abre(gols[0]), v = new Vector3(), fora = [];
    for (const [n, r] of [...gols, ...outras].entries()) for (let k = 0, voo = vooDa(r); k <= 30; k++) {
      const t = k / 30 * (r.fim && r.fim !== "gol" ? r.tGol : r.festa ? Math.min(1, r.tGol + (CORTE - 0.01) * 1000 / r.dur) : 1), {de, para} = cameraEm(r, voo, t), [x, y, h] = voo.bola(t);
      c.camera.position.set(...de); c.camera.lookAt(...para); c.camera.updateMatrixWorld();
      v.set(x, h, y).project(c.camera);
      if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) fora.push([n, r.jogada, r.fim ?? "gol", t.toFixed(2), v.x.toFixed(2), v.y.toFixed(2)].join(" "));
      if (Math.abs(t - r.tGol) < 0.02) { v.set(50, 2, 0).project(c.camera); expect(Math.abs(v.x), r.jogada).toBeLessThan(1); expect(Math.abs(v.y), r.jogada).toBeLessThan(1); }
    }
    expect(fora).toEqual([]);
  });
  test("depois do gol, a câmera corta para quem marcou, de corpo inteiro, e ele comemora do jeito da cena", () => {
    const c = abre(gols[0]), v = new Vector3(), fora = [], festas = new Set();
    for (const r of gols) {
      const el = prepararElenco(r, MEDIDAS.corpo, vooDa(r)), a = r.atores.findIndex(x => x.papel === "a"); festas.add(r.festa);
      for (let t = r.tGol + (CORTE + 0.02) * 1000 / r.dur; t <= 1; t += 0.02) {
        const {de, para} = cameraEm(r, vooDa(r), t), m = instante(el, a, t); c.camera.position.set(...de); c.camera.lookAt(...para); c.camera.updateMatrixWorld();
        for (const h of [0.1, 1.9]) { v.set(m.x, h * MEDIDAS.corpo, m.y).project(c.camera); if (Math.abs(v.x) > 0.9 || Math.abs(v.y) > 1 || v.z > 1) fora.push(`${r.jogada} ${t.toFixed(2)} ${v.x.toFixed(2)} ${v.y.toFixed(2)}`); }
      }
      if (r.festa === "joelhos") { const m = instante(el, a, 1); expect(m.solo?.[0], r.jogada).toBeGreaterThan(0.9); }
      if (r.festa === "abraco") { const m = instante(el, a, 1), perto = Math.min(...r.atores.flatMap((x, i) => x.papel === "b" || x.papel === "c" ? [instante(el, i, 1)] : []).map(q => Math.hypot(q.x - m.x, q.y - m.y) / MEDIDAS.corpo)); expect(perto, r.jogada).toBeLessThan(2.6); }
    }
    expect(fora).toEqual([]); expect(festas).toEqual(new Set(["bracos", "soco", "abraco", "joelhos"]));
  });
  test("a bola: na proporção dos corpos, e o chute no ângulo entra por baixo do travessão", () => {
    const real = MEDIDAS.bola / MEDIDAS.corpo;  // o raio em metros, na escala dos jogadores
    expect(real).toBeGreaterThan(0.105); expect(real).toBeLessThan(0.15);
    for (const r of gols) expect(vooDa(r).bola(r.tGol)[2] + MEDIDAS.bola, r.jogada).toBeLessThan(MEDIDAS.trave);
  });
  test("os corpos: pés no chão, cabeça na altura de gente, a mesma cena em qualquer ordem", () => {
    const r = gols[27], c = abre(r), v = new Vector3(), corpos = c.cena.children.filter(o => o.getObjectByName("quadril")), osso = (o, n) => o.getObjectByName(n).getWorldPosition(v).y / MEDIDAS.corpo;
    expect(corpos.length).toBe(r.atores.length);
    const foto = t => { c.ir(t); c.cena.updateMatrixWorld(true); return corpos.map(o => ["cabeca", "peE", "peD", "punhoE"].map(n => osso(o, n))); };
    const antes = foto(0.3);
    for (let k = 0; k <= 40; k++) foto(k / 40).forEach(([cab, e, d], i) => {
      const pe = Math.min(e, d);
      expect(pe, `${r.atores[i].k} ${k}`).toBeGreaterThan(-0.05);
      if (r.atores[i].papel !== "g") { expect(cab).toBeGreaterThan(1.1); expect(cab).toBeLessThan(2.3); if (r.atores[i].papel === "d") expect(pe).toBeLessThan(0.27); }
    });
    expect(foto(0.3)).toEqual(antes);
    c.livrar();
  });
  test("o chute segue na mesma direção e velocidade ao cruzar a linha, bate na rede e fica dentro do gol", () => {
    const [p0, p1] = CAMPO.gol;
    for (const r of [...gols, ...outras.filter(r => r.fim === "gol")]) {
      const v = vooDa(r), e = 8 / r.dur, [a, b, c] = [-e, 0, e].map(d => v.bola(r.tGol + d)), d1 = b.map((x, k) => x - a[k]), d2 = c.map((x, k) => x - b[k]), n1 = Math.hypot(...d1), n2 = Math.hypot(...d2);
      const quicou = d1[2] < -0.01 && b[2] < MEDIDAS.bola + 0.05, cos = d1.reduce((s, x, k) => s + x * d2[k], 0) / n1 / n2;
      if (!quicou) { expect(Math.acos(Math.min(1, cos)) * 180 / Math.PI, r.jogada).toBeLessThan(10); expect(n2 / n1, r.jogada).toBeGreaterThan(0.95); expect(n2 / n1, r.jogada).toBeLessThan(1.05); }
      expect(v.impacto, r.jogada).toBeTruthy();
      for (let t = r.tGol; t <= 1; t += 0.004) {
        const [x, z, h] = v.bola(t), onde = `${r.jogada} ${t.toFixed(3)}`;
        expect(h, onde).toBeGreaterThanOrEqual(MEDIDAS.bola - 1e-3); expect(h, onde).toBeLessThan(MEDIDAS.trave); expect(z, onde).toBeGreaterThan(-MEDIDAS.fundo - 1.1 * MEDIDAS.corpo); expect(z, onde).toBeLessThan(0.01);
        if (z < -0.5) { expect(x, onde).toBeGreaterThan(p0 - 1.1 * MEDIDAS.corpo); expect(x, onde).toBeLessThan(p1 + 1.1 * MEDIDAS.corpo); }
      }
      const fim = v.bola(1); expect(fim[0], r.jogada).toBeGreaterThan(p0); expect(fim[0], r.jogada).toBeLessThan(p1);
    }
  });
  // vale para o goleiro de 1,82 m, para um baixo (1,77 m) e para o mais alto (2 m)
  test.each([1, 0.97, 2 / 1.82])("o goleiro: na defesa, a mão (ou o corpo) chega na bola; no gol, ela não atravessa o corpo dele; ninguém entra no chão (altura × %f)", alt => {
    const j = criarJogador(aparenciaDe(3), {textura: null, calcao: "#111", meia: "#111", gola: "#111", luva: "#fff"}), v = new Vector3(), E = MEDIDAS.corpo * alt, planos = {}, ruim = []; j.raiz.scale.setScalar(E);
    const partes = ["cabeca", "peito", "coluna", "quadril", "punhoE", "punhoD", "cotoveloE", "cotoveloD", "joelhoE", "joelhoD", "peE", "peD"], onde = n => j.ossos[n].getWorldPosition(new Vector3());
    for (const r of [...gols, ...outras]) {
      const voo = vooDa(r), el = prepararElenco(r, MEDIDAS.corpo, voo, r.atores.map(() => alt)), g = r.atores.findIndex(a => a.papel === "g"), nome = `${r.jogada} ${r.fim ?? "gol"} ${el.plano.tipo}`;
      planos[`${r.fim ?? "gol"} ${el.plano.tipo}`] = (planos[`${r.fim ?? "gol"} ${el.plano.tipo}`] || 0) + 1;
      const poe = t => { const m = instante(el, g, t); j.raiz.position.set(m.x, 0, m.y); j.raiz.rotation.y = m.dir; posar(j, m.postura, m.quadril, m.alt, m.solo?.[0]); if (m.solo) assentar(j, ...m.solo); if (m.maos) alcancar(j, m.maos); j.raiz.updateMatrixWorld(true); };
      const perto = (t, lista) => { poe(t); const [x, z, h] = voo.bola(t); v.set(x, h, z); return Math.min(...lista.map(n => onde(n).distanceTo(v) / E)); };
      if (r.fim === "def") { const d = perto(r.tGol, el.plano.tipo === "fecha" ? partes : ["punhoE", "punhoD"]); if (d > (el.plano.tipo === "fecha" ? 0.75 : 0.3)) ruim.push(`DEF ${nome} ${d.toFixed(2)}`); }
      // quem segura fica com a bola nas mãos até o fim da cena
      if (r.segura) for (let ms = 0; r.tGol + ms / r.dur < 1; ms += 100) { const d = perto(r.tGol + ms / r.dur, ["punhoE", "punhoD"]); if (d > 0.3) ruim.push(`SEGURA ${nome} ${ms} ${d.toFixed(2)}`); }
      if (!r.fim || r.fim === "gol") for (let ms = -60; ms <= 80; ms += 10) { const d = perto(r.tGol + ms / r.dur, partes); if (d <= 0.12) ruim.push(`${nome} ${ms} ${d.toFixed(2)} falta ${((voo.bola(r.tGol)[0] - instante(el, g, voo.chute).x) / E).toFixed(2)} h ${(voo.bola(r.tGol)[2] / E).toFixed(2)}`); }
      for (let k = 0; k <= 30; k++) { poe(k / 30); for (const n of partes) if (onde(n).y / E < -0.06) ruim.push(`CHAO ${nome} ${n} ${k} ${(onde(n).y / E).toFixed(2)}`); }
    }
    expect(ruim).toEqual([]);
    expect(Object.keys(planos).filter(k => k.startsWith("gol")).length).toBeGreaterThan(2); expect(planos["def ponte"]).toBeGreaterThan(5);
  });
  test("a camisa pintada aos poucos é igual à pintada de uma vez, e uma não suja a outra", () => {
    const c = i => ({corpo: `#c8102${i}`, mangas: "#111111", tinta: "#fff", gola: "#111111", corte: "polo", escudo: ["#0000ff", "#00ff00"]}), dados = t => Buffer.from(t.image.data);
    const passos = passosDasCamisas([c(1), c(2)], 256); expect(passos.length).toBe(22); passos.forEach(f => f()); const antes = dados(pintarCamisa(c(1))(null));
    // com só um pedaço pronto, quem usa pinta o resto; e o número e o nome de um não ficam na camisa guardada
    passosDasCamisas([c(3)], 256).slice(0, 15).forEach(f => f()); const tres = dados(pintarCamisa(c(3))(null)); expect(tres.every((v, i) => i % 4 < 3 || v === 255)).toBe(true); expect(tres.filter((v, i) => v !== antes[i] && i % 4 !== 2).length).toBeLessThan(tres.length * 0.01);
    pintarCamisa(c(1))(88, "FULANO"); expect(dados(pintarCamisa(c(1))(null)).equals(antes)).toBe(true);
  });
  test("as pinturas: a camisa com as cores do time e o número, a bola com gomos pretos e brancos", () => {
    const pinta = pintarCamisa({corpo: "#c8102e", mangas: "#111111", tinta: "#fff"}), px = (t, x, y) => [...t.image.data.slice((y * t.image.width + x) * 4, (y * t.image.width + x) * 4 + 3)];
    const lisa = pinta(null), com9 = pinta(9), W = 512, FRENTE = 208, muda = [0, 0, 0];
    // as cores são as do time, com as dobras do tecido
    const perto = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 0.2 * b[i] + 2); expect(perto(px(lisa, 60, 200), [200, 16, 46]), px(lisa, 60, 200)).toBe(true); expect(perto(px(lisa, 500, 100), [17, 17, 17])).toBe(true);
    // o número fica só nas costas: a frente e as mangas são iguais com e sem ele
    com9.image.data.forEach((v, i) => { if (v !== lisa.image.data[i]) { const x = (i >> 2) % W; muda[x < FRENTE ? 0 : x < 2 * FRENTE ? 1 : 2]++; } });
    expect(muda[0]).toBe(0); expect(muda[2]).toBe(0); expect(muda[1]).toBeGreaterThan(1000);
    // o nome vai em cima do número, também só nas costas; a tarja lisa, atrás dos dois; e o escudo tem as duas cores dele
    const nome = pinta(9, "ÇÃO"); let acima = 0; nome.image.data.forEach((v, i) => { if (v !== com9.image.data[i]) { const x = (i >> 2) % W, y = (i >> 2) / W; expect(x >= FRENTE && x < 2 * FRENTE && y > 30 && y < 62).toBe(true); acima++; } }); expect(acima).toBeGreaterThan(300);
    const listras = {fundo: undefined, pecas: [0, 1, 2, 3, 4, 5].map(i => ({x: 6.7 + i * 1.767, y: 2, w: 1.79, h: 20, cor: i % 2 ? "#ffffff" : "#111111"})), gola: "#111111"}, z = pintarCamisa({corpo: "#111111", mangas: "#111111", desenho: listras, tinta: "#ffffff", tarja: "#111111"})(null), claros = x0 => { let q = 0; for (let y = 50; y < 150; y++) for (let x = 45; x < 163; x++) if (px(z, x0 + x, y)[0] > 150) q++; return q; }; expect(claros(0)).toBeGreaterThan(3000); expect(claros(FRENTE)).toBe(0);
    const v = pintarCamisa({corpo: "#c8102e", mangas: "#111111", tinta: "#fff", gola: "#111111", escudo: ["#0000ff", "#00ff00"]})(9);
    const cores = new Set(); for (let y = 30; y < 80; y++) for (let x = 110; x < 190; x++) { const [r, g, b] = px(v, x, y); if (b > 200 && r < 40) cores.add("azul"); if (g > 200 && r < 40) cores.add("verde"); } expect(cores.size).toBe(2);
    const d = pintarBola().image.data; let pretos = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60) pretos++;
    expect(pretos / (d.length / 4)).toBeGreaterThan(0.1); expect(pretos / (d.length / 4)).toBeLessThan(0.5);
  });
});
