// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {NOMES} from "@dados";
import {rng} from "./nucleo.js";
import {divDe, forcaTime} from "./temporada.js";
import {porte, r1} from "./mercado.js";
import {reais} from "./propostas.js";

// ---------- patrocínio: uma temporada por vez, com ofertas que crescem com a força do time titular ----------
// nomes inventados de patrocinadores
export const PATROC = ["Banco Tucano", "Jabuti Seguros", "Capivara Telecom", "Carcará Logística", "Sabiá Alimentos", "Lobo-Guará Energia", "Arara Turismo", "Mico-Leão Construtora", "Seriema Farmácias", "Quati Calçados", "Ariranha Bebidas", "Tamanduá Tech"];
// valor base por temporada (R$ mi): cresce com a força do time titular (força 70: uns 6 mi; 80: 15 mi; 87: 28 mi); torcida maior ajuda um pouco
export const patBase = (G, s) => r1(15 * Math.exp((forcaTime(G, s) - 80) * 0.09) * (0.85 + 0.075 * porte(s)));
export const OBJ_TXT = {top4: "terminar entre os 4 primeiros", top10: "terminar entre os 10 primeiros", fica: "não cair", sobe: "subir para a Série A"};
// meta do bônus, pela posição do time entre os mais fortes da divisão
export function objetivoDe(G, s) {
  const d = divDe(G, s), r = G.div[d].map(x => [x, forcaTime(G, x)]).sort((a, b) => b[1] - a[1]).findIndex(x => x[0] === s) + 1;
  return d === "A" ? (r <= 4 ? "top4" : r <= 10 ? "top10" : "fica") : (r <= 6 ? "sobe" : "top10");
}
export const objCumprido = (obj, pos, subiu) => obj === "top4" ? pos <= 4 : obj === "top10" ? pos <= 10 : obj === "fica" ? pos <= 16 : !!subiu;
// quatro ofertas por temporada: sempre uma de valor fixo e mais três de tipos sorteados. Os valores mudam bastante de um ano
// para o outro: o mercado de patrocínio (clima) sobe ou desce para todos, e cada proposta vem com as suas condições (parte
// fixa e bônus sorteados), então o contrato mais vantajoso muda de temporada para temporada
export const PAT_TIPOS = {fixo: "Valor fixo", meta: "Meta no campeonato", vit: "Por vitória", gols: "Por gol", copa: `${NOMES.copa}`, titulo: "Título", luvas: "Luvas na assinatura", bienal: "Duas temporadas"};
export const PAT_BONUS = new Set(["meta", "vit", "gols", "copa", "titulo"]);
export const sortEntre = (a, b) => a + (b - a) * rng();
export function novasOfertasPat(G, temp) {
  const clima = Math.round((0.78 + 0.22 * (rng() + rng())) * 100) / 100, ant = G.pat?.ok;  // de 0,78 a 1,22; perto de 1 é o mais comum
  // contrato de duas temporadas assinado no ano anterior (pelo mesmo clube): segue valendo, com o mesmo valor
  if (ant?.ate >= temp && ant.c === G.clube) { G.pat = {temp, clima, of: [], ok: {...ant, bon: 0, ano2: 1, auto: 0}}; return; }
  const tipos = ["meta", "vit", "gols", "copa", "titulo", "luvas", "bienal"].map(t => [t, rng()]).sort((a, b) => a[1] - b[1]).slice(0, 3).map(x => x[0]);
  const nomes = PATROC.map(n => [n, rng()]).sort((a, b) => a[1] - b[1]).slice(0, 4).map(x => x[0]), r3 = x => Math.round(x * 1000) / 1000;
  const of = ["fixo", ...tipos].map((t, i) => {
    const o = {n: nomes[i], t, k: r3(clima * sortEntre(0.9, 1.1))};
    if (t === "meta") { o.f = r3(sortEntre(0.62, 0.8)); o.x = r3(sortEntre(0.35, 0.95)); }
    else if (t === "vit") { o.f = r3(sortEntre(0.58, 0.75)); o.x = r3(sortEntre(0.016, 0.036)); }
    else if (t === "gols") { o.f = r3(sortEntre(0.58, 0.75)); o.x = r3(sortEntre(0.005, 0.012)); }
    else if (t === "copa") { o.f = r3(sortEntre(0.68, 0.82)); o.x = r3(sortEntre(0.06, 0.15)); o.y = r3(sortEntre(0.2, 0.55)); }
    else if (t === "titulo") { o.f = r3(sortEntre(0.48, 0.65)); o.x = r3(sortEntre(0.9, 2)); }
    else if (t === "luvas") { o.f = r3(sortEntre(0.45, 0.6)); o.x = r3(sortEntre(0.3, 0.55)); }
    else if (t === "bienal") o.f = r3(sortEntre(0.84, 1));
    return o;
  });
  G.pat = {temp, clima, of, ok: null};
}
// valores de uma oferta com a força atual do time (reforços antes de assinar aumentam o valor); ofertas de jogos salvos antigos
// (sem as condições sorteadas) usam as de antes
export function valoresPat(G, o) {
  const b = patBase(G, G.clube) * o.k, f = o.f ?? (o.t === "meta" ? 0.75 : o.t === "vit" ? 0.7 : 1), x = o.x ?? (o.t === "meta" ? 0.6 : 0.025), c2 = v => Math.round(v * 100) / 100, fixo = r1(b * f);
  if (o.t === "meta") return {fixo, bonus: r1(b * x), obj: objetivoDe(G, G.clube)};
  if (o.t === "vit") return {fixo, vit: c2(b * x)};
  if (o.t === "gols") return {fixo, gol: c2(b * x)};
  if (o.t === "copa") return {fixo, fase: c2(b * x), camp: r1(b * o.y)};
  if (o.t === "titulo") return {fixo, tit: r1(b * x), div: divDe(G, G.clube)};
  if (o.t === "luvas") return {fixo, luvas: r1(b * x)};
  if (o.t === "bienal") return {fixo, anos: 2};
  return {fixo: r1(b)};
}
// o contrato em palavras (fmt: o formato do dinheiro)
export const descPat = (v, fmt) => v.bonus ? `${fmt(v.fixo)} fixos + ${fmt(v.bonus)} se ${OBJ_TXT[v.obj]}`
  : v.vit ? `${fmt(v.fixo)} fixos + ${fmt(v.vit)} por vitória no campeonato`
  : v.gol ? `${fmt(v.fixo)} fixos + ${fmt(v.gol)} por gol no campeonato`
  : v.fase ? `${fmt(v.fixo)} fixos + ${fmt(v.fase)} por fase vencida na ${NOMES.copa} e mais ${fmt(v.camp)} se for campeão`
  : v.tit ? `${fmt(v.fixo)} fixos + ${fmt(v.tit)} se for campeão da Série ${v.div}`
  : v.luvas ? `${fmt(v.luvas)} de luvas na assinatura + ${fmt(v.fixo)} fixos na temporada`
  : v.anos ? `${fmt(v.fixo)} fixos por temporada, por duas temporadas (o valor fica travado)`
  : `${fmt(v.fixo)} fixos, sem bônus`;
export const melhorPat = G => G.pat.of.findIndex(o => o.t === "fixo");
export function assinarPat(G, k, auto) {
  const o = G.pat?.of[k]; if (!o || G.pat.ok) return {erro: "Esse patrocínio não está mais disponível."};
  const v = valoresPat(G, o);
  G.pat.ok = {n: o.n, t: o.t, ...v, c: G.clube, bon: 0, ...(v.anos ? {ate: G.pat.temp + 1} : {}), ...(auto ? {auto: 1} : {})}; (G.pv ||= {})[G.clube] = v.fixo;
  if (v.luvas) pagarPat(G, v.luvas);  // as luvas entram no caixa na hora
  return {ok: true, msg: `Patrocínio assinado com ${o.n}: ${descPat(v, reais)}.`};
}
// patrocínio dos clubes da IA: o valor base, uma vez por temporada, com o mercado de patrocínio do ano
export function patrociniosIA(G) { G.pv ||= {}; const c = G.pat?.clima ?? 1; for (const s of G.div.A.concat(G.div.B)) if (s !== G.clube) G.pv[s] = r1(patBase(G, s) * c); G.pv[G.clube] = G.pat?.ok?.fixo ?? 0; }
export function pagarPat(G, v) { G.cx[G.clube] = r1((G.cx[G.clube] ?? 0) + v); G.bal.pat = r1((G.bal.pat || 0) + v); }
// bônus do contrato (vitória, gol, Copa, meta, título): entra no caixa e fica somado no contrato
export function bonusPat(G, v) { if (!(v > 0)) return; pagarPat(G, v); const o = G.pat?.ok; if (o) o.bon = Math.round(((o.bon || 0) + v) * 100) / 100; }
export function pagarPremio(G, s, v) { G.cx[s] = r1((G.cx[s] ?? 0) + v); if (s === G.clube) G.bal.prem = r1(G.bal.prem + v); }
