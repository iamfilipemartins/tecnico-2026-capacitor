// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CLUBES} from "../data/base.ts";
import {doClube, idadeEm, rng} from "./nucleo.ts";
import {divDe, forcaTime, naSerieC} from "./temporada.ts";
import {SETS, clamp, ultimaTemp} from "./entressafra.ts";
import {BASE_C, ECO, LIVRE, anoBase, contaSetor, elencoDe, folhaMes, insatisfeito, r1, r5, receitaEst, salMercado, titularDe, valorDe} from "./mercado.ts";
import {VENDA_C, janelaAberta, janelaN, liberar, mapaElencos, minimoVenda, movidos, rodTransf, transferir} from "./negociacao.ts";
import {emprestar, emprestavel} from "./emprestimos.ts";
import {fatorSal, salClube} from "./financas.ts";
import type {Jogador, Jogo, PorClube, PorSetor, Sigla} from "../tipos.ts";
import type {MapaElencos} from "./negociacao.ts";

/** chegadas de um clube na janela: compras pagas e total (com quem veio sem clube) */
export interface Chegadas {
  pagos: number;
  total: number;
}
/** o que a IA olha num clube para contratar quem está sem clube (livresIA) */
interface DadosLivres {
  /** tamanho do elenco e quantos há em cada setor */
  n: number;
  c: PorSetor;
  /** força do titular mais fraco de cada setor */
  fraco: PorSetor;
  /** folha (mil por mês), teto da folha e teto para os bons */
  folha: number;
  teto: number;
  tetoBom: number;
  /** fator de salário do clube e força do time titular */
  ks: number;
  xi: number;
}

// ---------- a IA no mercado ----------
// chegadas do clube na janela atual (pré-temporada ou meio do ano)
export function chegadasJanela(G: Jogo): PorClube<Chegadas> {
  const pre = G.fase === "mercado", t = anoBase(G), n: PorClube<Chegadas> = {};
  for (const x of G.transf || []) if (x[0] === t && (pre ? x[1] === 0 : x[1] > 0) && x[4] !== LIVRE) { const k = x[4]; n[k] ||= {pagos: 0, total: 0}; n[k].total++; if (x[5] > 0) n[k].pagos++; }
  return n;
}
// cada clube cobre o setor com gente de menos (até o alvo) e, de vez em quando, busca um reforço que seja bem melhor que o
// titular mais fraco. Por janela: na pré-temporada, até 2 compras (3 ou 4 para quem tem muito caixa) e 5 reforços; no meio
// do ano, 1 compra e 2 reforços. Paga o mínimo que o vendedor aceita (destaques custam o dobro do valor; negociáveis, menos)
export function turnoIA(G: Jogo, chance: number): void {
  const clubes = G.div.A.concat(G.div.B).filter(s => s !== G.clube), mov = movidos(G), pre = G.fase === "mercado";
  for (const x of G.neg || []) if (x.st === "acordo") mov.add(x.id);
  let M = mapaElencos(G); const ch = chegadasJanela(G);
  for (const s of clubes) {
    // quem volta da Série C chega com o elenco desfeito: na pré-temporada, mais compras e chegadas (sempre dentro do caixa e da folha)
    const volta = pre && !!G.voltaC?.includes(s);
    const rec = receitaEst(G, s), rico = clamp((G.cx[s] ?? 0) / rec, 0, 2), ks = fatorSal(G, s), lim = volta ? {pagos: rico > 1 ? 5 : 4, total: 10, teto: 14} : pre ? {pagos: rico > 1.5 ? 4 : rico > 1 ? 3 : 2, total: 5, teto: 8} : {pagos: 1, total: 2, teto: 3};
    for (let k = 0; k < 3; k++) {
      const feito = ch[s] || {pagos: 0, total: 0}, el = elencoDe(G, s), c = contaSetor(G, s), n = el.length, folha = folhaMes(G, s);
      const falta = SETS.filter(st => c[st] < ECO.alvoSetor[st]).sort((a, b) => (c[a] - ECO.alvoSetor[a]) - (c[b] - ECO.alvoSetor[b]));
      // reforço: até 5 chegadas na pré-temporada (2 no meio do ano); para completar o elenco até o alvo, até 8 (3); abaixo do
      // mínimo de um setor, sem limite
      const urgente = SETS.some(st => c[st] < ECO.minSetor[st]);
      if (n >= ECO.max || (feito.total >= lim.teto && !urgente) || (!falta.length && (feito.total >= lim.total || (k > 0 && !volta) || n >= ECO.max - 4 || rng() > chance * (1 + rico) * (volta ? 3 : 1)))) break;
      const reserva = folha * 3 / 1000, verba = (G.cx[s] ?? 0) - reserva, tetoFolha = (rec * (falta.length ? 1.05 : 0.9) + Math.max(0, (G.cx[s] ?? 0) - rec / 2) * 0.5) * 1000 / 12;
      const xi = forcaTime(G, s), fraco = {} as PorSetor;  // preenchido logo abaixo, setor a setor
      for (const st of SETS) { const ps = el.filter(p => p.s === st).sort((a, b) => b.ce - a.ce), q = {G: 1, D: 4, M: 4, A: 2}[st]; fraco[st] = ps[q - 1]?.ce ?? 40; }
      const st = falta[0] || SETS.slice().sort((a, b) => fraco[a] - fraco[b])[0];
      const minimo = falta.length ? Math.min(fraco[st], xi) - 14 : fraco[st] + (rico > 1 ? 2 : 3), podePagar = feito.pagos < lim.pagos;
      let melhor: [p: Jogador, preco: number] | null = null, nota = -Infinity;
      for (const p of G.P) {
        if (p.s !== st || p.c === s || p.c === G.clube || p.c === BASE_C || p.ep || mov.has(p.id) || p.ce < minimo || p.ce > xi + 10) continue;
        if (p.c !== LIVRE && !podePagar) continue;
        const preco = p.c === LIVRE ? 0 : minimoVenda(G, p, M);
        if (!isFinite(preco) || preco > verba) continue;
        const sal = salClube(G, s, p, null, ks); if (folha + sal > tetoFolha) continue;
        const v = p.ce - preco * 0.08 - (p.c === LIVRE ? 0 : 1) + (M.get(p.id)?.neg ? 1.5 : 0) - (falta.length ? sal / 60 : 0) + rng() * 2;
        if (v > nota) { nota = v; melhor = [p, preco]; }
      }
      // sem ninguém que caiba e com o setor no mínimo: o agente livre mais barato que sirva
      if (!melhor && c[st] <= ECO.minSetor[st]) { const p = doClube(G, LIVRE).filter(x => x.s === st && x.ce >= xi - 20).sort((a, b) => salMercado(G, a) - salMercado(G, b))[0]; if (p) melhor = [p, 0]; }
      if (!melhor) break;
      const [p, preco] = melhor;
      transferir(G, p, s, preco, salClube(G, s, p, null, ks)); mov.add(p.id); M = mapaElencos(G);
      ch[s] = {pagos: feito.pagos + (preco > 0 ? 1 : 0), total: feito.total + 1};
    }
  }
}
// agentes livres: os clubes com necessidade (ele melhora o time titular ou cobre um setor com gente de menos) e dinheiro
// (o salário cabe na folha) disputam os bons jogadores sem clube; o de maior interesse leva. Na pré-temporada, a chance de
// fechar sobe a cada dia (frac, de 0 a 1) e é maior para os melhores; com frac 1 (o começo da temporada), quem tem clube
// interessado assina. Quem já está em acordo com você fica de fora; quem só tem uma proposta sua pode ser contratado antes.
export function livresIA(G: Jogo, frac: number): number {
  const clubes = G.div.A.concat(G.div.B).filter(s => s !== G.clube), mov = movidos(G), ch = chegadasJanela(G), cache: PorClube<DadosLivres> = {};
  const volta = new Set(G.fase === "mercado" ? G.voltaC || [] : []);  // quem voltou da Série C: mais chegadas e preferência
  for (const x of G.neg || []) if (x.st === "acordo") mov.add(x.id);
  const dados = (s: Sigla): DadosLivres => cache[s] ||= (() => {
    const el = elencoDe(G, s), fraco = {} as PorSetor, rec = receitaEst(G, s);
    for (const st of SETS) { const ps = el.filter(p => p.s === st).sort((a, b) => b.ce - a.ce), q = {G: 1, D: 4, M: 4, A: 2}[st]; fraco[st] = ps[q - 1]?.ce ?? 40; }
    // na janela, até 90% da receita (mais parte do caixa que sobra): fica folga para as compras e os empréstimos; no começo da
    // temporada (frac 1, a janela da pré-temporada acabou), os bons que sobraram cabem até 105% da receita
    const ult = frac >= 1, sobra = Math.max(0, (G.cx[s] ?? 0) - rec / 2), teto = (rec * (ult ? 1.05 : 0.9) + sobra * (ult ? 0.5 : 0.3)) * 1000 / 12;
    return {n: el.length, c: contaSetor(G, s), fraco, folha: folhaMes(G, s), teto, tetoBom: (rec * 1.05 + sobra * 0.6) * 1000 / 12, ks: fatorSal(G, s), xi: forcaTime(G, s)};
  })();
  const livres = doClube(G, LIVRE).filter(p => !mov.has(p.id)).sort((a, b) => b.ce - a.ce);
  let n = 0;
  for (const p of livres) {
    let melhor: [s: Sigla, sal: number] | null = null, nota = -Infinity;
    const idade = idadeEm(p, anoBase(G)) ?? 27, promessa = idade <= 22 && p.pot >= 80, bom = p.ce >= 76 || promessa;
    for (const s of clubes) {
      if (apertado(G, s) || (ch[s]?.total || 0) >= (bom ? 10 : 8) + (volta.has(s) ? 6 : 0)) continue;
      const d = dados(s); if (d.n >= ECO.max) continue;
      const ganho = p.ce - d.fraco[p.s], falta = d.c[p.s] < ECO.alvoSetor[p.s];
      if (ganho < 1 && !(falta && p.ce >= d.xi - 12) && !(promessa && d.n < ECO.max - 2)) continue;
      const sal = r5(salClube(G, s, p, null, d.ks) * (1 - 0.4 * frac)); if (d.folha + sal > (bom ? d.tetoBom : d.teto)) continue;
      const v = Math.max(ganho, 0) + (falta ? 3 : 0) + (promessa ? (p.pot - 78) * 0.4 : 0) + (divDe(G, s) === "A" ? 2 : 0) + (volta.has(s) ? 3 : 0) + d.xi * 0.05 + rng() * 3;
      if (v > nota) { nota = v; melhor = [s, sal]; }
    }
    if (!melhor) continue;
    // ainda não fechou hoje: os bons fecham logo (um 85 tem uns 75% de chance já no 1º dia)
    const q = Math.max(p.ce - 70, promessa ? p.pot - 74 : 0);
    if (frac < 1 && rng() >= clamp(0.1 + 0.5 * frac + q * 0.04, 0.05, 0.95)) continue;
    const [s, sal] = melhor;
    transferir(G, p, s, 0, sal); mov.add(p.id); delete cache[s]; n++;
    ch[s] = {pagos: ch[s]?.pagos || 0, total: (ch[s]?.total || 0) + 1};
  }
  return n;
}
// contratação de peso: o clube com dinheiro sobrando no caixa (fora uma reserva de 3 meses de folha e 15% da receita) vai
// atrás de um craque que entre no time titular e paga o preço; uma por janela em cada clube. A chance cresce com a sobra: quem
// tem sobrando uma receita inteira quase sempre faz a sua na pré-temporada
export function pesoIA(G: Jogo, chance: number): number {
  const clubes = G.div.A.concat(G.div.B).filter(s => s !== G.clube), mov = movidos(G), j = janelaN(anoBase(G), rodTransf(G));
  for (const x of G.neg || []) if (x.st === "acordo") mov.add(x.id);
  let M: MapaElencos | null = null, n = 0; G.peso ||= {};
  for (const s of clubes) {
    if (G.peso[s] === j || apertado(G, s)) continue;
    const rec = receitaEst(G, s), folha = folhaMes(G, s), verba = (G.cx[s] ?? 0) - folha * 3 / 1000 - rec * 0.15;
    if (verba < Math.max(8, rec * 0.2) || rng() > chance * clamp(verba / rec, 0.3, 1.5)) continue;
    const el = elencoDe(G, s); if (el.length >= ECO.max) continue;
    M ||= mapaElencos(G);
    const xi = forcaTime(G, s), ks = fatorSal(G, s), fraco = {} as PorSetor;
    for (const st of SETS) { const ps = el.filter(p => p.s === st).sort((a, b) => b.ce - a.ce), q = {G: 1, D: 4, M: 4, A: 2}[st]; fraco[st] = ps[q - 1]?.ce ?? 40; }
    let melhor: [p: Jogador, preco: number, sal: number] | null = null, nota = -Infinity;
    for (const p of G.P) {
      if (p.c === s || p.c === G.clube || p.c === LIVRE || p.c === BASE_C || !CLUBES[p.c] || p.ep || mov.has(p.id)) continue;
      const ganho = p.ce - fraco[p.s]; if (ganho < 4 || p.ce < xi + 1) continue;
      const idade = idadeEm(p, anoBase(G)) ?? 27; if (idade > 32 || ultimaTemp(G, p)) continue;
      const preco = minimoVenda(G, p, M); if (!isFinite(preco) || preco > verba) continue;
      // salário: cabe na receita ou no caixa que sobra depois da compra (o clube rico banca a folha alta com o caixa)
      const sal = salClube(G, s, p, null, ks); if ((folha + sal) * 12 / 1000 > rec * 1.1 + Math.max(0, (G.cx[s] ?? 0) - preco - rec * 0.3) * 0.7) continue;
      const v = ganho * 1.2 + (p.ce - xi) * 0.8 - preco / verba * 4 + (idade <= 26 ? 2 : idade >= 30 ? -2 : 0) + rng() * 2;
      if (v > nota) { nota = v; melhor = [p, preco, sal]; }
    }
    if (!melhor) continue;
    const [p, preco, sal] = melhor;
    transferir(G, p, s, preco, sal); mov.add(p.id); M = null; G.peso[s] = j; n++;
  }
  return n;
}
// clube no aperto (caixa negativo, ou folha bem acima da receita sem caixa para cobrir) vende quem ganha mais: para um clube
// que possa pagar; sem comprador e com o caixa negativo, dispensa um reserva caro
export const apertado = (G: Jogo, s: Sigla): boolean => { const f = folhaMes(G, s) * 12 / 1000; return G.cx[s] < 0 || (f > receitaEst(G, s) * 1.05 && G.cx[s] < f / 2); };
export function vendasForcadas(G: Jogo): void {
  const clubes = G.div.A.concat(G.div.B).filter(s => s !== G.clube);
  // vendem também os clubes na Série C (que não compram)
  for (const s of clubes.concat(naSerieC(G))) for (let k = 0; k < 3 && apertado(G, s); k++) {
    const c = contaSetor(G, s), mov = movidos(G), el = elencoDe(G, s).filter(p => c[p.s] > ECO.minSetor[p.s] && !mov.has(p.id) && !p.ep).sort((a, b) => b.sal * (titularDe(G, b) ? 0.6 : 1) - a.sal * (titularDe(G, a) ? 0.6 : 1));
    let feito = false;
    for (const p of el.slice(0, 4)) {
      const v = valorDe(G, p), sal = salMercado(G, p);
      const comp = clubes.filter(b => b !== s && !apertado(G, b) && elencoDe(G, b).length < ECO.max && (G.cx[b] ?? 0) - folhaMes(G, b) * 3 / 1000 >= v && folhaMes(G, b) + sal <= receitaEst(G, b) * 0.9 * 1000 / 12 && forcaTime(G, b) <= p.ce + 6)
        .sort((a, b) => (G.cx[b] ?? 0) - (G.cx[a] ?? 0))[0];
      if (comp) { transferir(G, p, comp, v); feito = true; break; }
    }
    if (!feito) { const p = el.find(x => !titularDe(G, x)); if (p && G.cx[s] < 0) { G.cx[s] = r1(G.cx[s] - p.sal * ECO.multa / 1000); liberar(G, p); } else break; }
  }
}
// clubes que querem o jogador: falta gente no setor ou ele seria titular; com caixa e folha para pagar
export function interessados(G: Jogo, p: Jogador, v: number): Sigla[] {
  return G.div.A.concat(G.div.B).filter(s => {
    if (s === G.clube || s === p.c || elencoDe(G, s).length >= ECO.max) return false;
    const folha = folhaMes(G, s), rec = receitaEst(G, s);
    if ((G.cx[s] ?? 0) - folha * 3 / 1000 < v || folha + salClube(G, s, p) > (rec * 0.95 + Math.max(0, (G.cx[s] ?? 0) - rec / 2) * 0.5) * 1000 / 12) return false;
    const ps = elencoDe(G, s).filter(x => x.s === p.s).sort((a, b) => b.ce - a.ce), q = {G: 1, D: 4, M: 4, A: 2}[p.s];
    return ps.length < ECO.alvoSetor[p.s] || p.ce >= (ps[q - 1]?.ce ?? 40) + 2;
  }).sort((a, b) => (G.cx[b] ?? 0) - (G.cx[a] ?? 0));
}
// propostas da IA pelos seus jogadores, só com a janela aberta. Os negociáveis recebem bem mais (e mais baixas); os outros,
// de vez em quando, com valor acima do de mercado para convencer (destaque, raramente). Cada clube tem um teto que não mostra
export function propostasIA(G: Jogo, chance: number): void {
  if (!janelaAberta(G)) return;
  const M = mapaElencos(G), mov = movidos(G);
  for (const p of elencoDe(G, G.clube)) {
    if (G.ofertas.length >= 4) break;
    if (p.ep || mov.has(p.id) || G.ofertas.some(o => o.id === p.id) || valorDe(G, p) < 0.3) continue;
    const e = M.get(p.id), lst = e?.neg, chs = lst ? 0.35 : chance * (e?.chave ? 0.006 : 0.012) * (insatisfeito(G, p) ? 2.5 : 1);
    if (rng() > chs) continue;
    const v = valorDe(G, p), comp = interessados(G, p, v * (lst ? 0.8 : 1)); if (!comp.length) continue;
    const s = comp[Math.floor(rng() * Math.min(5, comp.length))];
    const max = r1(Math.min((G.cx[s] ?? 0) - folhaMes(G, s) * 3 / 1000, v * (lst ? 1 : 1.25) * (e?.chave ? 1.25 : 1) * (0.92 + 0.25 * rng())));
    const ini = r1(Math.min(max, v * (lst ? 0.7 + 0.2 * rng() : 0.95 + 0.2 * rng())));
    G.ofertas.push({id: p.id, clube: s, v: ini, max, ate: 2, st: "nova"});
  }
}
// quem cai para a Série C perde os melhores: na pré-temporada, os clubes das Séries A e B que precisam e podem pagar levam os
// 8 mais fortes por 60% do valor (os 3 primeiros com 85% de chance; os outros, 65%); sem comprador, os 3 primeiros rescindem e
// saem sem custo. Ninguém sai se deixar o setor abaixo do mínimo. Devolve quantos saíram de cada clube
export function debandada(G: Jogo): PorClube<number> {
  const sairam: PorClube<number> = {};
  for (const s of naSerieC(G)) {
    if (s === G.clube) continue;
    sairam[s] = 0;
    elencoDe(G, s).filter(p => !p.ep).sort((a, b) => b.ce - a.ce).slice(0, 8).forEach((p, i) => {
      if (contaSetor(G, s)[p.s] <= ECO.minSetor[p.s] || rng() > (i < 3 ? 0.85 : 0.65)) return;
      const v = r1(valorDe(G, p) * VENDA_C), comp = interessados(G, p, v);
      if (comp.length) transferir(G, p, comp[Math.floor(rng() * Math.min(3, comp.length))], v);
      else if (i < 3) liberar(G, p); else return;
      sairam[s]++;
    });
  }
  return sairam;
}
// quem volta da Série C também reforça com empréstimos: reservas de clubes das Séries A e B que entrariam no time titular,
// com o salário (pago por quem recebe) dentro do orçamento; até 3 por clube na pré-temporada
export function emprestimosIA(G: Jogo, chance: number): number {
  const vs = (G.voltaC || []).filter(s => s !== G.clube && G.div.B.includes(s)); if (!vs.length || G.fase !== "mercado") return 0;
  const M = mapaElencos(G), mov = movidos(G), t = anoBase(G); let n = 0;
  for (const x of G.neg || []) if (x.st === "acordo") mov.add(x.id);
  for (const s of vs) {
    const el = elencoDe(G, s), ja = (G.transf || []).filter(x => x[0] === t && x[1] === 0 && x[4] === s && x[6]).length;
    if (ja >= 3 || el.length >= ECO.max || apertado(G, s) || rng() > chance) continue;
    const rec = receitaEst(G, s), folha = folhaMes(G, s), teto = (rec * 1.05 + Math.max(0, (G.cx[s] ?? 0) - rec / 2) * 0.5) * 1000 / 12, fraco = {} as PorSetor;
    for (const st of SETS) { const ps = el.filter(p => p.s === st).sort((a, b) => b.ce - a.ce), q = {G: 1, D: 4, M: 4, A: 2}[st]; fraco[st] = ps[q - 1]?.ce ?? 40; }
    let melhor: Jogador | null = null, nota = -Infinity;
    for (const p of G.P) {
      if (p.c === s || p.c === G.clube || p.c === LIVRE || p.c === BASE_C || !CLUBES[p.c] || p.ep || mov.has(p.id) || G.div.C?.includes(p.c)) continue;
      if (p.ce < fraco[p.s] + 2 || folha + (p.sal || 0) > teto || !emprestavel(G, p, M)) continue;
      const v = p.ce - fraco[p.s] - (p.sal || 0) / 100 + rng() * 2;
      if (v > nota) { nota = v; melhor = p; }
    }
    if (melhor) { emprestar(G, melhor, s); mov.add(melhor.id); n++; }
  }
  return n;
}
