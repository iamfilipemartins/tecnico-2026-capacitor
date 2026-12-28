// A cena em 3D: em todas as jogadas de gol, chances e cobranças, a câmera mostra a bola (e, na hora do lance, o gol), os
// corpos ficam no chão e do tamanho de gente, quem toca na bola está junto dela, e a mesma cena sai igual em qualquer ordem
// de instantes.
import {Vector3} from "three";
import {describe, expect, test} from "vitest";
import {JOGADAS_CHANCE, frasesComJogada, montarChance, montarCena, montarCobranca, quadroEm} from "@jogo/motor/replay";
import {pintarBola, pintarCamisa} from "../src/camisa.ts";
import {MEDIDAS, cameraEm, criarCena} from "../src/cena.ts";
import {instante, prepararElenco} from "../src/movimento.ts";
import {opcoesDaCena} from "../src/opcoes.ts";
import {CLUBES} from "@jogo/motor/data/base";

const [H] = Object.keys(CLUBES), cores = {at: ["#c8102e", "#111111"], def: ["#f4f4f1", "#1b4fa0"], gol: "#f2c200", um: {at: H, def: null}};
const com = c => ({...c, i: 0, l: "h", cores});
const gols = frasesComJogada().map((f, i) => com(montarCena(f.jogada, i + 3, true)));
const outras = [...Object.entries(JOGADAS_CHANCE).flatMap(([fim, l]) => [...l.txt, ...l.zag].map((j, i) => com(montarChance(j, fim, i + 5)))),
  ...["gol", "def", "trave", "fora"].flatMap(fim => ["ang", "alto", "meio", "desloca", "firme"].map((v, i) => com(montarCobranca(fim, v, i + 1))))];
const abre = r => criarCena(r, opcoesDaCena(r, {dur: r.dur, proporcao: 106 / 74.5, sombra: 64}));
const alturaDaBola = h => h * MEDIDAS.alto + MEDIDAS.bola;

describe("a cena em 3D", () => {
  test("a bola fica na tela, do passe ao fim do lance, e o gol aparece na finalização", () => {
    const c = abre(gols[0]), v = new Vector3(), fora = [];
    for (const [n, r] of [...gols, ...outras].entries()) for (let k = 0; k <= 30; k++) {
      const t = k / 30 * (r.fim && r.fim !== "gol" ? r.tGol : 1), {de, para} = cameraEm(r, t), [x, y, h] = quadroEm(r, t).bola;
      c.camera.position.set(...de); c.camera.lookAt(...para); c.camera.updateMatrixWorld();
      v.set(x, alturaDaBola(h), y).project(c.camera);
      if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) fora.push([n, r.jogada, r.fim ?? "gol", t.toFixed(2), v.x.toFixed(2), v.y.toFixed(2)].join(" "));
      if (Math.abs(t - r.tGol) < 0.02) { v.set(50, 2, 0).project(c.camera); expect(Math.abs(v.x), r.jogada).toBeLessThan(1); expect(Math.abs(v.y), r.jogada).toBeLessThan(1); }
    }
    expect(fora).toEqual([]);
  });
  test("a bola: na proporção dos corpos, e o chute no ângulo entra por baixo do travessão", () => {
    const real = MEDIDAS.bola / MEDIDAS.corpo;  // o raio em metros, na escala dos jogadores
    expect(real).toBeGreaterThan(0.105); expect(real).toBeLessThan(0.15);
    for (const r of gols) expect(alturaDaBola(quadroEm(r, r.tGol).bola[2]) + MEDIDAS.bola, r.jogada).toBeLessThan(MEDIDAS.trave);
  });
  test("os corpos: pés no chão, cabeça na altura de gente, a mesma cena em qualquer ordem", () => {
    const r = gols[27], c = abre(r), v = new Vector3(), corpos = c.cena.children.filter(o => o.isGroup), osso = (o, n) => o.getObjectByName(n).getWorldPosition(v).y / MEDIDAS.corpo;
    expect(corpos.length).toBe(r.atores.length);
    const foto = t => { c.ir(t); c.cena.updateMatrixWorld(true); return corpos.map(o => ["cabeca", "peE", "peD", "punhoE"].map(n => osso(o, n))); };
    const antes = foto(0.3);
    for (let k = 0; k <= 40; k++) foto(k / 40).forEach(([cab, e, d], i) => {
      const pe = Math.min(e, d);
      expect(pe, `${r.atores[i].k} ${k}`).toBeGreaterThan(-0.05);
      if (r.atores[i].papel !== "g") { expect(cab).toBeGreaterThan(1.1); expect(cab).toBeLessThan(2.3); if (r.atores[i].papel === "d") expect(pe).toBeLessThan(0.25); }
    });
    expect(foto(0.3)).toEqual(antes);
    c.livrar();
  });
  test("quem toca na bola está junto dela; no gol, ela não atravessa o goleiro", () => {
    for (const r of gols) {
      const el = prepararElenco(r, r.dur, MEDIDAS.corpo);
      el.trilhas.forEach((tr, i) => { for (const q of tr.toques) if (q.h < 0.27) { const p = instante(el, i, q.t); expect(Math.hypot(p.x - q.x, p.y - q.y) / MEDIDAS.corpo, `${r.jogada} ${r.atores[i].k}`).toBeLessThan(1.3); } });
      const g = r.atores.findIndex(a => a.papel === "g"), p = instante(el, g, r.tGol), b = quadroEm(r, r.tGol).bola;
      if (Math.abs(p.y - b[1]) < 3) expect(Math.abs(p.x - b[0]) / MEDIDAS.corpo, r.jogada).toBeGreaterThan(0.9);
    }
  });
  test("as pinturas: a camisa com as cores do time e o número, a bola com gomos pretos e brancos", () => {
    const pinta = pintarCamisa({corpo: "#c8102e", mangas: "#111111", tinta: "#fff"}), px = (t, x, y) => [...t.image.data.slice((y * t.image.width + x) * 4, (y * t.image.width + x) * 4 + 3)];
    const lisa = pinta(null), com9 = pinta(9);
    expect(px(lisa, 20, 200)).toEqual([200, 16, 46]); expect(px(lisa, 500, 100)).toEqual([17, 17, 17]);
    expect(com9.image.data.some((v, i) => v !== lisa.image.data[i])).toBe(true);
    const d = pintarBola().image.data; let pretos = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 60) pretos++;
    expect(pretos / (d.length / 4)).toBeGreaterThan(0.1); expect(pretos / (d.length / 4)).toBeLessThan(0.5);
  });
});
