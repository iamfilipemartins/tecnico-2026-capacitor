// As câmeras do replay do gol (src/angulos.ts): cada tipo de gol tem a dele, e em todas a bola aparece na tela do chute até a rede, sem trancos.
// E a medida do chute, que sai do próprio roteiro.
import {PerspectiveCamera, Vector3} from "three";
import {beforeAll, expect, test} from "vitest";
import {finalizacao, frasesComJogada, montarCena, trechoDoGol} from "@jogo/motor/replay";
import {angulo, anguloDe} from "../src/angulos.ts";
import {criarLance} from "../src/lance.ts";

const gols = [], v = new Vector3(), cam = new PerspectiveCamera(30, 1, 1, 500), FPS = 60;
beforeAll(() => {
  for (const [i, {jogada}] of frasesComJogada().entries()) { const rot = {...montarCena(jogada, i + 3, true), i: 0, l: i % 2 ? "h" : "a"}, p = criarLance(rot, false, () => 1); while (!p.prepara(50)); const {t, metros, kmh} = finalizacao(rot); gols.push({rot, p, jogada, qual: anguloDe(rot), metros, kmh, chute: t * rot.dur / 1000}); }
});
const de = q => gols.filter(g => g.qual === q);

test("de lado, o que atravessa a área; de trás de quem chuta, a falta e o chute de longe; de trás do gol, o resto", () => {
  for (const g of gols) {
    if (/^cruz:|x:cab|x:emp/.test(g.jogada)) expect(g.qual, g.jogada).toBe("lado"); else if (/^fal:/.test(g.jogada)) expect(g.qual, g.jogada).toBe("atras"); else if (/^pen/.test(g.jogada)) expect(g.qual, g.jogada).toBe("gol");
    if (g.qual === "gol") expect(g.metros, g.jogada).toBeLessThan(16);
  }
  for (const q of ["lado", "atras", "gol"]) expect(de(q).length, q).toBeGreaterThan(gols.length * 0.12);
});
test.each([["na web", 106 / 70], ["num celular em pé", 1.35], ["numa tela larga", 1.8]])("%s, a bola está na tela do chute até a rede, e a câmera não dá trancos", (_, proporcao) => {
  for (const {rot, p, jogada, chute, qual} of gols) {
    const em = angulo(rot, p, proporcao), t = trechoDoGol(rot), S = rot.dur / 1000; let fora = 0, n = 0, d0 = null, w0 = null, gira = 0, tranco = 0;
    for (let ms = 0; ms <= t.dur; ms += 1000 / FPS) {
      const s = t.em(ms) * S, o = em(s), b = p.noGol(s); cam.fov = o.graus; cam.aspect = proporcao; cam.updateProjectionMatrix(); cam.position.set(...o.de); cam.lookAt(...o.mira); cam.updateMatrixWorld(); v.set(...b).project(cam);
      if (s >= chute) { n++; if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) fora++; }
      const d = cam.getWorldDirection(new Vector3()); if (d0) { const w = d.angleTo(d0) * 180 / Math.PI * FPS; gira = Math.max(gira, w); if (w0 != null) tranco = Math.max(tranco, Math.abs(w - w0)); w0 = w; } d0 = d;
      expect(o.graus).toBeGreaterThan(12); expect(o.graus).toBeLessThan(45); expect(o.de[1]).toBeGreaterThan(3);
    }
    expect(n, jogada).toBeGreaterThan(10); expect(fora / n, `${jogada} (${qual})`).toBeLessThan(0.02); expect(gira, `giro ${jogada}`).toBeLessThan(45); expect(tranco, `tranco ${jogada}`).toBeLessThan(6);
  }
});
test("a medida do chute é a de um chute de verdade", () => {
  for (const {jogada, metros, kmh} of gols) {
    expect(metros, jogada).toBeGreaterThan(3); expect(metros, jogada).toBeLessThan(40); if (/^pen/.test(jogada)) expect(metros).toBeCloseTo(11, 0);
    if (/x:(cab|peixe|emp)/.test(jogada)) expect(kmh, jogada).toBe(null); if (kmh != null) { expect(kmh, jogada).toBeGreaterThan(40); expect(kmh, jogada).toBeLessThan(125); }
  }
  const media = f => { const l = gols.filter(g => g.jogada.includes(f)).map(g => g.kmh); return l.reduce((a, b) => a + b, 0) / l.length; }; expect(media("x:bomba")).toBeGreaterThan(media("x:col") + 20);
});
