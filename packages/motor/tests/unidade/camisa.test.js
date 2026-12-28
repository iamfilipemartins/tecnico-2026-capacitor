// A camisa que todas as telas usam (src/camisa.ts): o número se lê em qualquer desenho, só aparece nas costas, e a gola, as mangas e os
// punhos são os do clube
import {describe, expect, test, vi} from "vitest";
const DESENHOS = {
  LIS: {t: "l", b: "#006437", m: "#006437", g: "#ffffff"}, FIO: {t: "v", s: [["#7a1e3a", 2.1], ["#ffffff", 0.55], ["#00613c", 2.1], ["#ffffff", 0.55]], m: "#7a1e3a", g: "#ffffff"},
  ZEB: {t: "v", s: [["#000000", 1.514], ["#ffffff", 1.514]], m: "#000000", g: "#ffffff"}, PAR: {t: "v", s: [["#000000", 1.767], ["#ffffff", 1.767]], m: "#000000", g: "#ffffff"}, FRI: {t: "h", s: [["#c4122e", 2.4], ["#000000", 2.4]], g: "#000000"},
  PEI: {t: "p", b: "#ffffff", s: [["#d7141a", 1.4], ["#ffffff", 0.7], ["#000000", 1.4]], m: "#ffffff", g: "#000000"}, DIA: {t: "f", b: "#000000", k: "#ffffff", m: "#000000", g: "#ffffff"}
};
vi.mock("../../src/data/base.ts", async original => { const b = await original(); return {...b, UNIFORMES: DESENHOS, CLUBES: {...b.CLUBES, ...Object.fromEntries(Object.keys(DESENHOS).map(s => [s, {s, n: s, c1: "#111111", c2: "#d7141a"}]))}}; });
const {CORTES, camisaDeGoleiro, camisaDoClube, camisaLisa, camisaNaCena, camisaNoJogo, formasDaCamisa} = await import("../../src/camisa.ts"), {desenhoCamisa} = await import("../../src/consultas.ts"), {lum} = await import("../../src/texto.ts"), {desenhoDoNumero, larguraDe, letra} = await import("../../src/letras.ts");
const contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }, pontos = d => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [+m[1], +m[2]]);

describe("a camisa", () => {
  test("o número se lê em tudo o que passa atrás dele: na cor, com a tarja ou com o contorno", () => {
    for (const s of Object.keys(DESENHOS)) {
      const c = camisaDoClube(s), d = c.desenho, atras = c.tarja ? [c.tarja] : [...d.fundo ? [d.fundo] : [], ...d.pecas.map(p => p.cor)];
      for (const cor of atras) expect(Math.max(contraste(c.tinta, cor), c.contorno ? contraste(c.contorno, cor) : 0), `${s} ${cor}`).toBeGreaterThan(2.5);
    }
    expect(camisaDoClube("ZEB").tarja).toBe("#000000"); expect(camisaDoClube("PEI").tarja).toBe("#ffffff"); expect(camisaDoClube("FRI").tarja).toBe(null); expect(camisaDoClube("FIO")).toMatchObject({tarja: null, tinta: "#ffffff", contorno: "#111111"});
  });
  test("o número só aparece de costas, e lá não há escudo nem abertura", () => {
    for (const c of [...Object.keys(DESENHOS).map(camisaDoClube), camisaLisa("#ffffff", "#cc2222"), camisaDeGoleiro("#e8b923")]) {
      const n = desenhoDoNumero(10, 12, 12, 8.8, 8.4), frente = formasDaCamisa(c, {detalhes: true}), costas = formasDaCamisa(c, {numero: 10, detalhes: true});
      expect(frente.some(f => f.d === n)).toBe(false); expect(costas.at(-1)).toEqual({d: n, cor: c.tinta}); expect(costas.some(f => f.cor === "#f4f4f1" && f.traco)).toBe(false); expect(frente.some(f => f.cor === "#f4f4f1" && f.traco)).toBe(true);
      for (const f of [...frente, ...costas]) { expect(f.d).not.toMatch(/NaN|undefined/); expect(f.cor).toMatch(/^(#|rgba)/); }
    }
    // sem número na base (null, 0), a camisa fica de frente
    expect(formasDaCamisa(camisaDoClube("LIS"), {numero: null})).toEqual(formasDaCamisa(camisaDoClube("LIS"))); expect(formasDaCamisa(camisaDoClube("LIS"), {numero: 0})).toEqual(formasDaCamisa(camisaDoClube("LIS")));
  });
  test("a gola é uma das três, sempre a mesma no clube; mangas e punhos nas cores da base", () => {
    for (const s of Object.keys(DESENHOS)) { expect(CORTES).toContain(camisaDoClube(s).corte); expect(camisaDoClube(s)).toBe(camisaDoClube(s)); }
    const f = formasDaCamisa(camisaDoClube("LIS")); expect(f.filter(x => x.cor === "#006437").length).toBe(2); expect(f.filter(x => x.cor === "#ffffff").length).toBeGreaterThan(1); expect(new Set(["ZEB", "PAR", "PEI", "LIS", "FIO", "FRI", "DIA"].map(s => camisaDoClube(s).corte)).size).toBe(3);
  });
  test("as listras verticais ficam no meio do peito: um lado é o espelho do outro", () => {
    for (const s of ["ZEB", "PAR"]) { const p = desenhoCamisa(s).pecas, cor = x => p.findLast(q => q.x <= x && q.x + q.w > x).cor; for (let x = 0.3; x < 5.2; x += 0.35) expect(cor(12 - x), `${s} ${x}`).toBe(cor(12 + x)); }
  });
  test("na partida e nas cenas: a camisa 1, a trocada (lisa) e a do goleiro", () => {
    expect(camisaNoJogo("ZEB")).toBe(camisaDoClube("ZEB")); expect(camisaNoJogo("ZEB", {um: true, corpo: "#1", mangas: "#2"})).toBe(camisaDoClube("ZEB")); expect(camisaNoJogo("ZEB", {um: false, corpo: "#ffffff", mangas: "#cc2222"})).toBe(camisaLisa("#ffffff", "#cc2222"));
    const c = {at: ["#111111", "#ffffff"], def: ["#ffffff", "#cc2222"], gol: "#e8b923", um: {at: "ZEB", def: null}}; expect([camisaNaCena(c, "at"), camisaNaCena(c, "def"), camisaNaCena(c, "gol")]).toEqual([camisaDoClube("ZEB"), camisaLisa("#ffffff", "#cc2222"), camisaDeGoleiro("#e8b923")]);
  });
});
test("o número cabe na caixa e fica no meio dela, de 1 a 99", () => {
  for (let n = 1; n < 100; n++) { const p = pontos(desenhoDoNumero(n, 12, 12, 8.8, 8.4)), xs = p.map(a => a[0]), ys = p.map(a => a[1]); expect(p.every(a => a.every(Number.isFinite))).toBe(true); expect(Math.min(...xs)).toBeGreaterThan(7.75); expect(Math.max(...xs)).toBeLessThan(16.25); expect(Math.min(...ys)).toBeCloseTo(7.6, 1); expect(Math.max(...ys)).toBeCloseTo(16.4, 1); }
  // toda letra dos nomes tem o seu desenho, com os acentos
  for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") { expect(letra(c).formas.length, c).toBeGreaterThan(0); if (c !== "-") expect(letra(c), c).not.toEqual(letra("-")); }
  for (const c of "ÁÀÂÃÉÊÍÓÔÕÚÜÇÑ") expect(letra(c).acentos.length, c).toBeGreaterThan(0); expect(larguraDe([..."NEYMAR"])).toBeGreaterThan(3);
});
