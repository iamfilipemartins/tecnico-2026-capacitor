// Jogos salvos no aparelho (versão web: apps/web/src/save/jogos-salvos.js, sem a conta do Claude).
// "Salvar jogo" guarda a carreira na lista de jogos salvos e salva um arquivo (.json) pelo menu de compartilhar (no app
// aberto no navegador, um download); "Abrir jogo salvo" mostra a lista para escolher. Trocar de jogo (abrir outro,
// começar um novo) guarda antes o atual na lista: nenhuma carreira se perde. As chaves são as da versão web: o índice em
// "<id>-lista" e cada jogo compactado em "<id>-s-<código da carreira>".
import {Platform} from "react-native";
import {getDocumentAsync} from "expo-document-picker";
import {File as Arquivo} from "expo-file-system";
import {BASE, G, setBASE, setG} from "@jogo/motor/estado";
import {baseTxt, chave, lerBaseSalva} from "@jogo/motor/save/local";
import {compactar, descompactar} from "@jogo/motor/save/compactar";
import {ErroCodigo, abrirPacoteCompactado, codigoDe, lerTextoJogo, pacoteCompactado, type ArquivoJogo, type MotivoCodigo, type PacoteJogo} from "@jogo/motor/save/codigo";
import {nomeC} from "@jogo/motor/texto";
import type {Fase, JogadorBase, Jogo, Sigla} from "@jogo/motor/tipos";
import {JOGO} from "./marca";
import {BASE0, avisar, salvar} from "./jogo";
import {UI, abaPadrao, aoLimpar, limpar} from "./ui";
import {plataforma} from "./plataforma";

const arm = plataforma.armazem;

/** uma carreira na lista: o clube e o momento (para mostrar sem abrir o jogo) e quando foi salva */
export interface ItemLista { cid: string; clube: Sigla; temp: number; fase: Fase; rod: number; t: number }
type Compactado = ReturnType<typeof compactar>;

// estado da lista na tela (Carreira e começo): o recado da última ação, a lista aberta na Carreira, o jogo com a
// confirmação de apagar aberta (e quando abriu) e a base de antes de importar elencos (para voltar ao jogo atual)
export const SV = {msg: "", lista: false, apagar: null as string | null, desde: 0, baseAntes: null as JogadorBase[] | null};
export function mudarSv(f: (s: typeof SV) => void) { f(SV); avisar(); }
aoLimpar(() => { SV.msg = ""; SV.apagar = null; });

export const FASE_TXT: Partial<Record<Fase, string>> = {playoff: "playoff", final: "final da Copa", fim: "fim da temporada"};
/** "Temporada 2026, rodada 4", "Pré-temporada 2027"... */
export const momentoJogo = (x: {temp: number; fase: Fase; rod?: number}) => x.fase === "liga" ? `Temporada ${x.temp}, rodada ${Math.min((x.rod || 0) + 1, 38)}`
  : x.fase === "mercado" ? `Pré-temporada ${x.temp + 1}` : `Temporada ${x.temp}, ${FASE_TXT[x.fase] || x.fase}`;
const resumoJogo = (g: Jogo): ItemLista => ({cid: g.cid, clube: g.clube, temp: g.temp, fase: g.fase, rod: g.rod, t: g.t || Date.now()});
const listaLocal = (): ItemLista[] => { try { const x: unknown = JSON.parse(arm.getItem(chave("lista")) || "[]"); return Array.isArray(x) ? x as ItemLista[] : []; } catch (_) { return []; } };
/** os jogos salvos, do mais novo ao mais antigo */
export const listaJogos = () => listaLocal().sort((a, b) => (b.t || 0) - (a.t || 0));

/** guarda um jogo na lista (substitui o dessa carreira, se já estava); false se não deu para gravar */
export function guardarNaLista(g: Jogo, c: Compactado = compactar(g)): boolean {
  const r = resumoJogo(g), p = pacoteCompactado({meta: c.meta, jog: c.jog, base: g.custom ? baseTxt(BASE) : ""});
  try { arm.setItem(chave("s-" + r.cid), JSON.stringify({z: p.z, d: p.d})); arm.setItem(chave("lista"), JSON.stringify(listaLocal().filter(x => x.cid !== r.cid).concat(r))); return true; }
  catch (_) { return false; }
}
function lerDaLista(x: ItemLista): {g: Jogo; base: JogadorBase[]} {
  const s = JSON.parse(arm.getItem(chave("s-" + x.cid)) || "null") as {z: number; d: string} | null;
  if (!s) throw new Error("Esse jogo não está mais neste aparelho.");
  const o = abrirPacoteCompactado(s.z, s.d) as PacoteJogo, base = o.base ? lerBaseSalva(o.base) : BASE0, g = descompactar(o.meta, o.jog, base);
  if (!g) throw new Error("Não consegui abrir esse jogo (versão incompatível).");
  g.cid = x.cid;
  return {g, base};
}
export function apagarDaLista(cid: string) {
  try { arm.removeItem(chave("s-" + cid)); arm.setItem(chave("lista"), JSON.stringify(listaLocal().filter(x => x.cid !== cid))); } catch (_) {}
}

/** troca o jogo aberto por outro; o aberto fica guardado na lista antes. Quem chama leva para a tela do jogo. */
function trocarJogo(g: Jogo, base: JogadorBase[], aviso: string) {
  if (G && G.cid !== g.cid) guardarNaLista(G);
  limpar("passo");
  setG(g); setBASE(base); g.aviso = aviso;
  Object.assign(SV, {msg: "", lista: false, apagar: null, baseAntes: null});
  UI.aba = abaPadrao(); UI.ficha = null; UI.fichaCmp = null;
  salvar(); avisar();
}
const erroDe = (e: unknown, padrao: string) => e instanceof Error && e.message ? e.message : padrao;
/** abre um jogo da lista no lugar do aberto; devolve o erro (texto) ou null quando abriu */
export function abrirDaLista(cid: string): string | null {
  const x = listaJogos().find(y => y.cid === cid); if (!x) return "Esse jogo não está mais neste aparelho.";
  try {
    const {g, base} = lerDaLista(x);
    trocarJogo(g, base, `Jogo aberto: carreira ${g.cid}, ${nomeC(g.clube)}, ${momentoJogo(g).toLowerCase()}.${G && G.cid !== g.cid ? " O jogo que estava aberto ficou na lista de jogos salvos." : ""}`);
    return null;
  } catch (e) { return erroDe(e, "Não consegui abrir esse jogo."); }
}

// ---------- arquivo e código do jogo ----------
/** o nome é só o código da carreira, sempre o mesmo: salvar de novo substitui o arquivo da carreira */
export const nomeArquivo = (g: Jogo) => `${JOGO.arquivo} ${g.cid}.json`;
function arquivoDoJogo(g: Jogo, c: Compactado): string {
  const a: ArquivoJogo = {app: JOGO.arquivo, v: 1, carreira: g.cid, clube: g.clube, temporada: g.temp, t: Date.now(), meta: c.meta, jog: c.jog, base: g.custom ? baseTxt(BASE) : ""};
  return JSON.stringify(a);
}
/** salva o arquivo do jogo: no app, pelo menu de compartilhar; no navegador, um download comum */
async function salvarArquivo(g: Jogo, c: Compactado): Promise<string> {
  const nome = nomeArquivo(g), dados = arquivoDoJogo(g, c);
  const noApp = await plataforma.salvarArquivoNativo(nome, {text: async () => dados}); if (noApp) return noApp;
  try {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([dados], {type: "application/json"})); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    return `Arquivo “${nome}” salvo nos arquivos do aparelho (Downloads). Se o navegador criar uma cópia com “(1)” no nome, pode apagar a antiga.`;
  } catch (_) { return "Não deu para salvar o arquivo aqui (o jogo ficou na lista; para levar a outro aparelho, use um código)."; }
}
/** "Salvar jogo": na lista e num arquivo do aparelho; devolve o recado (também em SV.msg) */
export async function salvarJogo(): Promise<string> {
  const g = G; if (!g) return "";
  salvar();
  const c = compactar(g), ja = listaJogos().some(x => x.cid === g.cid), ok = guardarNaLista(g, c), arq = await salvarArquivo(g, c);  // carreira já na lista: substitui o jogo salvo dela
  const txt = `${ok ? `Carreira ${g.cid} ${ja ? "atualizada" : "salva"} na lista de jogos salvos deste aparelho. ` : "Não consegui guardar na lista de jogos salvos. "}${arq}`;
  mudarSv(s => { s.msg = txt; });
  return txt;
}
/** o botão de salvar ao lado do Jogar: o mesmo que "Salvar jogo" (lista e arquivo); devolve o recado para o jogador */
export async function salvarNaLista(): Promise<string> {
  try { return await salvarJogo() || "Jogo salvo."; } catch (_) { return "Não deu para salvar agora. Tente de novo."; }
}
/** código para colar em outro aparelho (T26Z: compactado) */
export function codigoDoJogo(g: Jogo): string { const c = compactar(g); return codigoDe({v: 1, meta: c.meta, jog: c.jog, base: g.custom ? baseTxt(BASE) : ""}); }
const MSG_CODIGO: Record<MotivoCodigo, string> = {
  vazio: "Cole o código ou abra o arquivo do jogo.",
  "nao-e-jogo": `Isso não parece um jogo salvo do ${JOGO.nome}.`,
  cortado: "O código está incompleto: parece que só uma parte foi copiada. Prefira o arquivo do jogo.",
  corrompido: "O arquivo está incompleto ou corrompido. Salve o jogo de novo."
};
/** lê o arquivo do jogo (.json) ou um código (T26Z: compactado, T26J: sem compactação) */
function lerCodigo(txt: string): {g: Jogo; base: JogadorBase[]} {
  let o: PacoteJogo;
  try { o = lerTextoJogo(txt); } catch (e) { throw e instanceof ErroCodigo ? new Error(MSG_CODIGO[e.motivo]) : e; }
  const base = o.base ? lerBaseSalva(o.base) : BASE0, g = descompactar(o.meta, o.jog, base);
  if (!g) throw new Error("Não consegui abrir esse jogo (versão incompatível).");
  return {g, base};
}
/** carrega um código ou o texto de um arquivo no lugar do jogo aberto; devolve o erro (texto) ou null quando abriu */
export function carregarCodigo(txt: string): string | null {
  try {
    const {g, base} = lerCodigo(txt), antes = !!G && G.cid !== g.cid;
    trocarJogo(g, base, `Jogo carregado: carreira ${g.cid}, ${nomeC(g.clube)}, ${momentoJogo(g).toLowerCase()}.${antes ? " O jogo que estava aberto ficou na lista de jogos salvos." : ""}`);
    return null;
  } catch (e) { return erroDe(e, "Não consegui ler esse código."); }
}
/** escolhe um arquivo do aparelho e devolve o texto dele (null: o jogador desistiu); erro: não deu para ler */
export async function escolherArquivo(): Promise<string | null> {
  const web = Platform.OS === "web";
  const r = await getDocumentAsync({type: web ? ".json,application/json,.txt,text/plain" : "*/*", copyToCacheDirectory: true, base64: false});
  const a = r.canceled ? null : r.assets[0]; if (!a) return null;
  try { return web && a.file ? await a.file.text() : await new Arquivo(a.uri).text(); }
  catch (e) { throw new Error(`Não consegui ler esse arquivo${e instanceof Error && e.name && e.name !== "Error" ? ` (${e.name})` : ""}. Tente abri-lo de novo.`); }
}
