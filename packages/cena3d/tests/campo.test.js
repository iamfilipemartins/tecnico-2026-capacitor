// O campinho ao vivo em 3D: entre um quadro do motor e outro, todos correm (ninguém pula de lugar nem sai do campo), ninguém
// fica em cima do outro, a bola vai de pé em pé e chega a quem o motor diz, a câmera mostra a bola, quem sai do jogo vai
// embora, e a cena para quando não há mais nada para mexer.
import {Vector3} from "three";
import {describe, expect, test} from "vitest";
import {CAMPINHO} from "@jogo/motor/campo";
import {CLUBES} from "@jogo/motor/data/base";
import {campoDeMolde} from "../src/aquecer.ts";
import {MEDIDAS_CAMPO, criarCampo} from "../src/campo.ts";
import {opcoesDoCampo} from "../src/opcoes.ts";

const [h, a] = Object.keys(CLUBES), W = CAMPINHO.larg, H = CAMPINHO.alt, DT = 1 / 60;
const abre = () => criarCampo(opcoesDoCampo({h, a}, {proporcao: 106 / 70, sombra: 64, numero: id => id % 99 + 1}));
// um sorteio que se repete
const sorte = n => { let s = n; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
// um quadro com os 22, cada um numa posição da formação, mexida pelo sorteio
function quadro(n, dono, extra = {}) {
  const r = sorte(n * 977 + 13), jog = [];
  for (const [l, base] of [["h", 0], ["a", 100]]) for (let i = 0; i < 11; i++) {
    const s = i === 0 ? "G" : i < 5 ? "D" : i < 8 ? "M" : "A", fundo = {G: 4, D: 24, M: 44, A: 62}[s] + (s === "G" ? 0 : r() * 14), k = i === 0 ? 0.5 : i < 5 ? (i - 0.5) / 4 : i < 8 ? (i - 4.5) / 3 : (i - 7.5) / 3;
    jog.push({id: base + i + 1, l, s, x: l === "h" ? fundo : W - fundo, y: 6 + k * 52 + (s === "G" ? 0 : (r() - 0.5) * 6)});
  }
  const d = jog.find(j => j.id === dono);
  return {jog, bola: {x: d.x, y: d.y, dono}, posse: d.l, ataque: false, lance: `t${n}`, ...extra};
}
const corpos = c => c.cena.children.filter(o => o.getObjectByName("quadril")), bola = c => c.cena.children.find(o => o.geometry?.type === "SphereGeometry").position;

describe("o campinho em 3D", () => {
  test("todos correm até o lugar, sem pular nem sair do campo, e a bola chega a quem o motor diz", () => {
    const c = abre(), donos = [7, 9, 106, 3, 110, 5, 101, 11], v = new Vector3(), ruim = [], onde = []; let maior = 0, bolaMaior = 0;
    c.jogada(quadro(0, donos[0]), true);
    for (let k = 1; k <= 24; k++) {
      const dono = donos[k % donos.length]; c.jogada(quadro(k, dono), false);
      for (let q = 0; q < 96; q++) {
        const antes = corpos(c).map(o => o.position.clone()), b0 = bola(c).clone(); c.passo(DT);
        const g = corpos(c), b = bola(c); bolaMaior = Math.max(bolaMaior, b0.distanceTo(b));
        g.forEach((o, i) => { maior = Math.max(maior, o.position.distanceTo(antes[i])); if (o.position.x < -1 || o.position.x > W + 1 || o.position.z < -1 || o.position.z > H + 1) ruim.push(`${k} fora ${i}`); });
        c.camera.updateMatrixWorld(); v.copy(b).project(c.camera); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) { onde.push([k, q, b.x.toFixed(0), b.z.toFixed(0), v.x.toFixed(2), v.y.toFixed(2)].join(" ")); }
        expect(b.y).toBeGreaterThanOrEqual(MEDIDAS_CAMPO.bola - 1e-6);
      }
      // depois de uma jogada inteira, a bola está no pé do dono
      expect(c.nome()?.id ?? dono, `jogada ${k}`).toBe(dono);
    }
    expect(ruim).toEqual([]);
    expect(maior * 60, "unidades por segundo").toBeLessThan(24); expect(bolaMaior * 60).toBeLessThan(170); expect(onde).toEqual([]);
    c.livrar();
  });
  test("ninguém fica em cima do outro, e a cena para quando todos chegam", () => {
    const c = abre(), q = quadro(3, 8); c.jogada(quadro(1, 8), true);
    // um marcador no mesmo lugar do atacante
    const at = q.jog.find(j => j.id === 9), mc = q.jog.find(j => j.id === 103); mc.x = at.x; mc.y = at.y;
    c.jogada(q, false); let parou = -1; for (let k = 0; k < 900 && parou < 0; k++) if (!c.passo(DT)) parou = k;
    expect(parou, "a cena para").toBeGreaterThan(30);
    const p = corpos(c).map(o => o.position); let perto = 9; p.forEach((x, i) => p.slice(i + 1).forEach(y => { perto = Math.min(perto, x.distanceTo(y)); }));
    expect(perto / MEDIDAS_CAMPO.corpo).toBeGreaterThan(0.45);
    c.livrar();
  });
  test("no corte, todos já aparecem no lugar; quem sai do jogo vai embora e quem entra vem da lateral", () => {
    const c = abre(), q = quadro(5, 9); c.jogada(quadro(4, 7), true); c.jogada(q, true);
    const lugar = q.jog.map(j => [j.x, j.y].map(n => n.toFixed(2)).join()).sort(); expect(corpos(c).map(o => [o.position.x, o.position.z].map(n => n.toFixed(2)).join()).sort()).toEqual(lugar);
    const t = quadro(6, 9); t.jog = t.jog.filter(j => j.id !== 6); t.jog.push({id: 77, l: "h", s: "M", x: 50, y: 30, marca: "ent"});
    c.jogada(t, false); expect(corpos(c).length).toBe(23); for (let k = 0; k < 900; k++) c.passo(DT); expect(corpos(c).length).toBe(22);
    c.jogada(t, true); expect(corpos(c).length).toBe(22); c.livrar(); expect(corpos(c).length).toBe(0);
  });
  test("a saída de bola: a bola espera na marca do meio; antes do passe, o nome é o de quem está com ela", () => {
    const c = abre(), s = quadro(8, 9, {lance: "s0", bola: {x: 50, y: 32, dono: 9}}), d = s.jog.find(j => j.id === 9); d.x = 48.6; d.y = 32; c.jogada(s, true);
    expect([bola(c).x, bola(c).z]).toEqual([50, 32]); expect(c.nome().id).toBe(9);
    c.jogada(quadro(9, 7, {lance: "p1"}), false); for (let k = 0; k < 24; k++) c.passo(DT); expect([bola(c).x, bola(c).z]).toEqual([50, 32]);
    let trocou = -1; for (let k = 0; k < 90 && trocou < 0; k++) { c.passo(DT); if (c.nome()?.id !== 9) trocou = k; }
    expect(trocou).toBeGreaterThan(5); c.livrar();
  });
  test("o molde do preparo mostra o gol, para deixar prontos também os programas dele", () => {
    const c = campoDeMolde(1.5), v = new Vector3(W, 2, H / 2).project(c.camera); expect(Math.abs(v.x)).toBeLessThan(1); expect(Math.abs(v.y)).toBeLessThan(1); c.livrar();
  });
});
