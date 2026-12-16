// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {FEM} from "@dados";
import {CLUBES} from "../data/base.js";
import {escalarAuto, idadeEm} from "./nucleo.js";
import {zerarTabela} from "./tabela.js";
import {divDe} from "./temporada.js";
import {SETS, anunciosApo, decidirAposentadorias, entressafra} from "./entressafra.js";
import {ECO, LIVRE, anosContrato, contaSetor, elencoDe, insatisfeito, numerarTodos, porte, r5, valorDe} from "./mercado.js";
import {liberar, mapaElencos, transferir} from "./negociacao.js";
import {apertado, livresIA, pesoIA, propostasIA, turnoIA, vendasForcadas} from "./ia-mercado.js";
import {processarNegociacoes, reais} from "./propostas.js";
import {aplicarObras, cobrarManutencao, fatorSal, salClube, segurarDestaques} from "./financas.js";
import {novaBase} from "./categoria-base.js";
import {fecharJanela} from "./emprestimos.js";
import {novasOfertasPat, patrociniosIA} from "./patrocinio.js";
import {novaCopa} from "./copa.js";
import {novaDiretoria} from "./diretoria.js";
import {nomeC} from "../texto.js";

// ---------- pré-temporada (janela de transferências no lugar do draft) ----------
// contratos que acabam: a IA renova quem quer (titulares, jovens com potencial, quem não é veterano demais); os seus que
// você não renovou saem de graça. Elencos acima do limite liberam os de menor valor.
// seus contratos que terminam no fim da temporada
export const vencendo = G => elencoDe(G, G.clube).filter(p => !p.ep && p.ct != null && p.ct <= G.temp).sort((a, b) => b.ce - a.ce);
export function fimContratos(G) {
  const M = mapaElencos(G), ks = {};
  for (const p of G.P) {
    if (p.c === LIVRE || !CLUBES[p.c] || p.c === G.clube || p.ct == null || p.ct > G.temp) continue;
    const i = idadeEm(p, G.temp + 1) ?? 27, e = M.get(p.id), bom = p.ce >= 74 || (i <= 23 && p.pot >= 80);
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
export function abrirPreTemporada(G) {
  const venc = fimContratos(G); segurarDestaques(G); novaBase(G);
  G.fase = "mercado"; G.merc = {dia: 1, dias: ECO.dias}; G.ofertas = []; fecharJanela(G);
  for (const s of G.div.A.concat(G.div.B)) { G.cx[s] ??= ECO.caixa0[divDe(G, s)][porte(s)]; const el = elencoDe(G, s); if (s !== G.clube && el.length > ECO.max) { const c = contaSetor(G, s); el.filter(p => c[p.s] > ECO.minSetor[p.s]).sort((a, b) => valorDe(G, a) - valorDe(G, b)).slice(0, el.length - ECO.max).forEach(p => liberar(G, p)); } }
  vendasForcadas(G);
  novasOfertasPat(G, G.temp + 1);
  const n = venc.length;
  G.aviso = n ? `Fim de contrato: ${venc.slice(0, 6).map(p => p.n).join(", ")}${n > 6 ? ` e mais ${n - 6}` : ""} ${n === 1 ? "virou agente livre" : "viraram agentes livres"}. Para trazer de volta, faça uma proposta na aba Mercado (Mostrar: Sem clube), disputando com os outros clubes: os bons jogadores sem clube são contratados rápido.` : "";
  G.aviso = [G.aviso, `A categoria de base revelou ${G.base.length} jovens: promova ou libere na aba Mercado.`, anunciosApo(G, decidirAposentadorias(G, G.temp + 1))].filter(Boolean).join(" ");
}
// um dia da pré-temporada: a IA negocia e faz propostas pelos seus jogadores
export function avancarDia(G) {
  processarNegociacoes(G);
  pesoIA(G, 0.2);
  turnoIA(G, 0.15);
  livresIA(G, G.merc.dia / G.merc.dias);
  propostasIA(G, 1);
  G.merc.dia++;
}
// fecha a janela: completa elencos abaixo do mínimo com agentes livres (o seu também, avisando)
export function completarElencos(G) {
  const meus = [];
  for (const s of G.div.A.concat(G.div.B)) {
    const c = contaSetor(G, s);
    for (const st of SETS) while (c[st] < ECO.minSetor[st]) {
      const p = G.P.filter(x => x.c === LIVRE && x.s === st).sort((a, b) => b.ce - a.ce)[0]; if (!p) break;
      transferir(G, p, s, 0); c[st]++; if (s === G.clube) meus.push(p.n);
    }
  }
  return meus;
}

export function iniciarTemporada(G) {
  // fim da pré-temporada: as últimas respostas; quem não renovou sai de graça; elencos abaixo do mínimo completam com
  // agentes livres; o aviso resume as chegadas e saídas
  G.aviso = ""; processarNegociacoes(G); const resp = G.aviso; fecharJanela(G);
  const venc = elencoDe(G, G.clube).filter(p => p.ct != null && p.ct <= G.temp); for (const p of venc) liberar(G, p);
  livresIA(G, 1);  // ninguém bom fica sem clube se há clube com necessidade e dinheiro
  const novos = completarElencos(G), t1 = G.temp + 1, mov = (G.transf || []).filter(x => x[0] === t1 && x[1] === 0);
  const nomes = l => l.slice(0, 4).map(p => p.n).join(", ") + (l.length > 4 ? ` e mais ${l.length - 4}` : "");
  const cheg = mov.filter(x => x[4] === G.clube).map(x => G.P[x[2]]), sai = mov.filter(x => x[3] === G.clube && x[4] !== LIVRE).map(x => G.P[x[2]]).concat(venc);
  const obra = aplicarObras(G, t1), man = [obra, cobrarManutencao(G, t1)].filter(Boolean).join(" ");
  G.aviso = `Começa a temporada ${t1}.` + (cheg.length ? ` Chegaram ${cheg.length}: ${nomes(cheg)}.` : "") + (sai.length ? ` Saíram ${sai.length}: ${nomes(sai)}.` : "") +
    (novos.length ? ` Para completar o elenco, chegaram sem custo: ${novos.join(", ")}.` : "") + (man ? " " + man : "") + ` Caixa: ${reais(G.cx[G.clube])}.` + (resp ? " " + resp : "");
  { const ult = elencoDe(G, G.clube).filter(p => p.apo === t1).sort((a, b) => b.ce - a.ce); if (ult.length) G.aviso += ` Última temporada da carreira de ${ult.map(p => `${p.n} (${idadeEm(p, t1)} anos)`).join(", ")}.`; }
  for (const p of G.P) Object.assign(p, {am: 0, sus: 0, les: 0, g: 0, j: 0, ca: 0, cv: 0, as: 0, kj: 0, kg: 0, ka: 0, kam: 0, kvm: 0, kac: 0, ksus: 0, lv: 0});
  G.kj = {};
  numerarTodos(G, true);  // números da temporada: os de mais overall escolhem primeiro
  G.temp++; G.rod = 0; G.fase = "liga"; G.seed = Math.floor(Math.random() * 1e9); G.camp = []; G.po = null; G.ult = null; G.resumo = null; G.draft = null;
  G.nt = {}; G.seq = {}; G.manch = null; G.copaUlt = null; G.copaManch = null; G.posH = [];
  for (const p of G.P) p.dg = 0;
  G.merc = null; G.final = null; G.ofertas = []; G.transf = (G.transf || []).filter(x => x[0] === G.temp);
  zerarTabela(G);
  G.copa = novaCopa(G);
  G.esc = escalarAuto(G, G.clube, G.form);
  if (!G.pat || G.pat.temp !== G.temp) novasOfertasPat(G, G.temp);
  patrociniosIA(G);
  if (!G.pat.ok) G.aviso += " Escolha o patrocínio da temporada na aba Mercado antes da rodada 1.";
  G.dir = novaDiretoria(G); G.aviso += ` Metas da diretoria: ${G.dir.liga.txt}${G.dir.copa ? `, ${G.dir.copa.txt} na Copa` : ""} e ${G.dir.fin.txt} (aba Carreira).`;
}
// tudo automático (simulação e testes)
export function novaTemporada(G) {
  entressafra(G);
  while (G.merc.dia < G.merc.dias) avancarDia(G);
  iniciarTemporada(G);
}
// artigos dos clubes ("a Tempestade", "a Ventania"): usados nas manchetes e no narrador
// (FEM: vem do conjunto de dados, em src/data)
export const artC = s => (FEM.has(s) ? "a " : "o ") + nomeC(s), doC = s => (FEM.has(s) ? "da " : "do ") + nomeC(s), noC = s => (FEM.has(s) ? "na " : "no ") + nomeC(s);
