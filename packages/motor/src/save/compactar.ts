// Veio do artefato Técnico 2026, dividido em módulos; mantido à mão.
import {CHAVES_ANT, F_ANT, HAB_REAL, PICO} from "@dados";
import {EM} from "../estado.ts";
import {ACESSO_QUEDA, CLUBES} from "../data/base.ts";
import {diaProx, idadeEm, mudouElenco, versaoBase} from "../engine/nucleo.ts";
import {niveis, rolarJoia} from "../engine/tabela.ts";
import {anunciosApo, decidirAposentadorias, novoCid} from "../engine/entressafra.ts";
import {BASE_C, LIVRE, anoBase, consagrar, iniciarContratos, novoBalanco} from "../engine/mercado.ts";
import {novaBase} from "../engine/categoria-base.ts";
import {assinarPat, melhorPat, novasOfertasPat, patrociniosIA} from "../engine/patrocinio.ts";
import {abrirPreTemporada} from "../engine/pretemporada.ts";
import {COPA, novaCopa} from "../engine/copa.ts";
import {novaDiretoria} from "../engine/diretoria.ts";
import type {Evento, Garoto, Id, JogadorBase, Jogador, Jogo, Sigla} from "../tipos.ts";


// ---------- salvar: dados dinâmicos compactos ----------
// (qd, a temporada seguinte à queda, só nas bases com as regras de acesso e queda: nas outras o jogo salvo fica como no artefato)
export const CHAVES: (keyof Jogador)[] = ["c", "f", "fx", "ce", "am", "sus", "les", "g", "j", "pot", "mx", "i", "ca", "cv", "as", "ct", "sal", "dg", "ep", "h", "t", "cam", "camC", "kj", "kg", "ka", "kam", "kvm", "kac", "ksus", "lv", "apo", ...(ACESSO_QUEDA ? ["qd" as const] : [])], CHAVES4 = ["c", "f", "fx", "ce", "am", "sus", "les", "g", "j"], CHAVES2 = ["c", "f", "fx", "ce", "en", "am", "sus", "les", "g", "j"], CHAVES1 = ["c", "f", "pot", "i", "en", "am", "sus", "les", "g", "j"];
// chave de cada jogador (clube|nome): permite trocar a base (novas forças, elencos
// maiores) sem perder o jogo salvo
export const chavesDe = (lista: {c: Sigla; n: string}[]) => { const n: Record<string, number> = {}; return lista.map(p => { const k = p.c + "|" + p.n; n[k] = (n[k] || 0) + 1; return n[k] > 1 ? k + "#" + n[k] : k; }); };
export function compactar(G: Jogo) {
  const {P: todos, ...meta}: Jogo & {xp?: Jogador[]} = G, nb = G.nb ?? todos.length, P = todos.slice(0, nb);
  // jogadores que não estão na base de dados (subiram da categoria de base) vão inteiros
  if (todos.length > nb) meta.xp = todos.slice(nb);
  // chave pela identidade original (clube|nome da base): continua valendo depois de draft e renascimento
  return {meta: JSON.stringify(meta), jog: JSON.stringify({k: chavesDe(P.map(p => ({c: p.oc ?? p.c, n: p.on ?? p.n}))), d: P.map(p => CHAVES.map(k => p[k] ?? null))})};
}
export function descompactar(meta: string, jog: string, base: JogadorBase[]): Jogo | null {
  // G e raw vêm de jogos salvos de qualquer versão (1 a 5), com campos que faltam ou mudaram: ficam sem tipo (any) na migração
  const G = JSON.parse(meta), raw = JSON.parse(jog);
  const arr = Array.isArray(raw) ? raw : raw?.d;
  if (!G || ![1, 2, 3, 4, 5].includes(G.v) || !Array.isArray(arr)) { EM.salvoIncompat = true; return null; }
  let chaves = Array.isArray(raw) ? null : raw.k;
  if (!chaves && G.v === 3 && arr.length === CHAVES_ANT.length && !G.custom) chaves = CHAVES_ANT;
  const novas = chavesDe(base);
  let mapa: (number | undefined)[] | null = null;  // índice novo -> índice salvo
  if (arr.length !== base.length || (chaves && chaves.some((k: string, i: number) => k !== novas[i]))) {
    if (!chaves || chaves.length !== arr.length) { EM.salvoIncompat = true; return null; }
    const pos = new Map<string, number>(chaves.map((k: string, i: number): [string, number] => [k, i]));
    mapa = novas.map(k => pos.get(k));
    if (mapa.filter(x => x != null).length < arr.length * 0.6) { EM.salvoIncompat = true; return null; }
  }
  if (G.autoEsc === undefined) G.autoEsc = true;
  const ch = G.v === 1 ? CHAVES1 : G.v === 2 ? CHAVES2 : G.v === 5 ? CHAVES : CHAVES4, antigo = G.v < 5;
  mudouElenco();
  G.P = base.map((b, id) => {
    const o = {...b, id, oc: b.c, on: b.n, ce: b.f, fx: b.f, mx: b.f, am: 0, sus: 0, les: 0, g: 0, j: 0, ca: 0, cv: 0, as: 0}, oi = mapa ? mapa[id] : id;
    if (oi == null) { if (antigo) rolarJoia(o, o.i); return o; }
    ch.forEach((k, n) => { if (k !== "en" && arr[oi][n] !== undefined) (o as Record<string, unknown>)[k] = arr[oi][n]; });
    if (o.i == null && b.i != null) { o.i = b.i; o.pot = Math.max(o.pot ?? 0, b.pot); }  // idade que faltava na base antiga
    if (G.v === 1) { o.fx = o.f; o.ce = o.f; }
    if (mapa) { const fase = (o.fx ?? b.f) - (o.ce ?? b.f); if ((!CLUBES[o.c] && o.c !== LIVRE) || antigo) o.c = b.c; o.ce = b.f; o.fx = b.f + fase; o.f = Math.round(o.fx); }
    if (antigo) { o.pot = b.pot; o.i = b.i; o.mx = Math.max(b.f, o.ce ?? b.f); rolarJoia(o, idadeEm(o, G.temp)); }
    if (o.mx == null) o.mx = Math.max(b.f, o.ce ?? b.f);
    return o;
  });
  // jogadores que subiram da categoria de base: depois dos da base de dados
  const xp = G.xp || [], xmap = new Map<Id, Id>(); delete G.xp;
  if (xp.length) { G.nb = G.P.length; for (const x of xp) { const id = G.P.length; xmap.set(x.id, id); G.P.push({...x, id}); } } else delete G.nb;
  for (const id of Object.keys(G.nomes || {})) if (G.P[id]) G.P[id].num = "";  // renasceu: mesmo nome e características da base, sem número preferido
  // consagrados que já tinham renascido com potencial baixo (versões antigas): sobem para perto do auge real e ganham as
  // características da vida real
  for (const id of Object.keys(G.nomes || {})) {
    const p = G.P[id]; if (!p) continue;
    const k = `${p.on ?? p.n}|${p.oc ?? p.c}`, pk = PICO[k], i = idadeEm(p, G.temp);
    if (pk && i != null && i <= 23 && p.pot < pk - 3) p.pot = pk - 1;
    if (HAB_REAL[k]) p.hab = [...new Set([...(p.hab || []), ...HAB_REAL[k]])];
  }
  if (!G.nivel) G.nivel = niveis(base);
  // base com clubes na Série C e jogo salvo antes dela: os clubes da base fora das Séries A e B do jogo ficam na C
  if (!G.div.C) { const c = Object.values(CLUBES).filter(x => !G.div.A.includes(x.s) && !G.div.B.includes(x.s)).map(x => x.s); if (c.length) G.div.C = c; }
  if (!G.cid) G.cid = novoCid(G.clube);
  if (G.apoT == null) { const a = anunciosApo(G, decidirAposentadorias(G, anoBase(G))); if (a) G.aviso = [G.aviso, "Novidade: a partir dos 35 anos, os jogadores se aposentam em idades diferentes (até os 41), com anúncio no começo da temporada.", a].filter(Boolean).join(" "); }
  { const d = diaProx(G); for (const p of G.P) if (p.les) { if (isFinite(d)) p.lv = d + 7 * (p.les - 1) + 1; p.les = 0; } }
  if (G.copa?.art && G.P.every((p: Jogador) => p.kg == null)) for (const [id, g] of Object.entries(G.copa.art)) if (G.P[id]) G.P[id].kg = g;
  G.nt ??= {}; G.seq ??= {}; G.hc ??= {}; G.cob ??= {pen: null, fal: null};
  // Copa: num jogo salvo antes dela, começa já se ainda der tempo; senão, na próxima temporada
  if (G.copa === undefined) G.copa = G.fase === "liga" && !G.partida && G.rod <= COPA.slots[0][0] ? novaCopa(G) : null;
  // mercado (no lugar do draft): consagrados, contratos, salários e caixa para o jogo salvo antes dele; draft em andamento vira pré-temporada
  if (!G.fama) consagrar(G);
  iniciarContratos(G);
  if (G.fase === "draft") { G.final = G.draft?.final || null; G.draft = null; G.bal = novoBalanco(); abrirPreTemporada(G); }
  if (!G.base) novaBase(G); else G.base = G.base.filter((b: Garoto) => b.rid == null || G.P[b.rid]?.c === BASE_C);
  if (!G.dir) G.dir = novaDiretoria(G, true);
  if (G.pat === undefined) {
    G.pat = null;
    if (G.fase === "liga") { novasOfertasPat(G, G.temp); if (G.rod > 0 || G.partida) assinarPat(G, melhorPat(G), true); }
    else if (G.fase === "mercado") novasOfertasPat(G, G.temp + 1);
    patrociniosIA(G);
  }
  if (!G.pv) patrociniosIA(G);
  if (antigo && !G.nomes) { G.nomes = {}; G.draft = null; G.novidade = true; }
  // base com forças novas (mesmos jogadores): leva as forças novas, mantendo a fase de cada um
  const bv = versaoBase(base);
  if (!mapa && G.bv !== bv && !G.custom) {
    const ant = F_ANT.length === base.length && versaoBase(base.map((b, i) => ({c: b.c, n: b.n, f: F_ANT[i]}))) === G.bv;
    for (const p of G.P) {
      const b = base[p.id];
      if (ant) { const d = b.f - F_ANT[p.id]; p.ce = Math.max(1, Math.min(99, (p.ce ?? b.f) + d)); p.fx = (p.fx ?? b.f) + d; }
      else { const fase = (p.fx ?? b.f) - (p.ce ?? b.f); p.ce = b.f; p.fx = b.f + fase; }
      p.f = Math.max(1, Math.min(99, Math.round(p.fx)));
    }
    G.aviso = "Forças atualizadas: nomes conhecidos ganharam até 4 pontos e as promessas agora crescem rumo ao potencial. Seu jogo continua de onde parou.";
  }
  G.bv = bv;
  if (mapa) {
    const inv = new Map<Id, Id>(); mapa.forEach((oi, ni) => { if (oi != null) inv.set(oi, ni); }); xmap.forEach((ni, oi) => inv.set(oi, ni));
    G.esc = (G.esc || []).map((i: Id) => inv.get(i)).filter((x: Id | undefined) => x != null);
    if (G.base) G.base = G.base.map((b: Garoto) => b.rid == null ? b : {...b, rid: inv.get(b.rid)}).filter((b: Garoto) => b.rid !== undefined);
    if (G.ult) for (const d of ["A", "B"]) for (const j of G.ult[d] || []) j.ev = (j.ev || []).filter((e: Evento) => inv.has(e[2])).map((e: Evento) => { const x = [...e]; x[2] = inv.get(e[2])!; return x; });
    G.aviso = "Elencos atualizados: entraram os inscritos que faltavam, as posições foram corrigidas e as forças seguem o novo cálculo. Seu jogo continua de onde parou.";
  }
  if (G.novidade) G.aviso = (G.aviso ? G.aviso + " " : "") + "Novidades: quem sobe ganha força, aos 40 anos o jogador renasce como jovem e algumas promessas viraram joias com potencial alto.";
  delete G.novidade;
  if (G.aviso?.includes("Novidade: o draft deu lugar ao mercado")) G.aviso = G.aviso.replace(/ ?Novidade: o draft deu lugar ao mercado.*$/, "");
  G.v = 5;
  return G;
}
