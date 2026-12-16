// Comandos do jogador (src/comandos.ts): fazem o mesmo que os tratadores de clique da interface web faziam antes de
// passarem para o motor. O botão principal é comparado, passo a passo ao longo de uma temporada e da virada, com uma cópia
// do código antigo de apps/web/src/ui/acoes.js, a partir do mesmo jogo e da mesma sorte.
import {beforeAll, describe, expect, test} from "vitest";
import {motorNovo, passo} from "../motor.js";

let M, C, EM, L;
beforeAll(async () => {
  M = await motorNovo();
  C = await import("../../src/comandos.ts");
  L = await import("../../src/engine/lances.ts");
  ({EM} = await import("../../src/estado.ts"));
});

// o botão "Jogar" fora de partida, como era em acoes.js (só a parte que mexe no jogo)
function botaoAntigo(G) {
  if (G.modo === "jogo" && !(G.fase === "playoff" && !M.envolvidoPlayoff(G) && G.po.perna === 1)) { G.modo = "prep"; G.aviso = ""; return; }
  const jogavel = G.fase === "liga" || G.fase === "playoff" || G.fase === "final";
  G.aviso = "";
  if (jogavel) {
    if (G.fase === "playoff" && !M.envolvidoPlayoff(G) && G.po.perna === 0) G.ult = null;
    if (G.fase === "final") M.iniciarCopa(G);
    else if (G.fase === "liga") { if (M.copaPendente(G) && !M.naCopa(G)) M.jogarCopa(G); if (M.copaPendente(G)) M.iniciarCopa(G); else M.iniciarRodada(G); } else M.iniciarPerna(G);
    G.modo = "jogo"; return;
  }
  if (G.fase === "mercado") { if (G.merc.dia < G.merc.dias) M.avancarDia(G); else M.iniciarTemporada(G); }
  else M.entressafra(G);
  G.esc = G.esc.filter(id => M.disp(G.P[id]));
  if (G.esc.length < 11) G.esc = M.escalarAuto(G, G.clube, G.form, G.esc);
}

// roda a ação numa cópia do jogo (como o jogo aberto), com a sorte e o estado do motor de antes; devolve o resultado
function rodar(G0, em0, semente, acao) {
  const G = structuredClone(G0);
  Object.assign(EM, em0); M.G = G; globalThis.reiniciarSorte(semente);
  acao(G);
  return JSON.stringify({G, EM});
}

describe("botão principal", () => {
  test("igual ao código antigo ao longo de uma temporada e da virada", () => {
    globalThis.reiniciarSorte(7);
    const G = M.novoJogo(M.BASE, "TEM", false); M.G = G;
    const vistos = new Set();
    let n = 0, temporadas = 0;
    while (temporadas < 2 && n++ < 400) {
      // compara em todo passo fora do campeonato e em parte das rodadas (também com a rodada acabada, modo "jogo")
      if (G.fase !== "liga" || n % 6 === 0) for (const modo of [undefined, "jogo"]) {
        const G0 = {...G, modo}, em0 = {...EM}, s = 1000 + n;
        expect(rodar(G0, em0, s, C.proximoPasso), `passo ${n} (${G.fase}, ${modo})`).toBe(rodar(G0, em0, s, botaoAntigo));
        Object.assign(EM, em0); M.G = G;
        vistos.add(G.fase);
      }
      const antes = G.temp;
      globalThis.reiniciarSorte(n);
      passo(M, G);
      if (G.temp !== antes) temporadas++;
      if (G.fase === "liga" && temporadas === 1 && G.rod > 0) break;  // a segunda temporada já começou
    }
    for (const f of ["liga", "playoff", "final", "fim", "mercado"]) expect(vistos.has(f), f).toBe(true);
  });
  test("devolve o que fez", () => {
    globalThis.reiniciarSorte(3);
    const G = M.novoJogo(M.BASE, "TEM", false); M.G = G;
    expect(C.proximoPasso(G)).toBe("jogo");
    expect(G.partida).toBeTruthy();
    M.rodarAte(G, 90, false); M.concluirRodada(G);
    expect(C.proximoPasso(G)).toBe("preparacao");
    expect(G.modo).toBe("prep");
  });
});

// o fim dos jogos do dia, como era em apitoFinal (apps/web/src/ui/vivo.js), sem a narração
function fimAntigo(G) {
  M.rodarAte(G, 90, false);
  const P0 = M.minhaPartida(G);
  if (G.partida.tipo === "copa" && P0 && M.empateCopa(P0) && !P0.pen) P0.pen = L.penaltis(G, P0);
  if (G.partida.tipo === "liga") M.concluirRodada(G); else if (G.partida.tipo === "copa") M.concluirCopa(G, true); else M.concluirPerna(G, !M.envolvidoPlayoff(G));
  if (G.completou) G.aviso = `Faltavam jogadores disponíveis na sua escalação; completei com ${G.completou}.`;
  G.esc = G.esc.filter(id => M.disp(G.P[id]));
  if (G.esc.length < 11) G.esc = M.escalarAuto(G, G.clube, G.form, G.esc);
}
const fimNovo = G => { C.simularAteOFim(G); C.decidirPenaltis(G); C.fecharJogos(G); };

describe("fim dos jogos do dia", () => {
  test("igual ao apito final antigo em todos os jogos de uma temporada", () => {
    // um clube que joga a Copa e pode ir aos pênaltis; os jogos começam pelo botão principal
    globalThis.reiniciarSorte(21);
    const G = M.novoJogo(M.BASE, "TEM", false); M.G = G;
    const tipos = new Set();
    let n = 0;
    while (n++ < 300) {
      const antes = G.temp;
      if (C.proximoPasso(G) === "jogo") {
        const G0 = structuredClone(G), em0 = {...EM}, s = 5000 + n;
        expect(rodar(G0, em0, s, fimNovo), `jogo ${n} (${G.partida.tipo})`).toBe(rodar(G0, em0, s, fimAntigo));
        Object.assign(EM, em0); M.G = G;
        tipos.add(G.partida.tipo);
        globalThis.reiniciarSorte(n); fimNovo(G);
      }
      if (G.temp !== antes) break;
    }
    for (const t of ["liga", "copa", "playoff"]) expect(tipos.has(t), t).toBe(true);
  });
  test("decide nos pênaltis o seu jogo da Copa empatado", () => {
    globalThis.reiniciarSorte(4);
    const G = M.novoJogo(M.BASE, "TEM", false); M.G = G;
    for (let n = 0; n < 300 && !(G.partida?.tipo === "copa" && M.minhaPartida(G)); n++) { C.proximoPasso(G); if (G.partida?.tipo !== "copa" || !M.minhaPartida(G)) { if (G.partida) fimNovo(G); } }
    const P = M.minhaPartida(G);
    expect(P).toBeTruthy();
    C.simularAteOFim(G);
    P.gh = P.ga = 1; delete P.pi; delete P.p0; delete P.pen;  // força o empate (jogo único)
    expect(C.decidirPenaltis(G)).toBe(P);
    expect(P.pen.v).toMatch(/^[ha]$/);
  });
});

describe("escalação", () => {
  let G;
  beforeAll(() => { globalThis.reiniciarSorte(11); G = M.novoJogo(M.BASE, "TEM", false); M.G = G; });
  const ids = s => G.P.filter(p => p.c === G.clube && p.s === s).map(p => p.id);
  test("tirar e pôr um titular desliga a escalação automática", () => {
    const id = G.esc[3];
    expect(C.alternarEscalado(G, id)).toBeNull();
    expect(G.esc).not.toContain(id);
    expect(G.autoEsc).toBe(false);
    expect(C.alternarEscalado(G, id)).toBeNull();
    expect(G.esc).toContain(id);
  });
  test("as vagas que sobram têm de dar para o mínimo", () => {
    // 10 sem goleiro (3 defensores, 2 meias e o resto atacantes): o 11º tem de ser goleiro
    const A = ids("A"), M2 = ids("M").slice(0, 2 + Math.max(0, 5 - A.length));
    G.esc = [...ids("D").slice(0, 3), ...M2, ...A].slice(0, 10);
    expect(G.esc).toHaveLength(10);
    expect(G.esc.some(id => G.P[id].s === "G")).toBe(false);
    const outro = ids("D")[3];
    const r = C.alternarEscalado(G, outro);
    expect(r).toMatch(/^Antes, escolha 1 goleiro/);
    expect(G.esc).not.toContain(outro);
    expect(C.alternarEscalado(G, ids("G")[0])).toBeNull();
    expect(G.esc).toHaveLength(11);
  });
  test("o que falta, por extenso", () => {
    expect(C.faltaTxt(G, [])).toBe("1 goleiro, 3 defensores e 2 meio-campistas");
    expect(C.faltamQtd(G, [])).toBe(6);
    expect(C.faltaTxt(G, [ids("G")[0], ...ids("D").slice(0, 3), ...ids("M").slice(0, 2)])).toBe("");
  });
  test("formação refaz a escalação; automática volta a escalar", () => {
    C.mudarFormacao(G, "4-3-3");
    expect(G.form).toBe("4-3-3");
    expect(G.esc).toEqual(M.escalarAuto(G, G.clube, "4-3-3"));
    C.alternarAutoEscalacao(G); expect(G.autoEsc).toBe(true);
    C.alternarAutoEscalacao(G); expect(G.autoEsc).toBe(false);
  });
  test("ordem dos pênaltis: o jogador sai da vez antiga", () => {
    G.cob = {pen: null, fal: null};
    C.ordemPenaltis(G, 0, 5); C.ordemPenaltis(G, 2, 5);
    expect(G.cob.ord).toEqual([null, null, 5, null, null]);
    C.escolherCobrador(G, "pen", 7);
    expect(G.cob.pen).toBe(7);
  });
  test("velocidade: 1x, 2x, 4x e volta", () => {
    delete G.vel;
    expect([C.proximaVelocidade(G), C.proximaVelocidade(G), C.proximaVelocidade(G)]).toEqual([2, 4, 1]);
  });
});

describe("carreira", () => {
  test("carreira nova começa na preparação, com o aviso", () => {
    globalThis.reiniciarSorte(5);
    const G = C.novaCarreira(M.BASE, "TEM", false);
    expect(G.clube).toBe("TEM");
    expect(G.modo).toBe("prep");
    expect(G.aviso).toMatch(/^Monte o time/);
  });
  test("só assume clube que convidou", () => {
    globalThis.reiniciarSorte(5);
    const G = M.novoJogo(M.BASE, "TEM", false); M.G = G;
    const outro = G.div.A.find(s => s !== "TEM");
    expect(C.assumirClube(G, outro)).toBe(false);
    expect(G.clube).toBe("TEM");
  });
});
