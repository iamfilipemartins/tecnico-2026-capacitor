// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FEM} from "@dados";
import {CLUBES} from "../data/base.ts";
import {doClube, escalarAuto, idadeEm} from "./nucleo.ts";
import {zerarTabela} from "./tabela.ts";
import {divDe, naSerieC} from "./temporada.ts";
import {SETS, anunciosApo, decidirAposentadorias, entressafra} from "./entressafra.ts";
import {ECO, LIVRE, anosContrato, contaSetor, elencoDe, insatisfeito, numerarTodos, porte, r5, valorDe} from "./mercado.ts";
import {liberar, mapaElencos, transferir} from "./negociacao.ts";
import {apertado, debandada, emprestimosIA, livresIA, pesoIA, propostasIA, turnoIA, vendasForcadas} from "./ia-mercado.ts";
import {processarNegociacoes, reais} from "./propostas.ts";
import {aplicarObras, cobrarManutencao, fatorSal, salClube, segurarDestaques} from "./financas.ts";
import {novaBase} from "./categoria-base.ts";
import {fecharJanela} from "./emprestimos.ts";
import {novasOfertasPat, patrociniosIA} from "./patrocinio.ts";
import {novaCopa} from "./copa.ts";
import {novaDiretoria} from "./diretoria.ts";
import {nomeC} from "../texto.ts";
import type {Jogador, Jogo, PorClube, Sigla} from "../tipos.ts";

// ---------- pré-temporada (janela de transferências no lugar do draft) ----------
// contratos que acabam: a IA renova quem quer (titulares, jovens com potencial, quem não é veterano demais); os seus que
// você não renovou saem de graça. Elencos acima do limite liberam os de menor valor.
// seus contratos que terminam no fim da temporada
export const vencendo = (G: Jogo): Jogador[] => elencoDe(G, G.clube).filter(p => !p.ep && p.ct != null && p.ct <= G.temp).sort((a, b) => b.ce - a.ce);
export function fimContratos(G: Jogo): Jogador[] {
  // fator de salário de cada clube (calculado uma vez)
  const M = mapaElencos(G), ks: PorClube<number> = {};
  for (const p of G.P) {
    if (p.c === LIVRE || !CLUBES[p.c] || p.c === G.clube || p.ct == null || p.ct > G.temp) continue;
    const i = idadeEm(p, G.temp + 1) ?? 27, e = M.get(p.id), bom = p.ce >= 74 || (i <= 23 && p.pot >= 80);
    if (G.div.C?.includes(p.c) && (e?.tit || bom)) { liberar(G, p); continue; }  // na Série C, titulares e bons não renovam
    const util = e && (e.tit || e.i < 30 || (i <= 23 && p.pot >= p.ce + 4) || bom), velhoBom = (e?.tit && p.ce >= 72) || p.ce >= 76;
    if (util && (i <= 34 || velhoBom) && !(apertado(G, p.c) && !e.tit && !bom)) { p.ct = G.temp + anosContrato(G, p); p.sal = Math.max(salClube(G, p.c, p, e, ks[p.c] ??= fatorSal(G, p.c)), r5((p.sal || 0) * 0.8)); } else liberar(G, p);
  }
  // a IA corrige os salários abaixo do mercado na virada de temporada
  for (const p of G.P) if (p.c !== G.clube && p.c !== LIVRE && CLUBES[p.c] && insatisfeito(G, p)) p.sal = salClube(G, p.c, p, null, ks[p.c] ??= fatorSal(G, p.c));
  // os seus que não renovaram viram agentes livres agora (para trazer de volta, só disputando com os outros clubes)
  const meus = elencoDe(G, G.clube).filter(p => !p.ep && p.ct != null && p.ct <= G.temp).sort((a, b) => b.ce - a.ce);
  for (const p of meus) liberar(G, p);
  return meus;
}
// clube da IA acima do limite do elenco: libera os de menor valor, sem mexer nos setores que estão no mínimo
export function enxugarElenco(G: Jogo, s: Sigla): void {
  const el = elencoDe(G, s); if (s === G.clube || el.length <= ECO.max) return;
  const c = contaSetor(G, s); el.filter(p => c[p.s] > ECO.minSetor[p.s]).sort((a, b) => valorDe(G, a) - valorDe(G, b)).slice(0, el.length - ECO.max).forEach(p => liberar(G, p));
}
export function abrirPreTemporada(G: Jogo): void {
  const venc = fimContratos(G); segurarDestaques(G); novaBase(G);
  G.fase = "mercado"; G.merc = {dia: 1, dias: ECO.dias}; G.ofertas = []; fecharJanela(G);
  for (const s of G.div.A.concat(G.div.B)) { G.cx[s] ??= ECO.caixa0[divDe(G, s)][porte(s)]; enxugarElenco(G, s); }
  for (const s of naSerieC(G)) G.cx[s] ??= ECO.caixa0.C[porte(s)];
  // quem caiu para a Série C perde os melhores; quem voltou dela reforça o elenco
  const sairam = naSerieC(G).length ? debandada(G) : {}, nSai = Object.values(sairam).reduce((a, b) => a + b, 0);
  vendasForcadas(G);
  novasOfertasPat(G, G.temp + 1);
  const n = venc.length;
  G.aviso = n ? `Fim de contrato: ${venc.slice(0, 6).map(p => p.n).join(", ")}${n > 6 ? ` e mais ${n - 6}` : ""} ${n === 1 ? "virou agente livre" : "viraram agentes livres"}. Para trazer de volta, faça uma proposta na aba Mercado (Mostrar: Sem clube), disputando com os outros clubes: os bons jogadores sem clube são contratados rápido.` : "";
  const serieC = naSerieC(G).length ? `Caíram para a Série C e ficam fora das competições em ${G.temp + 1}: ${naSerieC(G).map(nomeC).join(", ")}${nSai ? ` (${nSai === 1 ? "1 jogador já saiu" : `${nSai} jogadores já saíram`}: os outros clubes levam os melhores por bem menos)` : ""}.${G.voltaC?.length ? ` Voltam da Série C: ${G.voltaC.map(nomeC).join(", ")}.` : ""}` : "";
  G.aviso = [G.aviso, `A categoria de base revelou ${G.base.length} jovens: promova ou libere na aba Mercado.`, serieC, anunciosApo(G, decidirAposentadorias(G, G.temp + 1))].filter(Boolean).join(" ");
}
// um dia da pré-temporada: a IA negocia e faz propostas pelos seus jogadores
export function avancarDia(G: Jogo): void {
  processarNegociacoes(G);
  pesoIA(G, 0.2);
  turnoIA(G, 0.15);
  livresIA(G, G.merc!.dia / G.merc!.dias);
  if (G.voltaC?.length) emprestimosIA(G, 0.35);
  propostasIA(G, 1);
  G.merc!.dia++;
}
// fecha a janela: completa elencos abaixo do mínimo com agentes livres (o seu também, avisando)
export function completarElencos(G: Jogo): string[] {
  const meus: string[] = [];
  for (const s of G.div.A.concat(G.div.B)) {
    const c = contaSetor(G, s);
    for (const st of SETS) while (c[st] < ECO.minSetor[st]) {
      const p = doClube(G, LIVRE).filter(x => x.s === st).sort((a, b) => b.ce - a.ce)[0]; if (!p) break;
      transferir(G, p, s, 0); c[st]++; if (s === G.clube) meus.push(p.n);
    }
  }
  return meus;
}

export function iniciarTemporada(G: Jogo): void {
  // fim da pré-temporada: as últimas respostas; quem não renovou sai de graça; elencos abaixo do mínimo completam com
  // agentes livres; o aviso resume as chegadas e saídas
  G.aviso = ""; processarNegociacoes(G); const resp = G.aviso; fecharJanela(G);
  const venc = elencoDe(G, G.clube).filter(p => p.ct != null && p.ct <= G.temp); for (const p of venc) liberar(G, p);
  livresIA(G, 1);  // ninguém bom fica sem clube se há clube com necessidade e dinheiro
  const novos = completarElencos(G), t1 = G.temp + 1, mov = (G.transf || []).filter(x => x[0] === t1 && x[1] === 0);
  const nomes = (l: Jogador[]) => l.slice(0, 4).map(p => p.n).join(", ") + (l.length > 4 ? ` e mais ${l.length - 4}` : "");
  const cheg = mov.filter(x => x[4] === G.clube).map(x => G.P[x[2]]), sai = mov.filter(x => x[3] === G.clube && x[4] !== LIVRE).map(x => G.P[x[2]]).concat(venc);
  const obra = aplicarObras(G, t1), man = [obra, cobrarManutencao(G, t1)].filter(Boolean).join(" ");
  G.aviso = `Começa a temporada ${t1}.` + (cheg.length ? ` Chegaram ${cheg.length}: ${nomes(cheg)}.` : "") + (sai.length ? ` Saíram ${sai.length}: ${nomes(sai)}.` : "") +
    (novos.length ? ` Para completar o elenco, chegaram sem custo: ${novos.join(", ")}.` : "") + (man ? " " + man : "") + ` Caixa: ${reais(G.cx[G.clube])}.` + (resp ? " " + resp : "");
  { const ult = elencoDe(G, G.clube).filter(p => p.apo === t1).sort((a, b) => b.ce - a.ce); if (ult.length) G.aviso += ` Última temporada da carreira de ${ult.map(p => `${p.n} (${idadeEm(p, t1)} anos)`).join(", ")}.`; }
  for (const p of G.P) Object.assign(p, {am: 0, sus: 0, les: 0, g: 0, j: 0, ca: 0, cv: 0, as: 0, kj: 0, kg: 0, ka: 0, kam: 0, kvm: 0, kac: 0, ksus: 0, lv: 0});
  G.kj = {};
  numerarTodos(G, true);  // números da temporada: os de mais overall escolhem primeiro
  // carreira que começou na pré-temporada (nenhuma temporada jogada): a tabela e a Copa sorteadas no começo continuam
  const comeco = !G.hist.length && !!G.copa && G.copa.fase === 0 && !G.copa.res.length;
  G.temp++; G.rod = 0; G.fase = "liga"; if (!comeco) G.seed = Math.floor(Math.random() * 1e9); G.camp = []; G.po = null; G.ult = null; G.resumo = null; G.draft = null;
  G.nt = {}; G.seq = {}; G.manch = null; G.copaUlt = null; G.copaManch = null; G.posH = [];
  for (const p of G.P) p.dg = 0;
  G.merc = null; G.final = null; G.ofertas = []; G.transf = (G.transf || []).filter(x => x[0] === G.temp);
  if (G.voltaC) delete G.voltaC;
  zerarTabela(G);
  if (!comeco) G.copa = novaCopa(G);
  G.esc = escalarAuto(G, G.clube, G.form);
  if (!G.pat || G.pat.temp !== G.temp) novasOfertasPat(G, G.temp);
  patrociniosIA(G);
  if (!G.pat.ok) G.aviso += " Escolha o patrocínio da temporada na aba Mercado antes da rodada 1.";
  G.dir = novaDiretoria(G); G.aviso += ` Metas da diretoria: ${G.dir.liga.txt}${G.dir.copa ? `, ${G.dir.copa.txt} na Copa` : ""} e ${G.dir.fin.txt} (aba Carreira).`;
}
// tudo automático (simulação e testes)
export function novaTemporada(G: Jogo): void {
  entressafra(G);
  while (G.merc!.dia < G.merc!.dias) avancarDia(G);
  iniciarTemporada(G);
}
// artigos dos clubes ("a Tempestade", "a Ventania"): usados nas manchetes e no narrador
// (FEM: vem do conjunto de dados, em src/data)
export const artC = (s: Sigla): string => (FEM.has(s) ? "a " : "o ") + nomeC(s), doC = (s: Sigla): string => (FEM.has(s) ? "da " : "do ") + nomeC(s), noC = (s: Sigla): string => (FEM.has(s) ? "na " : "no ") + nomeC(s);
