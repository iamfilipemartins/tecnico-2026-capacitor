// A partida ao vivo do motor (src/aovivo.ts) do jeito que uma tela usa: um relógio próprio chama passo() de msPorMinuto em
// msPorMinuto e reage ao que ele devolve. Aqui o relógio é um número (rel.t, em ms). Lesões, expulsões e gols são ligados e
// desligados pelas constantes do motor (MOT) para cada situação aparecer.
import {afterAll, beforeAll, describe, expect, test} from "vitest";
import {motorNovo} from "../motor.js";

let M, A, N, C, R, MOT, expulsar;
const MOT0 = {}, G0 = {};
beforeAll(async () => {
  M = await motorNovo();
  A = await import("../../src/aovivo.ts");
  N = await import("../../src/narrador.ts");
  C = await import("../../src/comandos.ts");
  R = await import("../../src/engine/rodada.ts");
  ({MOT} = await import("../../src/engine/nucleo.ts"));
  ({expulsar} = await import("../../src/engine/goleiro.ts"));
  Object.assign(MOT0, MOT);
});
afterAll(() => Object.assign(MOT, MOT0));

// jogo novo no clube (o começo de cada clube é feito uma vez), com a sorte da semente e as constantes do motor multiplicadas
function jogoNovo(semente, clube = "TEM", mais = {}) {
  Object.assign(MOT, MOT0); for (const [k, f] of Object.entries(mais)) MOT[k] *= f;
  if (!G0[clube]) { globalThis.reiniciarSorte(1); G0[clube] = C.novaCarreira(M.BASE, clube, false); }
  globalThis.reiniciarSorte(semente);
  const G = structuredClone(G0[clube]); M.G = G;
  return G;
}
// o botão Jogar: começam os jogos da rodada e o relógio da tela
function comecar(G) {
  expect(C.proximoPasso(G)).toBe("jogo");
  const vv = A.novoAoVivo();
  expect(vv.pausa).toBe("retomar");
  A.iniciarAoVivo(vv);
  return vv;
}
// um disparo do relógio da tela
const bate = (G, vv, rel) => { rel.t += A.msPorMinuto(G); return A.passo(G, vv, rel.t); };
// o relógio anda até cond (com o jogo parado no intervalo, o técnico continua)
function ate(G, vv, rel, cond) {
  for (let n = 0; n < 2000; n++) {
    const r = bate(G, vv, rel);
    if (cond(r)) return r;
    if (r.o === "intervalo") expect(A.continuar(G, vv)).toBe(true);
    if (!G.partida) return r;
  }
  throw new Error("o relógio não chegou lá");
}
// o minuto e o tipo do último comentário registrado
const ultimaNarr = P => P.narr.at(-1).slice(0, 2);

describe("partida ao vivo (aovivo.ts)", () => {
  test("a cena que espera pelo aparelho segue de onde estava, e a comemoração acaba mais tarde", () => {
    const rep = {rot: {}, t0: 1000, dur: 4000}, vv = {...A.novoAoVivo(), gol: {ate: 5150, l: "h", rep}};
    expect(A.tempoDaCena(rep, 1500)).toBe(500);
    // o preparo levou 900 ms: a cena continua no começo
    A.atrasarFesta(vv, rep, 900, 1900);
    expect(A.tempoDaCena(rep, 1900)).toBe(0); expect(A.tempoDaCena(rep, 2900)).toBe(1000);
    expect(A.festa(vv, 6000)).toBe(vv.gol); expect(A.festa(vv, 6050)).toBeNull();
    // o que se reservou a mais volta
    A.atrasarFesta(vv, rep, 2500, 2900); A.atrasarFesta(vv, rep, -2300, 3100); expect(vv.gol.ate).toBe(6250); expect(A.tempoDaCena(rep, 3100)).toBe(1000);
    // outra cena, ou a cena já pulada: nada
    A.atrasarFesta(vv, {...rep}, 900, 3100); expect(vv.gol.ate).toBe(6250);
    A.pularFesta(vv, 3200); A.atrasarFesta(vv, rep, 900, 3300); expect(A.festa(vv, 3300)).toBeNull();
    expect(A.tempoDaCena(rep, 99999)).toBe(4000); expect(A.tempoDaCena(rep, 0)).toBe(0);
  });
  test("minuto a minuto: salva de 10 em 10, para no intervalo e apita aos 90'", () => {
    const G = jogoNovo(11, "TEM", {lesao: 0, vermelho: 0, segundo: 0}), vv = comecar(G), rel = {t: 0}, P = R.minhaPartida(G);
    expect(A.msPorMinuto(G)).toBe(A.MIN_MS);
    let min = 0, gols = 0;
    for (let n = 0; G.partida && n < 2000; n++) {
      const antes = G.partida.min, emFesta = !!A.festa(vv, rel.t + A.msPorMinuto(G));
      const r = bate(G, vv, rel);
      if (emFesta || r.o === "nada") { expect(r.o).toBe("nada"); expect(G.partida.min).toBe(antes); continue; }  // a comemoração segura o relógio
      if (r.o === "fim") { if (antes === 89) min++; else expect(antes).toBe(90); break; }  // gol aos 90': o apito espera a festa
      if (r.o === "intervalo" && G.partida.min === antes) { expect(antes).toBe(45); expect(A.continuar(G, vv)).toBe(true); continue; }  // gol aos 45': depois da festa
      expect(G.partida.min).toBe(++min);
      if (r.gol) { gols++; expect(vv.gol).toEqual({ate: rel.t + A.GOL_MS, l: r.gol}); }
      if (min === 45 && !vv.intPend) {
        expect(r).toMatchObject({o: "intervalo", salvar: true}); expect(vv.pausa).toBe("intervalo");
        expect(A.passo(G, vv, rel.t + 1e6)).toMatchObject({o: "nada"});  // parado no intervalo
        expect(A.continuar(G, vv)).toBe(true); expect(vv.pausa).toBe(null);
      } else if (min < 90 && !vv.intPend) expect(r).toMatchObject({o: "minuto", salvar: min % 10 === 0});
    }
    expect(min).toBe(90);
    expect(G.partida).toBe(null);
    expect(gols).toBe(P.gh + P.ga);
    // a narração foi registrada até o apito final, e o jogo foi para os resultados
    expect(ultimaNarr(P)).toEqual(["90'", "fase"]);
    expect(P.nst.f).toBe("itsf");
    expect([...G.ult.A, ...G.ult.B].find(j => j.h === G.clube || j.a === G.clube).narr).toEqual(P.narr);
    expect(A.passo(G, vv, rel.t + 1e6)).toMatchObject({o: "nada"});
  });

  test("gol aos 45': o intervalo espera a comemoração do gol", () => {
    let achou = false;
    for (let s = 1; s <= 60 && !achou; s++) {
      const G = jogoNovo(100 + s, "TEM", {lesao: 0, vermelho: 0, segundo: 0, golJogo: 3}), vv = comecar(G), rel = {t: 0}, P = R.minhaPartida(G);
      const r = ate(G, vv, rel, r => G.partida.min === 45 && r.o !== "nada");
      if (!r.gol) continue;
      achou = true;
      // o gol aos 45' é comemorado: o jogo não para ainda e o comentário é o do gol
      expect(r).toMatchObject({o: "minuto", salvar: false});
      expect(vv).toMatchObject({pausa: null, intPend: true});
      expect(P.nst.f).toBe("i");
      expect(A.cartaoNarrador(G, vv, rel.t).k).not.toBe("int");
      for (; rel.t + A.MIN_MS < vv.gol.ate;) expect(bate(G, vv, rel)).toMatchObject({o: "nada"});
      // acabada a festa, o intervalo (e o comentário dele, depois do gol)
      expect(bate(G, vv, rel)).toEqual({o: "intervalo", gol: null, salvar: true});
      expect(vv).toMatchObject({pausa: "intervalo", intPend: false});
      expect(G.partida.min).toBe(45);
      expect(P.nst.f).toBe("it");
      expect(ultimaNarr(P)).toEqual(["45'", "fase"]);
      expect(A.cartaoNarrador(G, vv, rel.t).k).toBe("int");
      expect(A.continuar(G, vv)).toBe(true);
      expect(bate(G, vv, rel).o).not.toBe("nada");
      expect(G.partida.min).toBe(46);
    }
    expect(achou, "nenhuma semente deu gol aos 45'").toBe(true);
  });

  test("lesão: o jogo para no painel de trocas e só segue depois da troca", () => {
    const G = jogoNovo(21, "TEM", {lesao: 25, vermelho: 0, segundo: 0}), vv = comecar(G), rel = {t: 0};
    const r = ate(G, vv, rel, r => r.o === "lesao"), P = R.minhaPartida(G), m = G.partida.min;
    expect(r.salvar).toBe(true);
    expect(vv).toMatchObject({pausa: "lesao", painel: true, sel: P.pend[0]});
    expect(R.pendente(G)).toBe(P);
    // não continua, o relógio não anda e o voltar não fecha o painel
    expect(A.continuar(G, vv)).toBe(false);
    expect(A.passo(G, vv, rel.t + 1e6)).toMatchObject({o: "nada"});
    expect(A.voltarAoVivo(vv)).toBe(false);
    expect(vv).toMatchObject({pausa: "lesao", painel: true});
    // o painel pede a troca do lesionado
    for (let n = 0; R.pendente(G) && n < 5; n++) {
      const T = A.painelTrocas(G, vv);
      expect(T).toMatchObject({tipo: "trocar", lesionados: P.pend.filter(id => T.P.L[T.l].on.includes(id))});
      expect(T.sai).toEqual(T.lesionados);
      expect(T.sai).toContain(vv.sel);
      const sai = vv.sel, entra = T.entram[0].id;
      expect(A.efeitoTroca(G, T.P.L[T.l], sai, entra).contagem).toBeTruthy();
      expect(A.substituir(G, vv, entra)).toBe(true);
      expect(T.P.L[T.l].on).toContain(entra);
      expect(T.P.L[T.l].on).not.toContain(sai);
    }
    // troca feita: o jogo fica parado para o técnico continuar
    expect(vv).toMatchObject({pausa: "manual", painel: false});
    expect(A.continuar(G, vv)).toBe(true);
    bate(G, vv, rel);
    expect(G.partida.min).toBe(m + 1);
  });

  test("goleiro expulso: entra o goleiro do banco; sem goleiro no banco, alguém vai para o gol", () => {
    const G = jogoNovo(31, "TEM", {lesao: 0, vermelho: 0, segundo: 0}), vv = comecar(G), rel = {t: 0};
    ate(G, vv, rel, () => G.partida.min === 20);
    const P = R.minhaPartida(G), l = R.ladoDe(P, G.clube), L = P.L[l];
    const goleiro = () => L.on.find(id => id === L.gol || G.P[id].s === "G");  // L.gol: o improvisado no gol
    const vistos = [];
    for (let n = 0; n < 8; n++) {
      const gol = goleiro();
      expulsar(G, P, l, gol, G.partida.min, true);
      A.abrirAoVivo(G, vv);  // a tela reaberta (ou o próximo minuto) para no painel
      expect(vv).toMatchObject({pausa: "lesao", painel: true});
      const T = A.painelTrocas(G, vv);
      expect(T).toMatchObject({golPend: gol, expulso: true});
      vistos.push(T.tipo);
      if (T.tipo === "goleiro") {
        expect(T.sai).toContain(vv.sel);  // quem a IA tiraria
        const entra = T.entram[0].id;
        expect(A.goleiroDoBanco(G, vv, entra)).toBe(true);
        expect(goleiro()).toBe(entra);
      } else {
        expect(T.tipo).toBe("improvisar");
        expect(T.gol[0]).toBe(T.sugerido);
        expect(A.improvisarNoGol(G, vv, T.sugerido)).toBe(true);
        expect(L.gol).toBe(T.sugerido);
        expect(P.ev.at(-1)).toEqual([G.partida.min, "gk", T.sugerido, l]);
      }
      expect(P.golPend).toBe(null);
      expect(vv).toMatchObject({pausa: "manual", painel: false});
      if (T.tipo === "improvisar") break;
    }
    // goleiros do banco enquanto houver troca e goleiro; depois, o improviso
    expect(vistos[0]).toBe("goleiro");
    expect(vistos.at(-1)).toBe("improvisar");
    expect(G.P[goleiro()].s).not.toBe("G");
    expect(A.continuar(G, vv)).toBe(true);
  });

  test("disputa de pênaltis ao vivo, cobrança a cobrança, e o apito final", () => {
    // sem gols: o confronto da Copa empata e vai para os pênaltis; os outros jogos vão direto ao fim
    const G = jogoNovo(41, "TEM", {lesao: 0, vermelho: 0, segundo: 0, golJogo: 0, pen: 0});
    let P = null, vv, rel = {t: 0};
    for (let n = 0; n < 200 && !P; n++) {
      if (C.proximoPasso(G) !== "jogo") continue;
      vv = A.novoAoVivo(); A.iniciarAoVivo(vv);
      const Pm = R.minhaPartida(G);
      if (G.partida.tipo !== "copa" || !Pm || Pm.p0) { A.pularParaOFim(G, vv); continue; }
      const r = ate(G, vv, rel, r => r.o === "disputa");
      if (r.o === "disputa") P = Pm;
      else expect(G.partida).toBe(null);
    }
    expect(P, "nenhum jogo da Copa foi para os pênaltis").toBeTruthy();
    expect(G.partida.min).toBe(90);
    expect(P).toMatchObject({gh: P.ga, penK: 0, penT: 0});
    expect(A.cartaoNarrador(G, vv, rel.t).k).toBe("disp0");
    const seq = P.pen.seq, n = seq.length;
    expect(n).toBeGreaterThanOrEqual(6);
    for (let k = 1; k <= n; k++) {
      for (let i = 1; i < A.MIN_COBRANCA; i++) expect(bate(G, vv, rel)).toMatchObject({o: "nada"});
      expect(bate(G, vv, rel)).toEqual({o: "cobranca", gol: null, salvar: k % 4 === 0});
      expect(P.penK).toBe(k);
      const gols = {h: 0, a: 0}; seq.slice(0, k).forEach(x => { if (x[2]) gols[x[0]]++; });
      expect(N.placarDisputa(P)).toEqual(gols);
      expect(A.cartaoNarrador(G, vv, rel.t).k).toBe("disp" + k);
    }
    // a última cobrança fica na tela por mais 2 vezes MIN_COBRANCA; então, o apito final
    for (let i = 1; i < 2 * A.MIN_COBRANCA; i++) expect(bate(G, vv, rel)).toMatchObject({o: "nada"});
    expect(bate(G, vv, rel)).toEqual({o: "fim", gol: null, salvar: true});
    expect(G.partida).toBe(null);
    expect(P.nst.f).toBe("itsfp");
    expect(A.pularDisputa(G, vv)).toBe(false);
  });

  test("pausa, voltar, trocas à vontade, velocidade e pular para o fim", () => {
    const G = jogoNovo(51, "TEM", {lesao: 0, vermelho: 0, segundo: 0}), vv = comecar(G), rel = {t: 0};
    ate(G, vv, rel, () => G.partida.min === 30);
    // pausa e voltar (botão do Android): pausa; no painel de trocas, fecha o painel
    A.pausar(vv, "manual");
    expect(A.passo(G, vv, rel.t + 1e6)).toMatchObject({o: "nada"});
    expect(A.voltarAoVivo(vv)).toBe(false);
    expect(A.continuar(G, vv)).toBe(true);
    expect(A.voltarAoVivo(vv)).toBe(true);
    expect(vv.pausa).toBe("manual");
    A.abrirTrocas(vv);
    expect(vv).toMatchObject({pausa: "manual", painel: true, sel: null});
    const T = A.painelTrocas(G, vv);
    expect(T.tipo).toBe("trocar");
    expect(vv.sel).toBe(T.sai[0]);  // o primeiro da lista fica selecionado
    A.selecionar(vv, T.sai.at(-1));
    const T2 = A.painelTrocas(G, vv), entra = T2.entram[0].id, sai = vv.sel;
    expect(A.substituir(G, vv, entra)).toBe(true);
    expect(T2.P.ev.at(-1)).toEqual([30, "sub", entra, T2.l, sai]);
    expect(T2.P.L[T2.l].on).not.toContain(sai);
    expect(vv).toMatchObject({pausa: "manual", painel: true, sel: null});
    expect(A.voltarAoVivo(vv)).toBe(true);
    expect(vv.painel).toBe(false);
    expect(A.continuar(G, vv)).toBe(true);
    // velocidade: 1x, 2x, 4x e de volta a 1x
    expect([A.mudarVelocidade(G), A.mudarVelocidade(G), A.mudarVelocidade(G)]).toEqual([A.MIN_MS / 2, A.MIN_MS / 4, A.MIN_MS]);
    // pular para o fim: o resto do jogo na hora, com a narração até o apito
    const P = R.minhaPartida(G);
    A.pularParaOFim(G, vv);
    expect(G.partida).toBe(null);
    expect(P.nst.f).toBe("itsf");
    expect(ultimaNarr(P)).toEqual(["90'", "fase"]);
  });
});
