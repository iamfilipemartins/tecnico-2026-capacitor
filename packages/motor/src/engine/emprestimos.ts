// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FEM} from "@dados";
import {mudouElenco, rng, semFaixaQueda} from "./nucleo.ts";
import {divDe, forcaTime} from "./temporada.ts";
import {ECO, LIVRE, anoBase, elencoDe, folhaMes, r1, receitaEst, valorDe} from "./mercado.ts";
import {janelaAberta, mapaElencos, rodTransf} from "./negociacao.ts";
import {apertado} from "./ia-mercado.ts";
import {erroElenco, salTxt, semCaixa} from "./propostas.ts";
import {noC} from "./pretemporada.ts";
import {nomeC} from "../texto.ts";
import type {Jogador, Jogo, NegEmprestimo, Sigla} from "../tipos.ts";
import type {MapaElencos} from "./negociacao.ts";

/** clube que receberia o jogador emprestado: sigla, se ele seria titular lá e o interesse (os maiores primeiro) */
export type DestinoEmp = [s: Sigla, tit: boolean, nota: number];

// ---------- empréstimos (até o fim da temporada) ----------
// o jogador joga pelo outro clube, que paga o salário; o contrato continua com o clube de origem
export const tirarDoTime = (G: Jogo, p: Jogador): void => { G.esc = G.esc.filter(id => id !== p.id); if (G.cob) { for (const k of ["pen", "fal"] as const) if (G.cob[k] === p.id) G.cob[k] = null; if (G.cob.ord) G.cob.ord = G.cob.ord.map(id => id === p.id ? null : id); } if (G.cap === p.id) G.cap = null; };
export function emprestar(G: Jogo, p: Jogador, para: Sigla): void {
  const de = p.c; if (de === G.clube) tirarDoTime(G, p);
  p.ep = de; p.c = para; mudouElenco(); p.am = 0; p.kac = 0; semFaixaQueda(p, G.temp);
  G.transf.push([anoBase(G), rodTransf(G), p.id, de, para, 0, 1]);
  G.ofertas = G.ofertas.filter(o => o.id !== p.id); if (G.lst) G.lst = G.lst.filter(id => id !== p.id);
}
export function devolver(G: Jogo, p: Jogador): void { if (!p.ep) return; if (p.c === G.clube) tirarDoTime(G, p); p.c = p.ep; mudouElenco(); p.ep = null; p.am = 0; p.kac = 0; }
// fim da temporada: os emprestados voltam
export function devolverEmprestimos(G: Jogo): string[] { const meus: string[] = []; for (const p of G.P) if (p.ep) { if (p.ep === G.clube) meus.push(p.n); devolver(G, p); } return meus; }
// para onde emprestar: clubes da IA com vaga, que podem pagar o salário e onde ele jogaria (titular ou perto disso); os mais
// interessados primeiro
export const podeReceberEmp = (G: Jogo, s: Sigla, p: Jogador): boolean => { if (s === G.clube || elencoDe(G, s).length >= ECO.max || apertado(G, s)) return false; const rec = receitaEst(G, s); return folhaMes(G, s) + (p.sal || 0) <= (rec + Math.max(0, (G.cx[s] ?? 0) - rec / 2) * 0.5) * 1000 / 12; };
export function destinosEmprestimo(G: Jogo, p: Jogador): DestinoEmp[] {
  const xs: DestinoEmp[] = [];
  for (const s of G.div.A.concat(G.div.B)) {
    if (!podeReceberEmp(G, s, p)) continue;
    const ps = elencoDe(G, s).filter(x => x.s === p.s).sort((a, b) => b.ce - a.ce), q = {G: 1, D: 4, M: 4, A: 2}[p.s], corte = ps[q - 1]?.ce ?? 0;
    const tit = p.ce >= corte - 1, joga = p.ce >= corte - 4 || (ps.length < ECO.minSetor[p.s] + 1 && p.ce >= corte - 8);
    if (!joga) continue;
    xs.push([s, tit, (tit ? 10 : 0) + (divDe(G, s) === "A" ? 3 : 0) + forcaTime(G, s) * 0.1 + rng() * 3]);
  }
  return xs.sort((a, b) => b[2] - a[2]);
}
export const pelo = (s: Sigla): string => (FEM.has(s) ? "pela " : "pelo ") + nomeC(s), aoC = (s: Sigla): string => (FEM.has(s) ? "à " : "ao ") + nomeC(s);
// undefined: ele não está no mapa (sem clube ou na categoria de base)
export const emprestavel = (G: Jogo, p: Jogador, M: MapaElencos = mapaElencos(G)): boolean | undefined => { const e = M.get(p.id); return e && !e.tit && !e.chave && e.setor > ECO.minSetor[p.s] + 1; };
// o que impede de oferecer um jogador seu por empréstimo, ou de pedir um emprestado
export function erroEmprestimo(G: Jogo, t: "cede" | "pede", p: Jogador, M?: MapaElencos): string {
  if (!janelaAberta(G)) return `Empréstimos só com a janela aberta: na pré-temporada e entre as rodadas ${ECO.janela[0] + 1} e ${ECO.janela[1] + 1}.`;
  if (p.ep) return `${p.n} já está emprestado.`;
  if (t === "cede") { if (p.c !== G.clube) return "Ele não é do seu time."; const e = erroElenco(G, p); return e ? `Não dá para emprestar: ${e}.` : ""; }
  if (p.c === LIVRE || p.c === G.clube) return "Só dá para pedir emprestado jogador de outro clube.";
  if (semCaixa(G)) return "Com o caixa negativo não dá para trazer ninguém.";
  if (elencoDe(G, G.clube).length >= ECO.max) return `Seu elenco já tem ${ECO.max} jogadores.`;
  if (!emprestavel(G, p, M)) return `${FEM.has(p.c) ? "A" : "O"} ${nomeC(p.c)} não empresta titulares, destaques nem quem faz falta no setor.`;
  return "";
}
// resposta (no dia ou rodada seguinte): o clube de destino aceita, ou o dono do jogador aceita emprestar
export function avaliarEmprestimo(G: Jogo, x: NegEmprestimo, M: MapaElencos): string {
  const p = G.P[x.id];
  if (x.t === "cede") {
    if (p.c !== G.clube || p.ep) { x.st = "rec"; return `${p.n} não está mais disponível para empréstimo.`; }
    // até três clubes fazem proposta: onde ele jogaria, a divisão e, às vezes, uma taxa pelo empréstimo; você escolhe uma
    const ds = destinosEmprestimo(G, p).slice(0, 3);
    if (!ds.length) { x.st = "rec"; return `Nenhum clube onde ${p.n} jogaria se interessou pelo empréstimo: ele continua no seu elenco.`; }
    const v = valorDe(G, p);
    G.ofertas = G.ofertas.filter(o => !(o.id === p.id && o.t === "emp"));
    for (const [s, tit] of ds) {
      const taxa = rng() < 0.45 ? r1(Math.min(Math.max(0, (G.cx[s] ?? 0) - folhaMes(G, s) * 3 / 1000), v * (0.03 + 0.09 * rng()))) : 0;
      G.ofertas.push({id: p.id, clube: s, t: "emp", tit: tit ? 1 : 0, taxa: taxa >= 0.1 ? taxa : 0, v: 0, ate: 3, st: "nova"});
    }
    x.st = "ok";
    return `${ds.length === 1 ? "Um clube quer" : `${ds.length} clubes querem`} ${p.n} emprestado: escolha a proposta abaixo.`;
  }
  if (p.c !== x.c || p.ep) { x.st = "rec"; return `${p.n} não está mais ${noC(x.c)}.`; }
  if (!emprestavel(G, p, M)) { x.st = "rec"; return `${nomeC(x.c)} não quis emprestar ${p.n}: conta com ele no elenco.`; }
  if (elencoDe(G, G.clube).length >= ECO.max) { x.st = "rec"; return `${p.n} não veio: seu elenco já tem ${ECO.max} jogadores.`; }
  emprestar(G, p, G.clube); x.st = "ok";
  return `${p.n} chegou emprestado ${pelo(x.c)} até o fim da temporada: você paga o salário (${salTxt(p.sal || 0)}).`;
}
// janela fechada: compras em aberto e propostas recebidas acabam (contratar quem está sem clube e renovar continuam)
export function fecharJanela(G: Jogo): void { G.neg = (G.neg || []).filter(x => x.t === "renova" || x.c === LIVRE); G.ofertas = []; }
