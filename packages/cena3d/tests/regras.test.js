// As regras do jogo no campinho, em partidas inteiras: a saída de bola, o tiro de meta, a falta, o escanteio, o lateral, o impedimento e as
// mãos do goleiro. E o que o goleiro e o lance devem ao jogo: ele sai do gol, e a jogada começa onde a bola está e é a da frase do narrador.
import {joga} from "./joga.js";
import {beforeAll, expect, test, vi} from "vitest";
import {CAMPINHO} from "@jogo/motor/campo";
vi.mock("../../motor/src/data/base.ts", async original => ({...await original(), REPLAY_GOL: true}));

const K = 1.05, W = CAMPINHO.larg, MEIO = CAMPINHO.alt / 2, AREA = CAMPINHO.area[0], LARGA = CAMPINHO.area[1] / 2, av = (l, x) => l === "h" ? x : W - x, d2 = (a, b, c, d) => Math.hypot(a - c, b - d) * K;
const saidas = [], metas = [], bolas = {fal: [], esc: [], lat: []}, adiante = [], maos = [], fundo = {perto: [], longe: []}, lances = [], frases = []; let passes = 0, deNovo = 0, saiu = 0;
beforeAll(async () => {
  const {comoDaChance, comoDoGol} = await import("@jogo/motor/narrador"), {JOGADAS, JOGADAS_CHANCE} = await import("@jogo/motor/replay");
  let P0 = null, fa = null, an = null, s = null, deu = null, me = null, pa = null, toque = null, L = null, b0 = null, n0 = 0, ultima = null;
  await joga(10, {quadro({campo, jogo, G, P}, corte) {
    if (P !== P0) { P0 = P; fa = an = s = deu = me = pa = toque = L = b0 = ultima = null; n0 = 0; }
    const g = jogo, f = g.fase, d = g.dono, b = g.bola, gente = [...g.gente.values()].filter(o => o.marca !== "vm"), contra = l => gente.filter(o => o.l !== l), perto = (l, x, z) => Math.min(...contra(l).map(o => d2(o.x, o.z, x, z)));
    // a saída de bola, do apito ao toque; e quem a deu não toca nela de novo antes de outro
    if (g.noMeio && d2(b.x, b.z, W / 2, MEIO) < 0.35 && (f === "saida" || f === "arma")) {
      s ??= {jogo, l: g.posse, corre: 0, fora: 0, adv: 99, gols: P.gh + P.ga, min: G.partida.min, ultima}; s.quem = d?.id; if (f === "saida") s.corre = Math.max(s.corre, ...gente.filter(o => o !== d && o.s !== "G").map(o => Math.hypot(o.vx, o.vz) * K));
      s.fora = Math.max(s.fora, gente.filter(o => o !== d && av(o.l, o.x) > W / 2 + 0.6).length); s.adv = perto(g.posse, W / 2, MEIO);
    } else if (s) { saidas.push(s); deu = s.quem; s = null; }
    if (deu != null && d) { if (d.id === deu) deNovo++; deu = null; }
    // o tiro de meta, na batida (quem ainda está na risca já está saindo)
    if (f === "saida" && !g.noMeio && d?.s === "G") me = d.l; else if (me && f === "voo") { metas.push(contra(me).filter(o => av(me, o.x) < AREA - 0.5 && Math.abs(o.z - MEIO) < LARGA - 0.5).length); me = null; } else if (me && f !== "arma" && f !== "saida") me = null;
    // a bola parada: a distância do adversário mais perto quando ela volta a rolar, batida
    const p = g.parada, c = g.caso; if (p) pa = {tipo: p.tipo, d: perto(p.l, p.x, p.z), q: p.bate?.id}; else if (pa) { if (!c && !g.noMeio && (pa.tipo === "lat" ? f === "voo" : f === "arma") && d) bolas[pa.tipo].push(pa.d); pa = null; }
    // o impedimento, na hora em que o passe sai
    if (f === "voo" && fa === "arma" && d && an && d.l === an.l && d.id !== an.id) { const {l} = d, z = contra(l).map(o => av(l, o.x)).sort((a, b) => b - a)[1], u = av(l, d.x) - Math.max(z, av(l, b.x), W / 2); passes++; if (u > 0.3 && !an.livre) adiante.push(u * K); }
    if (f !== "voo") an = d && {l: d.l, id: d.id, livre: f === "saida" && !g.noMeio || (f === "arma" && an?.livre)};
    // as mãos do goleiro: dentro da área dele, e nunca num passe de um companheiro
    if (fa === "arma" && f === "voo") toque = an; if (f === "maos" && fa !== "maos" && d) maos.push({area: av(d.l, b.x) < AREA + 0.2 && Math.abs(b.z - MEIO) < LARGA + 0.2, recuo: toque?.l === d.l && toque.id !== d.id && fa === "voo" && g.perda == null});
    // onde ele fica, conforme a distância da bola
    if (f === "pe" && !c && !p && !g.penalti) for (const o of gente) if (o.s === "G" && o.l !== g.posse) { const u = av(o.l, b.x) * K; if (u > 30 && u < 45) fundo.perto.push(av(o.l, o.x) * K); else if (u > 60) fundo.longe.push(av(o.l, o.x) * K); }
    if (g.contas.saidas < n0) n0 = 0; saiu += g.contas.saidas - n0; n0 = g.contas.saidas;
    // o lance começa onde a bola está, e a jogada é a da frase
    const x = g.noLance; if (x && L !== x) { L = x; ultima = x.rot; lances.push({jogada: x.rot.jogada, pulo: b0 && !corte ? d2(b0.x, b0.z, b.x, b.z) : 0, vivo: !!x.rot.como}); }
    if (x?.rot.como && x.s > x.rot.tGol * x.rot.dur / 1000 && L && !L.visto && P.ev.length) {  // (no último minuto, a partida já pode ter ido para o arquivo)
      L.visto = true; const r = x.rot, q = r.ch != null ? comoDaChance(G, P, P.ch[r.ch]) : comoDoGol(G, P, r.i); frases.push([r.jogada, r.ch != null ? JOGADAS_CHANCE[r.fim][q.lista][q.k] : JOGADAS[q.grupo][q.k]]); }
    b0 = {...b}; fa = f;
  }});
}, 200000);

test("na saída de bola, todos esperam o toque no próprio campo, com os adversários fora do círculo", () => {
  expect(saidas.length).toBeGreaterThan(20); for (const s of saidas) { expect(s.corre, `quem corre aos ${s.min}' (m/s)`).toBeLessThan(1.5); expect(s.fora, `fora do próprio campo aos ${s.min}'`).toBe(0); expect(s.adv, "o adversário mais perto (m)").toBeGreaterThan(9); }
  expect(deNovo, "quem deu a saída tocou de novo").toBe(0);
});
if (process.env.VER) test("números", async () => { const {writeFileSync} = await import("node:fs"); writeFileSync(process.env.VER, JSON.stringify({saidas: saidas.map(({ultima, jogo, ...s}) => ({...s, u: ultima && [ultima.l, ultima.fim, ultima.jogada]})), metas, bolas, maos, saiu, lances: lances.length, frases: frases.length, deNovo}, null, 1)); });
test("quem leva o gol dá a saída, e cada time começa um tempo", () => {
  let n = 0; for (const [i, s] of saidas.entries()) { const a = saidas[i - 1]; if (!a || s.min === 0) continue; if (s.gols > a.gols && s.ultima && !s.ultima.fim) { expect(s.l, `a saída depois do gol, aos ${s.min}'`).not.toBe(s.ultima.l); n++; } } expect(n).toBeGreaterThan(5);
  const meio = saidas.filter((s, i) => saidas[i - 1]?.jogo === s.jogo && (s.min === 45 || s.min === 46) && !(saidas[i - 1].min >= 45) && s.gols === saidas[i - 1].gols).map(s => [saidas.find(a => a.jogo === s.jogo).l, s.l]); expect(meio.length).toBeGreaterThan(3); for (const [a, b] of meio) expect(b, "o 2º tempo é do outro time").not.toBe(a);
});
test("no tiro de meta, na falta, no escanteio e no lateral, os adversários guardam a distância", () => {  // (a falta não espera para sempre: quem ainda está a uns passos dos 9,15 m não a segura)
  expect(metas.length).toBeGreaterThan(5); expect(metas.filter(n => n).length, "tiros de meta com adversário na área").toBe(0);
  for (const [k, min] of [["fal", 8.5], ["esc", 9], ["lat", 2]]) { expect(bolas[k].length, k).toBeGreaterThan(0); for (const d of bolas[k]) expect(d, k).toBeGreaterThan(min); }
});
test("ninguém passa para quem está impedido", () => { expect(passes).toBeGreaterThan(200); expect(adiante.filter(u => u > 0.5)).toEqual([]); });
test("o goleiro só usa as mãos na área dele, e não num recuo", () => { expect(maos.length).toBeGreaterThan(0); for (const m of maos) expect(m).toEqual({area: true, recuo: false}); });
test("ele joga adiantado quando a bola está longe, e sai do gol para a que alcança antes", () => {
  const med = l => [...l].sort((a, b) => a - b)[l.length >> 1]; expect(med(fundo.perto), "com ela a 30 a 45 m").toBeGreaterThan(6); expect(med(fundo.perto)).toBeLessThan(10); expect(med(fundo.longe), "a mais de 60 m").toBeGreaterThan(12); expect(med(fundo.longe)).toBeLessThan(16); expect(saiu, "saídas do gol").toBeGreaterThan(1);
});
test("o lance nasce do jogo: a bola não salta, e a frase do narrador é a da jogada vista", () => {
  expect(lances.length).toBeGreaterThan(20); for (const x of lances) expect(x.pulo, x.jogada).toBeLessThan(1.2); const rolando = lances.filter(x => !/^(pen|fal|cruz:(esc|fal|lat|bp)|sobra:(esc|fal)|pas:ens)/.test(x.jogada)); expect(rolando.filter(x => x.vivo).length / rolando.length, "escritas a partir do jogo").toBeGreaterThan(0.85);
  expect(frases.length).toBeGreaterThan(15); for (const [vista, frase] of frases) expect(frase.split(" @")[0]).toBe(vista.split(" @")[0]);
});
