// A aparência de cada jogador e o que cada time veste: o que a base diz vale em todas as cenas, e o que ela não diz é sorteado
import "../../motor/tests/sorte.js";
import {Box3} from "three";
import {describe, expect, test, vi} from "vitest";
import {BARBAS, CABELOS, PELES, TINTAS, aparenciaCom, aparenciaDe} from "../src/aparencia.ts";
import {criarJogador, formas} from "../src/corpo.ts";
import {opcoesDaCena, opcoesDoCampo, uniformes} from "../src/opcoes.ts";
import {malhaCamisa} from "../src/tronco.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), APARENCIA: {"Fulano|TEM": "8nd4f191+", "Beltrano|TRO": "173"}, CALCOES: {TEM: ["#ffffff", "#00aa00"], TRO: ["#111111", "#00aa00"]}}));
const {distCor} = await import("@jogo/motor/uniformes"), {CORTES} = await import("@jogo/motor/camisa"), LISO = {textura: null, calcao: "#111", meia: "#111", gola: "#111"};

describe("a aparência", () => {
  test("a da base vale inteira; o que ela não diz é o sorteio de sempre", () => {
    const a = aparenciaCom(7, "3kd3f186-"), s = aparenciaDe(7); expect(a).toMatchObject({pele: PELES[3], cabelo: "cachos", corCabelo: TINTAS.d, barba: "cavanhaque", faixa: true, porte: "magro", chuteira: s.chuteira}); expect(a.altura).toBeCloseTo(1.86 / 1.82);
    expect(aparenciaCom(7, "190")).toEqual({...s, altura: 1.9 / 1.82}); expect(aparenciaCom(7, "1cp0+")).toMatchObject({altura: s.altura, porte: "forte", faixa: false});
    for (const nada of [null, undefined, "", "xx", "3", "3kd"]) expect(aparenciaCom(7, nada)).toEqual(s);
    // os extremos ficam no que os movimentos aguentam
    expect(aparenciaCom(7, "157").altura).toBeCloseTo(1.63 / 1.82); expect(aparenciaCom(7, "208").altura).toBeCloseTo(2 / 1.82);
  });
  test("é a mesma no replay, no campinho e nas trocas, e acompanha quem muda de clube", () => {
    const P = [{id: 0, n: "Fulano", c: "TRO", on: "Fulano", oc: "TEM"}, {id: 1, n: "Beltrano", c: "TRO", on: "Beltrano", oc: "TRO"}, {id: 2, n: "Fulano", c: "TEM", on: "Outro", oc: "TEM"}], G = {P};
    const cores = {at: ["#cc2222", "#ffffff"], def: ["#2244cc", "#ffffff"], gol: "#e8b923", um: {at: null, def: null}}, cena = opcoesDaCena(G, {l: "h", cores, atores: [{k: "a", id: 1}, {k: "b", id: null}]}, {dur: 1, proporcao: 1}), campo = opcoesDoCampo(G, {h: "TEM", a: "TRO"}, {proporcao: 1, numero: () => 1});
    for (const q of [cena, campo]) { expect(q.aparencia(0)).toMatchObject({pele: PELES[8], cabelo: "trancas", barba: "cheia", faixa: true, porte: "forte"}); expect(q.aparencia(1)).toEqual({...aparenciaDe(1), altura: 1.73 / 1.82}); expect(q.aparencia(2)).toEqual(aparenciaDe(2)); }
    expect(cena.nomes).toEqual({a: "BELTRANO"});
  });
  test("todos os cabelos, barbas e portes viram um corpo inteiro, de perto e de longe", () => {
    for (const cabelo of Object.values(CABELOS)) for (const [i, barba] of BARBAS.entries()) for (const leve of [false, true]) {
      const ap = {...aparenciaDe(i), cabelo, barba, faixa: i % 2 > 0, porte: ["magro", "medio", "forte"][i % 3], altura: 1}, j = criarJogador(ap, {...LISO, corte: CORTES[i % 3], luva: i > 3 ? "#fff" : undefined}, leve), t = new Box3().setFromObject(j.raiz), nome = `${cabelo} ${barba} ${leve}`;
      expect([...t.min.toArray(), ...t.max.toArray()].every(Number.isFinite), nome).toBe(true); expect(t.max.y, nome).toBeGreaterThan(1.76); expect(t.max.y, nome).toBeLessThan(1.92); expect(t.min.y, nome).toBeGreaterThan(-0.02); j.livrar();
    }
  });
  test("o preparo faz cada forma uma vez só", () => {
    const g = i => ({ap: aparenciaDe(i), corte: "v", luva: false}); expect(formas([g(1), g(1), g(1)]).length).toBe(3); expect(formas(Array.from({length: 22}, (_, i) => g(i))).length).toBeLessThan(16);
  });
});
describe("o uniforme", () => {
  test("a gola abre a camisa de verdade: a redonda perto do pescoço, a V e a polo em bico na frente, todas fechadas atrás", () => {
    const alto = {}; for (const corte of CORTES) for (const porte of ["magro", "medio", "forte"]) for (const leve of [false, true]) {
      const {pos} = malhaCamisa(porte, corte, leve); let frente = 0, costas = 0; for (let i = 0; i < pos.length; i += 3) { expect(Number.isFinite(pos[i + 1])).toBe(true); if (Math.abs(pos[i]) < 1e-6) { if (pos[i + 2] > 0) frente = Math.max(frente, pos[i + 1]); else costas = Math.max(costas, pos[i + 1]); } }
      alto[corte] = frente; expect(costas, `${corte} ${porte}`).toBeGreaterThan(1.5);
    }
    expect(alto.v).toBeLessThan(alto.polo); expect(alto.polo).toBeLessThan(alto.redonda); expect(alto.redonda).toBeLessThan(1.49);
  });
  const cores = (h, a) => ({at: ["#00aa00", "#ffffff"], def: ["#cc2222", "#111111"], gol: "#e8b923", um: {at: h, def: a}});
  test("com a camisa 1, o calção e o meião do clube; sem eles na base, as cores da camisa", () => {
    const v = uniformes(cores("TEM", null)); expect([v.at.calcao, v.at.meia]).toEqual(["#ffffff", "#00aa00"]); expect([v.def.calcao, v.def.meia]).toEqual(["#111111", "#cc2222"]);
    // o que se desenha em cima aparece
    for (const x of Object.values(v)) { expect(distCor(x.calcao, x.lista)).toBeGreaterThan(25); expect(distCor(x.meia, x.punho)).toBeGreaterThan(25); }
  });
  test("com os meiões iguais, quem troca é o visitante, no ataque ou na defesa", () => {
    for (const fora of ["at", "def"]) { const casa = fora === "at" ? "def" : "at", v = uniformes(cores("TEM", "TRO"), fora); expect(v[casa].meia).toBe("#00aa00"); expect(distCor(v[fora].meia, "#00aa00")).toBeGreaterThan(30); }
  });
});
