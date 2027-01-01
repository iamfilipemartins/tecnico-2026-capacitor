// Os sons da partida: os que são criados (sons.ts: sem estourar, sem estalo no começo, no fim e na emenda da torcida, sempre os mesmos, e
// iguais aos arquivos do app) e o que toca em cada momento (trilha.ts: cada coisa uma vez, na hora, e mais alto para a torcida da casa).
// E os barulhos que o campinho anota, que batem com o que aconteceu nele e não mudam nada.
import {aSorte} from "./sorte.js";  // a sorte que se repete, antes do motor
import fs from "node:fs";
import path from "node:path";
import {beforeAll, describe, expect, test, vi} from "vitest";
import {APITA, apitos, cabe, cheio, daCena, doCampo, doCaso, doPasso, eraDe, fundo, fundoDaCena, trilhaDaCena} from "../src/trilha.ts";
import {DURA, SONS, TAXA, VOLTA, criarSom, emWav, somDe} from "../src/sons.ts";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const CASA = {pub: 40000, cap: 40000}, nomes = l => l.map(x => x.som);
describe("os sons", () => {
  const S = {}; beforeAll(() => { for (const n of SONS) S[n] = somDe(n); });
  const maior = (x, de = 0, ate = x.length) => { let m = 0; for (let i = de; i < ate; i++) m = Math.max(m, Math.abs(x[i])); return m; };
  test("nenhum estoura, todos têm volume, e a duração é a anotada", () => {
    for (const n of SONS) { expect(maior(S[n]), n).toBeLessThanOrEqual(0.9); expect(maior(S[n]), n).toBeGreaterThan(0.8); expect(Math.abs(S[n].length / TAXA * 1000 - DURA[n]), n).toBeLessThan(1); let s = 0; for (const v of S[n]) s += v; expect(Math.abs(s / S[n].length), n).toBeLessThan(0.01); }
  });
  test("acabam no silêncio (e, menos as batidas, começam nele), e a volta da torcida não tem emenda", () => {
    for (const n of SONS) if (n !== "torcida") { if (!["toque", "chute", "luva", "trave"].includes(n)) expect(Math.abs(S[n][0]), n).toBeLessThan(0.05); expect(maior(S[n], S[n].length - 20), n).toBeLessThan(0.02); }
    // na emenda, o salto de uma amostra para a outra é como os do meio
    const x = S.torcida, pulos = Array.from({length: x.length - 1}, (_, i) => Math.abs(x[i + 1] - x[i])).sort((a, b) => a - b); expect(x.length).toBe(VOLTA * TAXA); expect(Math.abs(x[0] - x.at(-1))).toBeLessThan(pulos[Math.floor(pulos.length * 0.999)]);
    // e o volume dela não muda de repente perto da emenda
    const n = (de, ate) => { let s = 0; for (let i = de; i < ate; i++) s += x[i] * x[i]; return Math.sqrt(s / (ate - de)); }, m = TAXA / 2; expect(n(0, m) / n(x.length - m, x.length)).toBeGreaterThan(0.6); expect(n(0, m) / n(x.length - m, x.length)).toBeLessThan(1.6);
  });
  test("são sempre os mesmos, sem gastar o acaso do jogo, e saem aos pedaços", () => {
    const antes = Math.random; Math.random = () => { throw new Error("o som não pode sortear"); }; let vezes = 0;
    try { const g = criarSom("uuh"); let r; do { r = g.next(); vezes++; } while (!r.done); expect(r.value).toEqual(S.uuh); } finally { Math.random = antes; }
    expect(vezes).toBeGreaterThan(10);
  });
  test("os arquivos do app são estes (se não, node apps/mobile/scripts/sons.mjs)", () => {
    for (const n of SONS) {
      const arq = fs.readFileSync(path.join(import.meta.dirname, `../../../apps/mobile/assets/som/${n}.wav`)), novo = Buffer.from(emWav(S[n])); expect(arq.length, n).toBe(novo.length); expect(arq.subarray(0, 44).equals(novo.subarray(0, 44)), n).toBe(true);
      let dif = 0; for (let i = 44; i < arq.length; i += 2) dif = Math.max(dif, Math.abs(arq.readInt16LE(i) - novo.readInt16LE(i))); expect(dif, n).toBeLessThanOrEqual(2);
    }
  });
});

describe("o que toca", () => {
  const rot = (extra = {}) => ({l: "h", jogada: "cruza", toques: [0.1, 0.3, 0.5], tGol: 0.7, ...extra});
  test("a torcida: mais alta com o estádio cheio e com o ataque perto do gol, e sempre longe de cobrir o resto", () => {
    expect(cheio({pub: 20000, cap: 40000})).toBe(0.5); expect(cheio({pu: 40000, cp: 40000})).toBe(1); expect(cheio({})).toBe(0.55);
    expect(fundo(CASA, 0)).toBeGreaterThan(fundo({pub: 8000, cap: 40000}, 0)); expect(fundo(CASA, 1)).toBeGreaterThan(fundo(CASA, 0) * 1.5); expect(fundo(CASA, 1)).toBeLessThan(0.45);
    expect(fundoDaCena(CASA, rot(), 0.6)).toBeGreaterThan(fundoDaCena(CASA, rot(), 0.1));
  });
  test("numa cena: cada toque, o chute no último, e o desfecho", () => {
    const l = daCena(CASA, rot()); expect(nomes(l)).toEqual(["toque", "toque", "chute", "gol"]); expect(l.map(x => x.t)).toEqual([0.1, 0.3, 0.5, 0.7]);
    expect(nomes(daCena(CASA, rot({fim: "def"})))).toEqual(["toque", "toque", "chute", "luva", "uuh"]); expect(nomes(daCena(CASA, rot({fim: "trave"})))).toEqual(["toque", "toque", "chute", "trave", "uuh"]);
    expect(nomes(daCena(CASA, rot({fim: "fora"})))).toEqual(["toque", "toque", "chute", "uuh"]); expect(nomes(daCena(CASA, rot({jogada: "pen", toques: [0.4]})))).toEqual(["apito", "chute", "gol"]);
  });
  test("o gol do visitante é bem mais baixo; no campo neutro, os dois são iguais", () => {
    const gol = (P, l) => daCena(P, rot({l})).at(-1).vol; expect(gol(CASA, "a")).toBeLessThan(gol(CASA, "h") * 0.45); expect(gol({...CASA, neutro: 1}, "a")).toBe(gol({...CASA, neutro: 1}, "h"));
  });
  test("a trilha toca cada som uma vez, na hora, mesmo com quadros grandes; e quem chega no meio não ouve o começo", () => {
    const saiu = [], t = trilhaDaCena(CASA, rot(), l => saiu.push(nomes(l))); for (const x of [0, 0.05, 0.12, 0.12, 0.2, 0.55, 0.69]) t.ate(x); expect(saiu).toEqual([["toque"], ["toque", "chute"]]); t.ate(1); t.ate(1); t.pula(); expect(saiu).toEqual([["toque"], ["toque", "chute"], ["gol"]]);
    const tarde = []; trilhaDaCena(CASA, rot(), l => tarde.push(...nomes(l)), 0.4).ate(1); expect(tarde).toEqual(["chute", "gol"]);
  });
  test("a cena pulada: do gol que ninguém viu ainda se ouve a torcida; da chance perdida, nada", () => {
    const pula = r => { const saiu = [], t = trilhaDaCena(CASA, r, l => saiu.push(...nomes(l))); t.ate(0.2); t.pula(); t.ate(1); return saiu; }; expect(pula(rot())).toEqual(["toque", "gol"]); expect(pula(rot({fim: "fora"}))).toEqual(["toque"]);
  });
  test("em 4x ficam só o apito e o gol", () => {
    const l = [...APITA, ...daCena(CASA, rot({fim: "trave"})), ...daCena(CASA, rot())]; expect(nomes(cabe({vel: 4}, l))).toEqual(["apitao", "gol"]); expect(cabe({vel: 2}, l)).toHaveLength(l.length); expect(cabe({}, l)).toHaveLength(l.length);
  });
  test("os apitos: dois no intervalo, três no fim, o último comprido, um depois do outro", () => {
    expect(nomes(apitos(2))).toEqual(["apito", "apitao"]); expect(nomes(apitos(3))).toEqual(["apito", "apito", "apitao"]); expect(apitos(3).map(x => x.em)).toEqual([0, 520, 1040]);
    expect(nomes(doCaso({tipo: "am"}))).toEqual(["apitao"]);
  });
});

describe("numa partida de verdade", () => {
  let A, C, campoDe;
  beforeAll(async () => { A = await import("@jogo/motor/aovivo"); C = await import("@jogo/motor/comandos"); const [{criarCampo}, {opcoesDoCampo}, {quadrosDaCena}] = [await import("../src/campo.ts"), await import("../src/opcoes.ts"), await import("@jogo/motor/campo")]; campoDe = {criarCampo, opcoesDoCampo, quadrosDaCena}; });
  const carreira = async semente => { const {setG} = await import("@jogo/motor/estado"), {BASE} = await import("@jogo/motor/estado"), {minhaPartida} = await import("@jogo/motor/engine/rodada"); aSorte(semente); const G = C.novaCarreira(BASE, "TEM", false); setG(G); return {G, minhaPartida}; };
  test("o relógio: o intervalo, o fim e cada gol sem cena soam uma vez; o gol com cena é dela", async () => {
    const {G, minhaPartida} = await carreira(11); let jogos = 0; const vistos = {intervalo: 0, fim: 0, gols: 0, comCena: 0};
    for (const rep of [0, 1]) for (let n = 0; n < 5;) {
      if (C.proximoPasso(G) !== "jogo") continue; const vv = Object.assign(A.novoAoVivo(), {semReplay: !rep}); if (!minhaPartida(G)) { A.pularParaOFim(G, vv); continue; }
      n++; jogos++; A.iniciarAoVivo(vv); const P = minhaPartida(G); let t = 0, fim = false;
      while (G.partida && !fim) {
        t += 700; const era = eraDe(P), gols = P.gh + P.ga, r = A.passo(G, vv, t), l = nomes(doPasso(G, vv, P, era, r)); fim = r.o === "fim";
        if (fim) { expect(l).toEqual(["apito", "apito", "apitao"]); vistos.fim++; } else if (r.o === "intervalo") { expect(l).toEqual(["apito", "apitao"]); vistos.intervalo++; }
        else if (r.o !== "cobranca") { const deu = P.gh + P.ga > gols && r.gol, cena = !!vv.gol?.rep; expect(l.filter(s => s === "gol")).toHaveLength(deu && !cena ? 1 : 0); if (deu) { vistos.gols++; if (cena) vistos.comCena++; } }
        if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } if (vv.gol) A.pularFesta(vv, t);
      }
    }
    expect(vistos.fim).toBe(jogos); expect(vistos.intervalo).toBe(jogos); expect(vistos.gols).toBeGreaterThan(8); expect(vistos.comCena).toBeGreaterThan(1); expect(vistos.comCena).toBeLessThan(vistos.gols);
  }, 60000);
  test("os barulhos do campinho: cada chute e cada defesa uma vez, toques no ritmo do jogo, e os movimentos são os mesmos se ninguém ouve", async () => {
    const {criarCampo, opcoesDoCampo, quadrosDaCena} = campoDe, joga = async ouve => {
      const {G, minhaPartida} = await carreira(5); while (C.proximoPasso(G) !== "jogo" || !minhaPartida(G)) if (G.partida) A.pularParaOFim(G, A.novoAoVivo());
      const vv = Object.assign(A.novoAoVivo(), {semReplay: true}), P = minhaPartida(G), campo = criarCampo(opcoesDoCampo(G, P, {proporcao: 1.5, sombra: 64, todos: true, numero: () => 9})), RITMO = A.ritmoDoCampo({}); A.iniciarAoVivo(vv); let era = null, vista = "", t = 0, rastro = 0, quadros = 0; const ouvidos = [];
      for (let k = 0; k < 4200; k++) {
        if (k % 36 === 0) { t += 600; A.passo(G, vv, t); if (vv.pausa) { A.continuar(G, vv); if (vv.pausa) { vv.pausa = null; P.pend.length = 0; } } if (vv.gol) A.pularFesta(vv, t); if (!G.partida) break; }
        const chave = G.partida.min + "|" + P.ev.length; if (chave !== vista) { for (const x of quadrosDaCena(G, P, G.partida.min, era, false)) { era = x.q.lance; campo.jogada(x.q, x.corte); } vista = chave; }
        campo.passo(RITMO / 60); quadros++; if (ouve) ouvidos.push(...campo.ouvir()); const {x, y, z} = campo.jogo.bola; rastro = (rastro * 31 + Math.round((x * 7 + y * 13 + z * 3) * 1000)) % 1000000007;
      }
      const {contas} = campo.jogo, r = {rastro, quadros, contas: {...contas}, ouvidos}; campo.livrar(); return r;
    };
    const a = await joga(true), b = await joga(false); expect(a.rastro).toBe(b.rastro);
    const n = tipo => a.ouvidos.filter(x => x.tipo === tipo).length, seg = a.quadros / 60; expect(n("chute")).toBe(a.contas.chutes); expect(n("chute")).toBeGreaterThan(0);
    expect(n("toque") / seg).toBeGreaterThan(0.25); expect(n("toque") / seg).toBeLessThan(4);
    for (const [i, x] of a.ouvidos.entries()) { expect(x.forca).toBeGreaterThanOrEqual(0); expect(x.forca).toBeLessThanOrEqual(1); const s = doCampo(CASA, x, i); expect(SONS).toContain(s.som); expect(s.vol).toBeGreaterThan(0.05); expect(s.vol).toBeLessThan(0.65); }
  }, 60000);
});
