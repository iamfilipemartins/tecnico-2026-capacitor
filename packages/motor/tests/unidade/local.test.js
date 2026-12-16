// Jogo aberto no armazém do aparelho (src/save/local.ts) e textos do painel (src/painel.ts)
import {beforeAll, describe, expect, test} from "vitest";
import {motorNovo, passo} from "../motor.js";

let M, L, Pn, C;
beforeAll(async () => {
  M = await motorNovo();
  L = await import("../../src/save/local.ts");
  Pn = await import("../../src/painel.ts");
  C = await import("../../src/comandos.ts");
});
const armazem = () => { const m = new Map(); return {m, getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)}; };

describe("jogo aberto no armazém", () => {
  test("salva e abre o mesmo jogo, nas chaves de sempre", () => {
    globalThis.reiniciarSorte(5);
    const G = M.novoJogo(M.BASE, "TEM", false); M.G = G;
    for (let n = 0; n < 4; n++) passo(M, G);
    const a = armazem();
    L.salvarLocal(a, G, M.BASE);
    expect([...a.m.keys()].sort()).toEqual([L.chave("base"), L.chave("jog"), L.chave("meta")]);
    expect(L.chave("meta")).toMatch(/-meta$/);
    expect(a.m.get(L.chave("base"))).toBe("");
    const r = L.carregarLocal(a, M.BASE);
    expect(r.base).toBe(M.BASE);
    expect(M.compactar(r.g)).toEqual(M.compactar(G));  // o mesmo jogo (descompactar completa campos vazios)
    L.apagarLocal(a);
    expect(L.carregarLocal(a, M.BASE)).toBeNull();
  });
  test("sem jogo ou com lixo, devolve null", () => {
    const a = armazem();
    expect(L.carregarLocal(a, M.BASE)).toBeNull();
    a.setItem(L.chave("meta"), "{x"); a.setItem(L.chave("jog"), "y");
    expect(L.carregarLocal(a, M.BASE)).toBeNull();
  });
  test("a base em texto volta igual", () => {
    const b = M.BASE.slice(0, 50);
    expect(L.lerBaseSalva(L.baseTxt(b))).toEqual(b.map(p => ({...p, hab: [...new Set(p.hab)]})));
  });
});

describe("painel", () => {
  test("cabeçalho e botão ao longo da primeira rodada", () => {
    globalThis.reiniciarSorte(9);
    const G = M.novoJogo(M.BASE, "TEM", false); M.G = G;
    expect(Pn.textoBotao(G)).toBe("Jogar rodada 1");
    expect(Pn.linhasPainel(G)).toEqual([`Temporada ${G.temp}`, expect.stringMatching(/^Série [AB] · caixa de R\$ /), "Rodada 1 de 38"]);
    expect(C.proximoPasso(G)).toBe("jogo");
    C.simularAteOFim(G); C.decidirPenaltis(G); C.fecharJogos(G);
    expect(Pn.textoBotao(G)).toBe("Siga para a próxima rodada");
    expect(Pn.linhasPainel(G)[2]).toBe("Rodada 1 encerrada");
    expect(Pn.linhasPainel(G)[3]).toMatch(/^\d+º lugar com \d+ pontos?$/);
    expect(C.proximoPasso(G)).toBe("preparacao");
    expect(Pn.textoBotao(G)).toBe("Jogar rodada 2");
  });
});
