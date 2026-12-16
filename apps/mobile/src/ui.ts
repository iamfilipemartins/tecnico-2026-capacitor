// Estado da tela que mais de uma tela usa (a aba aberta, a série da Tabela, a ficha do jogador, o aviso da escalação).
// Fica fora do jogo salvo. Mudar por mudarUi() redesenha quem usa useJogo() (o mesmo contador do jogo).
// Estado que só uma tela usa fica nela (useState) ou num módulo da pasta dela.
import type {Id} from "@jogo/motor/tipos";
import {G} from "@jogo/motor/estado";
import {compProx} from "@jogo/motor/consultas";
import {avisar} from "./jogo";

export type Aba = "jogo" | "esc" | "cal" | "merc" | "tab" | "car";
export const UI = {
  /** começa em "jogo": na preparação ela não aparece e abaAtual() troca pela aba principal da fase */
  aba: "jogo" as Aba,
  /** série aberta na Tabela: A, B ou C (Copa); ao entrar na aba vai para a competição do próximo jogo */
  divTab: "A" as "A" | "B" | "C",
  /** recado da escalação (ex.: faltou goleiro) */
  avisoEsc: "",
  /** ficha do jogador aberta (Mercado) e o jogador com quem comparar */
  ficha: null as Id | null,
  fichaCmp: null as Id | null
};
export function mudarUi(f: (u: typeof UI) => void) { f(UI); avisar(); }

// ---------- abas ----------
// dois modos: na partida (do toque em Jogar até "Siga para a próxima rodada") só a tela do jogo aparece, sem abas; na
// preparação aparecem Escalação, Calendário, Mercado, Tabela e Carreira
export const naPartida = () => !!G && (!!G.partida || G.modo === "jogo");
export const abasVisiveis = (): Aba[] => naPartida() ? ["jogo"] : ["esc", "cal", "merc", "tab", "car"];
export const abaPadrao = (): Aba => naPartida() ? "jogo" : G?.fase === "mercado" ? "merc" : G?.fase === "fim" ? "tab" : "esc";

/** limpezas que as telas pedem quando o jogador troca de aba ("aba") ou avança o jogo ("passo"), como mv.sel = null
 * na versão web */
const limpezas = new Set<(motivo: "aba" | "passo") => void>();
export function aoLimpar(f: (motivo: "aba" | "passo") => void) { limpezas.add(f); return () => { limpezas.delete(f); }; }
export function limpar(motivo: "aba" | "passo") { for (const f of limpezas) f(motivo); }

/** abre uma aba (a Tabela abre na competição do próximo jogo) */
export function irPara(aba: Aba) {
  const entrou = aba !== UI.aba;
  if (entrou) limpar("aba");
  UI.aba = aba;
  if (aba !== "merc") { UI.ficha = null; UI.fichaCmp = null; }
  if (entrou && aba === "tab" && G) UI.divTab = compProx(G);
  avisar();
}
/** a aba aberta, corrigida se ela não está visível agora */
export function abaAtual(): Aba {
  const vis = abasVisiveis();
  if (!vis.includes(UI.aba)) { UI.aba = abaPadrao(); if (UI.aba === "tab" && G) UI.divTab = compProx(G); }
  return UI.aba;
}

/** ponto na aba Mercado: propostas pelos seus jogadores, respostas, contraofertas, acordos e patrocínio à espera */
export function temNovidadeMercado(): boolean {
  if (!G) return false;
  const g = G;
  return (!!g.lembra && UI.aba !== "merc") || !!g.ofertas?.some(o => o.st !== "pedi")
    || !!g.neg?.some(x => x.st === "contra" || x.st === "acordo" || (x.tk === g.tick && (x.st === "ok" || x.st === "rec")))
    || !!(g.resp && g.resp.tk === g.tick && g.resp.xs.length) || (!!g.pat && !g.pat.ok);
}
