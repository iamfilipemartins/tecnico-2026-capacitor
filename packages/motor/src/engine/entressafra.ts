// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {HAB_REAL, PICO} from "@dados";
import {ACESSO_QUEDA, CLUBES} from "../data/base.ts";
import {MOT, idadeEm, rng} from "./nucleo.ts";
import {ruido} from "./rodada.ts";
import {classificacao, niveis, rolarJoia} from "./tabela.ts";
import {forcaTime, naSerieC} from "./temporada.ts";
import {BASE_C, LIVRE, anoBase, novoBalanco, salMercado} from "./mercado.ts";
import {processarNegociacoes} from "./propostas.ts";
import {jogosTemp, ritmoJogos} from "./financas.ts";
import {paraBase} from "./categoria-base.ts";
import {devolverEmprestimos} from "./emprestimos.ts";
import {abrirPreTemporada} from "./pretemporada.ts";
import type {Jogador, Jogo, PorClube, Setor, Sigla} from "../tipos.ts";

// ---------- entressafra: evolução, quem sobe e quem cai, renascimento e pré-temporada ----------
export const SETS: Setor[] = ["G", "D", "M", "A"], clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
// auge real da carreira dos consagrados (na escala de força do jogo): quem renasce pela primeira vez volta com potencial
// perto do que foi no auge, e não só do que mostrou depois de 2026, já veterano
// (PICO, HAB_REAL: vem do conjunto de dados, em src/data)
// o auge da carreira: o maior overall que teve no jogo, o auge real (consagrados) e, para quem chegou a 2026 já veterano,
// um pouco acima da força de 2026 (já vinha caindo)
export function auge(G: Jogo, p: Jogador): number {
  const mx = p.mx ?? p.ce;
  if (G.nomes?.[p.id]) return mx;  // já renasceu uma vez: vale a carreira nova
  const i26 = p.i ?? 27, veterano = i26 > 31 ? Math.min(4, (i26 - 31) * 0.6) : 0;
  return Math.max(mx + veterano, PICO[`${p.on ?? p.n}|${p.oc ?? p.c}`] ?? 0);
}
// quem anuncia, no começo da temporada "temp", que ela é a última da carreira (uma vez por temporada)
// código da carreira: o clube do começo e 4 letras ou números (sem os que se confundem), por exemplo CRU-7K2M
export const novoCid = (clube: Sigla): string => { const ab = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; let x = ""; for (let i = 0; i < 4; i++) x += ab[Math.floor(Math.random() * ab.length)]; return `${clube}-${x}`; };
export function decidirAposentadorias(G: Jogo, temp: number): Jogador[] {
  if (G.apoT === temp) return [];
  G.apoT = temp; const xs: Jogador[] = [];
  for (const p of G.P) {
    if (p.c === BASE_C || p.apo === temp) continue;
    const i = idadeEm(p, temp); if (i == null || i < MOT.apoMin) continue;
    if (i >= MOT.apoMax || rng() < (MOT.aposenta[i] ?? 1)) { p.apo = temp; xs.push(p); }
  }
  return xs;
}
export const ultimaTemp = (G: Jogo, p: Jogador): boolean => p.apo != null && p.apo === anoBase(G);
export const anunciosApo = (G: Jogo, xs: Jogador[]): string => { const m = xs.filter(p => p.c === G.clube || p.ep === G.clube).sort((a, b) => b.ce - a.ce); return m.length ? `${m.length === 1 ? "Anunciou" : "Anunciaram"} que esta é a última temporada da carreira: ${m.map(p => `${p.n} (${idadeEm(p, anoBase(G))} anos)`).join(", ")}. ${m.length === 1 ? "Ele se aposenta" : "Eles se aposentam"} no fim da temporada.` : ""; };
export function renascer(G: Jogo, p: Jogador): void {
  p.apo = null;
  const idade = 16 + Math.floor(rng() * 3), pico = auge(G, p), real = !G.nomes?.[p.id] && PICO[`${p.on ?? p.n}|${p.oc ?? p.c}`];
  p.i = idade - (G.temp + 1 - 2026);  // idade guardada sempre na escala de 2026
  p.pot = Math.round(clamp(real ? pico - 2 + rng() * 3 : pico - 3 + rng() * 7, 40, MOT.tetoPot));
  const hr = !G.nomes?.[p.id] && HAB_REAL[`${p.on ?? p.n}|${p.oc ?? p.c}`];
  if (hr) p.hab = [...new Set([...(p.hab || []), ...hr])];
  p.ce = clamp(p.pot - 10 - rng() * 8, 30, 95);
  p.fx = p.ce; p.f = Math.round(p.ce); p.mx = p.ce;
  if (!real) rolarJoia(p, idade);  // consagrado: o potencial já é o do auge real
  // renasce com o mesmo nome e as mesmas características (as da vida real); o registro em G.nomes marca quem renasceu
  // (sem número preferido: escolhe entre os livres)
  (G.nomes ||= {})[p.id] = {n: p.n, de: p.n}; p.num = ""; p.h = ""; p.t = null;
}
export function entressafra(G: Jogo): void {
  const R = G.resumo!; G.completou = 0; G.conv = null;
  processarNegociacoes(G); const resp = G.aviso;
  // 1) evolução: jovens rumo ao potencial, faixa se aproxima do nível do time; quem anunciou a aposentadoria se aposenta e renasce
  const T: PorClube<number> = {}; for (const s of Object.keys(CLUBES)) T[s] = forcaTime(G, s);
  // quem se aposenta e renasce: [nome, clube, jogador, idade]
  const renascem: [n: string, c: Sigla, p: Jogador, i: number | null][] = [];
  for (const p of G.P) {
    // jovens: andam de 15% a 60% da distância até o potencial (no último ano, aos 23, de 70% a 95%), mais rápido com
    // 15 jogos ou mais na temporada e mais devagar com menos de 5
    const i = idadeEm(p, G.temp), [c0, c1] = MOT.cresce, jovem = i != null && i <= MOT.cresceAte, gap = p.pot - p.ce;
    const k = i === MOT.cresceAte ? 0.7 + 0.25 * rng() : c0 + (c1 - c0) * rng();
    const cresce = jovem && gap > 0 ? Math.min(gap, gap * k * ritmoJogos(jogosTemp(p))) : 0;
    // o nível do time puxa a força; o jovem que quase não jogou (menos de 5 jogos) sente bem menos esse efeito
    const alfa = jovem && jogosTemp(p) < 5 ? MOT.alfa * 0.4 : MOT.alfa;
    p.ce = clamp(p.ce + alfa * ((T[p.c] ?? p.ce) - p.ce) + ruido() * MOT.ruidoTemp + cresce, 20, 95);
    p.mx = Math.max(p.mx ?? p.ce, p.ce);
    if (jovem) p.pot = Math.max(p.pot, Math.round(p.ce));
    p.fx = p.ce; p.f = Math.round(p.fx);
    if (p.apo === G.temp || (i != null && i >= MOT.apoMax)) renascem.push([p.n, p.c, p, i]);  // aposenta (e renasce)
  }
  for (const [, c, p] of renascem) { renascer(G, p); if ((c === G.clube && !p.ep) || p.ep === G.clube) paraBase(G, p); else if (p.c !== LIVRE) p.sal = salMercado(G, p); }
  // os emprestados voltam para os clubes de origem (depois de evoluir com os jogos da temporada)
  const voltam = devolverEmprestimos(G);
  // 2) a tabela final fica na aba Tabela durante a pré-temporada; troca de divisão. Com a Série C, os 4 últimos da B vão
  // para ela (uma temporada fora das competições) e os que estavam nela voltam para a B
  G.final = {A: classificacao(G, "A"), B: classificacao(G, "B")};
  const vaoC = G.div.C ? R.caemB : [], daC = G.div.C ? R.sobemC ?? G.div.C : [];
  G.div.A = G.div.A.filter(s => !R.rebaixados.includes(s)).concat(R.promovidos);
  G.div.B = G.div.B.filter(s => !R.promovidos.includes(s) && !vaoC.includes(s)).concat(R.rebaixados, daC);
  if (G.div.C) { G.div.C = vaoC.slice(); G.voltaC = daC.slice(); }
  // 3) quem sobe ganha força e quem cai perde (metade da diferença até o nível da nova divisão: o resto vem do mercado)
  const xi: PorClube<number> = {}; for (const s of G.div.A.concat(G.div.B, ACESSO_QUEDA ? naSerieC(G) : [])) xi[s] = forcaTime(G, s);
  const q = (arr: number[], t: number) => { const a = [...arr].sort((x, y) => x - y), i = (a.length - 1) * t, lo = Math.floor(i); return a[lo] + (a[Math.min(a.length - 1, lo + 1)] - a[lo]) * (i - lo); };
  const alvoSobe = q(G.div.A.filter(s => !R.promovidos.includes(s)).map(s => xi[s]), MOT.qSobe);
  const alvoCai = q(G.div.B.filter(s => !R.rebaixados.includes(s) && !daC.includes(s)).map(s => xi[s]), MOT.qCai) + MOT.margemCai;
  const ajuste: PorClube<number> = {}, med = (l: Sigla[]) => l.reduce((x, s) => x + xi[s], 0) / l.length, mS = med(R.promovidos), mC = med(R.rebaixados);
  for (const s of R.promovidos) ajuste[s] = 0.5 * Math.max(0, alvoSobe + 0.5 * (xi[s] - mS) - xi[s]);
  for (const s of R.rebaixados) ajuste[s] = 0.5 * Math.min(0, alvoCai + 0.5 * (xi[s] - mC) - xi[s]);
  // regras de acesso e queda: quem volta da Série C ganha como quem sobe para a A (metade da distância até o mais fraco que
  // ficou na B) e quem cai para a C perde como quem cai para a B (até 4 pontos acima do melhor dos que voltam da C)
  const caem = ACESSO_QUEDA ? R.rebaixados.concat(vaoC) : [];
  if (ACESSO_QUEDA && vaoC.length && daC.length) {
    const alvoVolta = q(G.div.B.filter(s => !R.rebaixados.includes(s) && !daC.includes(s)).map(s => xi[s]), MOT.qSobe);
    const alvoC = q(daC.map(s => xi[s]), MOT.qCai) + MOT.margemCai, mV = med(daC), mQ = med(vaoC);
    for (const s of daC) ajuste[s] = 0.5 * Math.max(0, alvoVolta + 0.5 * (xi[s] - mV) - xi[s]);
    for (const s of vaoC) ajuste[s] = 0.5 * Math.min(0, alvoC + 0.5 * (xi[s] - mQ) - xi[s]);
  }
  // jovens que ainda crescem não perdem força no reequilíbrio (só ganham): assim chegam perto do potencial. Com as regras
  // de acesso e queda, quem cai não perde o maior overall da carreira (o potencial: dá para voltar a ele)
  const mover = (s: Sigla, a: number, cai = false) => { for (const p of G.P) if (p.c === s && a) { const b = a < 0 && (idadeEm(p, G.temp) ?? 99) <= MOT.cresceAte ? 0 : a; if (!b) continue; p.ce = clamp(p.ce + b, 20, 95); p.fx = p.ce; p.f = Math.round(p.ce); p.mx = cai ? Math.max(p.mx ?? p.ce, p.ce) : clamp((p.mx ?? p.ce) + b, p.ce, 97); if ((idadeEm(p, G.temp) ?? 99) <= MOT.cresceAte) p.pot = Math.max(p.pot, Math.round(p.ce)); } };
  for (const s of Object.keys(ajuste)) mover(s, ajuste[s], caem.includes(s));
  // na temporada seguinte à queda, a forma pode ir mais alto (MOT.faixaQueda): quem sai do clube que caiu perde isso
  for (const p of G.P) if (caem.includes(p.c)) p.qd = G.temp + 1;
  // 3b) cada divisão volta à média e à dispersão da base: mantém a escala e a distância entre grandes e pequenos
  G.nivel ||= niveis(G.P.map(p => ({...p, f: p.f})));
  for (const d of ["A", "B"] as const) {
    const x: PorClube<number> = {}; for (const s of G.div[d]) x[s] = forcaTime(G, s);
    const xs = Object.values(x), m = xs.reduce((a, b) => a + b, 0) / xs.length, sd = Math.sqrt(xs.reduce((a, v) => a + (v - m) ** 2, 0) / xs.length);
    const k = clamp(sd > 0.3 ? G.nivel[d].sd / sd : 1, ...MOT.esticar);
    for (const s of G.div[d]) mover(s, G.nivel[d].m + (x[s] - m) * k - x[s]);
  }
  // 4) pré-temporada: contratos que acabam, janela de transferências por 10 dias
  G.bal = novoBalanco();
  abrirPreTemporada(G);
  const aj = Math.round(ajuste[G.clube] || 0), meus = renascem.filter(x => x[2].c === BASE_C), caiu = caem.includes(G.clube);
  G.aviso = [resp, G.aviso, aj > 0 ? `Pelo acesso, o elenco ganhou ${aj} ponto${aj > 1 ? "s" : ""} de força.` : aj < 0 ? `Com o rebaixamento, o elenco perdeu ${-aj} ponto${aj < -1 ? "s" : ""} de força${caiu ? ", mas cada jogador guarda o maior overall da carreira (o potencial)" : ""}.` : "",
    caiu ? `Na temporada ${G.temp + 1}, a forma de quem ficar no elenco pode subir ${MOT.faixaQueda} pontos a mais que o normal.` : "",
    meus.length ? meus.map(([n, , p, i]) => `${n} se aposentou aos ${i} anos e renasceu com ${idadeEm(p, G.temp + 1)}: está na categoria de base (aba Mercado), para promover ou liberar.`).join(" ") : "",
    voltam.length ? `Voltaram de empréstimo: ${voltam.join(", ")}.` : ""].filter(Boolean).join(" ");
}
