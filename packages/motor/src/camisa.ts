// As camisas do jogo, iguais em todas as telas: o que cada uma tem (cores, corte da gola, escudo, cor do número) e o desenho delas de
// frente e de costas, em formas de SVG, que a web e o app só põem na tela. As cenas em 3D pintam a mesma camisa (packages/cena3d)
import {CLUBES} from "./data/base.ts";
import {desenhoCamisa, escurecer} from "./consultas.ts";
import {desenhoDoNumero} from "./letras.ts";
import {lum} from "./texto.ts";
import type {Sigla} from "./tipos.ts";

export const CORTES = ["redonda", "v", "polo"] as const;
export type Corte = typeof CORTES[number];
export type Desenho = NonNullable<ReturnType<typeof desenhoCamisa>>;
export interface Camisa {
  corpo: string; mangas: string; desenho?: Desenho | null;
  /** a cor da gola, dos punhos e da abertura da gola polo */
  gola?: string; corte?: Corte;
  /** as duas cores do escudo no peito: um escudo qualquer, não o do clube (sem elas, não há) */
  escudo?: readonly [string, string];
  /** a cor do nome e do número, a do contorno deles (sem ela, não há) e a da tarja lisa atrás, para quando as
   *  listras os esconderiam (com a faixa diagonal, as costas ficam lisas) */
  tinta: string; contorno?: string | null; tarja?: string | null;
}

// ---------- a cor do número ----------
export const tintaEm = (cor: string) => lum(cor) > 0.45 ? "#111111" : "#ffffff";
/** o contraste entre duas cores, de 1 (iguais) a 21 (preto e branco) */
const contraste = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }, SE_LE = 3;
/** a cor do nome e do número nas costas: a primeira do clube que se lê bem em tudo o que passa atrás deles, ou branco ou preto (os
 *  fios entre as listras só pedem um contorno). Se nenhuma se lê (listras claras e escuras, uma faixa), uma tarja lisa atrás: a cor do
 *  fundo ou, nas listras, a mais escura */
function letras(corpo: string, d: Desenho | null, doClube: readonly string[]): Pick<Camisa, "tinta" | "contorno" | "tarja"> {
  const pecas = d?.pecas ?? [], lisa = d ? d.fundo : corpo, tudo = [...new Set([...lisa ? [lisa] : [], ...pecas.map(p => p.cor), ...d?.faixa ? [d.faixa.cor] : []])], largas = lisa ? tudo : [...new Set(pecas.filter(p => Math.min(p.w, p.h) >= 1).map(p => p.cor))];
  // num fundo escuro, só uma cor clara
  const escuro = (c: string) => tintaEm(c) === "#ffffff", pior = (c: string, em: string[]) => Math.min(...em.map(f => contraste(c, f))), acha = (em: string[]) => [...doClube, "#ffffff", "#111111"].find(c => pior(c, em) >= SE_LE && !(escuro(c) && em.every(escuro)));
  let tinta = !lisa && new Set(largas.map(escuro)).size > 1 ? undefined : acha(largas) ?? (largas.length < 2 ? tintaEm(largas[0]) : undefined), em = tudo, tarja: string | null = null;
  if (!tinta) { tarja = lisa ?? [...largas].sort((a, b) => lum(a) - lum(b))[0]; em = [tarja]; tinta = acha(em) ?? tintaEm(tarja); }
  return {tinta, tarja, contorno: pior(tinta, em) < 2.5 ? tintaEm(tinta) : null};
}

// ---------- as camisas ----------
const prontas = new Map<string, Camisa>(), guarda = (k: string, faz: () => Camisa) => { let c = prontas.get(k); if (!c) prontas.set(k, c = faz()); return c; };
const veste = (corpo: string, mangas: string, desenho: Desenho | null, corte: Corte): Camisa => { const gola = desenho?.gola ?? mangas; return {corpo, mangas, desenho, gola, corte, escudo: [mangas, corpo], ...letras(corpo, desenho, [mangas, gola, corpo])}; };
/** a camisa 1 do clube, com o desenho dele (listras, faixas). O corte da gola é de cada clube, sempre o mesmo */
export const camisaDoClube = (s: Sigla): Camisa => guarda(s, () => { const c = CLUBES[s] ?? {c1: "#9aa3ad", c2: "#6b737c"}; return veste(c.c1, c.c2, desenhoCamisa(s), CORTES[[...s].reduce((t, k) => t + k.charCodeAt(0), 0) % 3]); });
/** uma camisa lisa: a 2, na partida em que as camisas 1 se confundem */
export const camisaLisa = (corpo: string, mangas: string): Camisa => guarda(corpo + mangas, () => veste(corpo, mangas, null, "v"));
/** a camisa do goleiro, a partir da cor dela (corGoleiro) */
export const camisaDeGoleiro = (cor: string): Camisa => guarda("g" + cor, () => { const mangas = escurecer(cor, 0.72); return {corpo: cor, mangas, tinta: tintaEm(cor), gola: escurecer(cor, 0.4), corte: "redonda", escudo: [mangas, cor]}; });
/** a camisa de um time na partida (uniformesDoJogo) */
export const camisaNoJogo = (s: Sigla, k?: {um: boolean; corpo: string; mangas: string} | null): Camisa => k && !k.um ? camisaLisa(k.corpo, k.mangas) : camisaDoClube(s);
/** a camisa de quem está numa cena ou no campinho (coresDaCena): quem ataca, quem defende ou o goleiro dele */
export const camisaNaCena = (c: {at: readonly [string, string]; def: readonly [string, string]; gol: string; um: {at: Sigla | null; def: Sigla | null}}, quem: "at" | "def" | "gol"): Camisa => { if (quem === "gol") return camisaDeGoleiro(c.gol); const um = c.um[quem]; return um ? camisaDoClube(um) : camisaLisa(...c[quem]); };

// ---------- o desenho, numa caixa de 24 × 24 ----------
/** o formato da camisa: tudo é recortado nele, e o contorno vai por cima */
export const SILHUETA = "M8.6 2.3C7 3 5.7 3.3 4.4 4.1Q3.6 4.6 3.2 5.6L1.3 10 5.4 11.8 6.7 9.2V21Q12 21.9 17.3 21V9.2L18.6 11.8 22.7 10 20.8 5.6Q20.4 4.6 19.6 4.1C18.3 3.3 17 3 15.4 2.3Q12 3.3 8.6 2.3Z";
/** uma forma: pintada por dentro ou, com traco, só a linha, dessa grossura */
export interface Forma {d: string; cor: string; traco?: number}
const MANGAS = "M0 0H7.7L7.5 2.8Q6 6 6.7 9.2L5.4 13H0ZM24 0H16.3L16.5 2.8Q18 6 17.3 9.2L18.6 13H24Z", CAVAS = "M7.5 2.8Q6 6 6.7 9.2M16.5 2.8Q18 6 17.3 9.2", PUNHOS = "M1.3 10 5.4 11.8M22.7 10 18.6 11.8";
const ABERTURA: Record<Corte, [fundo: string, borda: string]> = {redonda: ["M8.6 2.3Q12 3.3 15.4 2.3C15 4.5 13.7 5.5 12 5.5S9 4.5 8.6 2.3Z", "M8.6 2.3C9 4.5 10.3 5.5 12 5.5S15 4.5 15.4 2.3"], v: ["M8.6 2.3Q12 3.3 15.4 2.3L12 7Z", "M8.6 2.3 12 7 15.4 2.3"], polo: ["M8.6 2.3Q12 3.3 15.4 2.3L12 5.8Z", "M9 2.5 12 5.8 15 2.5"]};
const ABAS = "M8.8 1.8 11.7 5.4 10 7.9 6.6 3.4ZM15.2 1.8 12.3 5.4 14 7.9 17.4 3.4Z", caixa = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`, bola = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
export interface NaTela {
  /** o número do jogador: a camisa aparece de costas, com ele. Sem número, de frente */
  numero?: number | null;
  /** o escudo, os botões e a barra, que só se veem na camisa grande (a partir de uns 36 pontos). Sem eles, o número é maior */
  detalhes?: boolean;
}
/** as formas da camisa, na ordem de pôr na tela, todas recortadas na SILHUETA */
export function formasDaCamisa(c: Camisa, {numero, detalhes = false}: NaTela = {}): Forma[] {
  const d = c.desenho, costas = !!numero, corte = c.corte ?? "redonda", gola = c.gola ?? c.mangas, corpo = d?.fundo ?? c.corpo, manga = d ? d.mangas ?? d.fundo : c.mangas, l: Forma[] = [{d: caixa(0, 0, 24, 24), cor: corpo}], sombra = (cor: string, k: number) => lum(cor) > 0.03 ? `rgba(0,0,0,${k})` : `rgba(255,255,255,${k})`;
  for (const p of d?.pecas ?? []) l.push({d: caixa(p.x, p.y, p.w, p.h), cor: p.cor});
  if (d?.faixa) l.push({d: d.faixa.d, cor: d.faixa.cor, traco: d.faixa.larg});
  if (costas && c.tarja) l.push({d: d?.faixa ? caixa(6, 0, 12, 24) : detalhes ? caixa(7.4, 6.3, 9.2, 11.4) : caixa(6, 5.2, 12, 13.8), cor: c.tarja});
  if (manga) l.push({d: MANGAS, cor: manga});
  l.push({d: CAVAS, cor: sombra(manga ?? corpo, 0.22), traco: 0.4}, {d: PUNHOS, cor: gola, traco: 2.2});
  if (detalhes) l.push({d: "M6.7 19.8Q12 20.7 17.3 19.8", cor: sombra(corpo, 0.16), traco: 0.3});
  if (costas) {
    l.push(corte === "polo" ? {d: "M8.4 1.6H15.6L17.2 3.3Q12 5.7 6.8 3.3Z", cor: gola} : {d: "M8.4 2.6Q12 3.9 15.6 2.6", cor: gola, traco: 1.3});
    const n = detalhes ? desenhoDoNumero(numero, 12, 12, 8.8, 8.4) : desenhoDoNumero(numero, 12, 12.1, 11, 9.8); if (c.contorno) l.push({d: n, cor: c.contorno, traco: 1}); l.push({d: n, cor: c.tinta}); return l;
  }
  // por dentro da gola, o avesso das costas
  l.push({d: ABERTURA[corte][0], cor: escurecer(corpo, 0.62)}, {d: "M8.4 2.5Q12 3.5 15.6 2.5", cor: gola, traco: 0.8});
  if (corte === "polo") {
    l.push({d: ABERTURA.polo[1], cor: gola, traco: 0.8}, {d: caixa(11.35, 5.4, 1.3, 4.4), cor: gola}, {d: ABAS, cor: gola}, {d: ABAS, cor: sombra(gola, 0.3), traco: 0.25});
    if (detalhes) l.push({d: bola(12, 6.9, 0.27) + bola(12, 8.6, 0.27), cor: tintaEm(gola)});
  } else l.push({d: ABERTURA[corte][1], cor: gola, traco: 1.3});
  if (detalhes && c.escudo) {
    const e = "M13.7 8H16.1V9.7Q16.1 11 14.9 11.5 13.7 11 13.7 9.7Z"; l.push({d: e, cor: "#f4f4f1", traco: 0.7}, {d: e, cor: c.escudo[0]}, {d: "M14.9 8.7H16.1V9.7Q16.1 11 14.9 11.5ZM13.7 8H16.1V8.7H13.7Z", cor: c.escudo[1]}, {d: e, cor: "#181a1d", traco: 0.25});
  }
  return l;
}
