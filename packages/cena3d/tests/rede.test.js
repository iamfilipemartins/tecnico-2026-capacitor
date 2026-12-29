// A rede: em todos os gols, a bola não a atravessa; quanto mais forte o chute, mais ela cede; a onda chega ao pano inteiro, que
// depois sossega; e ela sai igual em qualquer ordem de instantes.
import {describe, expect, test} from "vitest";
import {CAMPO, frasesComJogada, montarCena} from "@jogo/motor/replay";
import {MEDIDAS as M, vooDa} from "../src/cena.ts";
import {criarPano, filmar} from "../src/rede.ts";

const [p0, p1] = CAMPO.gol, gol = {p0, p1, alt: M.trave, fundo: M.fundo, m: M.corpo}, FPS = 60;
const gols = frasesComJogada().map((f, i) => { const r = montarCena(f.jogada, i + 3, true), v = vooDa(r), S = r.dur / 1000; return {r, v, S, de: v.impacto.t * S - 0.02, bola: s => { const [x, z, h] = v.bola(Math.min(1, s / S)); return [x, h, z]; }}; });
// a velocidade da bola ao bater na rede (m/s)
const forca = ({bola, de}) => { const a = bola(de - 0.02), b = bola(de); return Math.hypot(...b.map((v, i) => v - a[i])) / 0.02 / M.corpo; };
// o quanto cada nó de uma face saiu do lugar (m)
const saiu = (p, era, face) => Math.max(...[...face.no].map(k => Math.hypot(...[0, 1, 2].map(e => p.pos[k * 3 + e] - era[k * 3 + e])) / M.corpo));

describe.each([["na web", false], ["no app, com menos nós", true]])("a rede %s", (_, leve) => {
  const pano = criarPano(gol, M.bola, leve), [teto, fundo, ...lados] = pano.faces, repouso = pano.pos.slice();
  // cada gol, do instante em que a bola bate até 1,5 s depois
  const roda = (g, cada = () => {}) => { pano.volta(); let cede = 0, dosLados = [0, 0], noTeto = 0; for (let k = 1; k <= FPS * 1.5; k++) { const b = g.bola(g.de + k / FPS); pano.passo(1 / FPS, b); cada(b, k / FPS); cede = Math.max(cede, saiu(pano, repouso, fundo)); noTeto = Math.max(noTeto, saiu(pano, repouso, teto)); lados.forEach((f, i) => { dosLados[i] = Math.max(dosLados[i], saiu(pano, repouso, f)); }); } return {cede, dosLados, noTeto}; };
  const todos = gols.map(g => { let passou = -9; const u = roda(g, b => {
    // o pano em volta da bola: o fundo atrás dela, o teto acima e os lados por fora
    for (const [f, eixo, s] of [[fundo, 2, -1], [teto, 1, 1], [lados[0], 0, -1], [lados[1], 0, 1]]) { const [p, q] = [0, 1, 2].filter(e => e !== eixo); let perto = 1e9, no = 0; for (const k of f.no) { const d = Math.hypot(pano.pos[k * 3 + p] - b[p], pano.pos[k * 3 + q] - b[q]); if (d < perto) { perto = d; no = k; } } if (perto < 0.3 * M.corpo) passou = Math.max(passou, (b[eixo] - pano.pos[no * 3 + eixo]) * s / M.corpo); }
  }); return {...u, passou, v: forca(g), z: g.v.impacto.p[2], h: g.v.impacto.p[1] / M.corpo, nome: g.r.jogada}; });
  // (com menos nós, o fio passa mais longe do centro da bola)
  test("a bola nunca a atravessa", () => { expect(todos.filter(u => u.passou > (leve ? 0.1 : 0.02)).map(u => `${u.nome} ${u.passou.toFixed(2)}`)).toEqual([]); });
  test("cede mais com o chute mais forte, sem virar um saco", () => {
    const f = todos.filter(u => u.z < -0.9 * (M.fundo - M.bola)).sort((a, b) => a.v - b.v), n = Math.floor(f.length / 3), media = l => l.reduce((s, u) => s + u.cede, 0) / l.length, fracos = media(f.slice(0, n)), fortes = media(f.slice(-n));
    expect(n).toBeGreaterThan(20); expect(fortes).toBeGreaterThan(fracos * 1.25); expect(fortes).toBeGreaterThan(0.5); for (const u of todos) expect(u.cede, u.nome).toBeLessThan(1.5);
  });
  test("nos chutes fortes, a onda chega ao teto e aos dois lados", () => { const l = todos.filter(u => u.v > 20).map(u => Math.min(...u.dosLados, u.noTeto)).sort((a, b) => a - b); expect(l[l.length >> 1]).toBeGreaterThan(0.02); });
  test("sossega, e a cena sai igual em qualquer ordem", () => {
    const g = gols[0], fim = g.bola(g.S); roda(g); for (let k = 0; k < FPS * 6; k++) pano.passo(1 / FPS, fim); const era = pano.pos.slice(); pano.passo(1 / FPS, fim);
    expect(Math.max(...pano.pos.map((v, i) => Math.abs(v - era[i]))) / M.corpo).toBeLessThan(0.002);
    const foto = f => s => { f(s); return Float32Array.from(pano.pos); }, tempos = Array.from({length: 24}, (_, k) => g.de + (g.S - g.de) * (k + 1) / 24), a = foto(filmar(pano, g.bola, g.de, g.S)), emOrdem = tempos.map(a), b = foto(filmar(pano, g.bola, g.de, g.S));
    for (const i of [23, 4, 11, 0, 17, 5, 23, 9]) expect(b(tempos[i])).toEqual(emOrdem[i]);
    b(g.de - 1); expect(Float32Array.from(pano.pos)).toEqual(repouso);
  });
});
