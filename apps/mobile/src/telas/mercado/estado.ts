// Estado da aba Mercado (fica fora do jogo salvo): a aba interna, o jogador aberto, os filtros da busca, o recado da última
// ação e as confirmações (dispensar, investir). Versão web: mv em mercado.js e o bloco da aba em acoes.js.
import type {AreaInv, Id, Jogo, Setor} from "@jogo/motor/tipos";
import {agir, avisar} from "../../jogo";
import {aoLimpar} from "../../ui";

export type AbaMerc = "elenco" | "buscar";
export type FiltroBusca = "todos" | "neg" | "caixa" | "livres";
export type OrdemBusca = "forca" | "pot" | "novos" | "velhos";
export type AlvoInv = AreaInv | "est";
/** valores da contraproposta, que voltam aos seletores na "Nova proposta" */
export interface Pre { id: Id; v?: number; sal?: number }

export const mv = {
  aba: "elenco" as AbaMerc,
  /** jogador aberto na lista (as ações dele aparecem embaixo da linha) */
  sel: null as Id | null,
  /** busca: setor, filtro, nome, potencial mínimo, ordem e quantos mostrar */
  set: "A" as Setor, fil: "todos" as FiltroBusca, nome: "", pot: 0, ord: "forca" as OrdemBusca, lim: 50,
  /** recado da última ação: aparece uma vez, no alto da aba */
  msg: "",
  /** dispensa à espera da confirmação */
  conf: null as Id | null,
  pre: null as Pre | null,
  /** investimento à espera da confirmação, quando ela abriu (ms) e o quadro "Investir no clube" aberto */
  invC: null as AlvoInv | null, invT: 0, invA: false,
  /** leva o jogador aberto ao meio da tela no próximo desenho (renovar pelo quadro de contratos, nova proposta) */
  rolar: false,
  /** sobra da versão web (limpa a cada passo; nada mais a usa) */
  vendas: null as Id[] | null
};
// trocar de aba fecha o jogador aberto e a confirmação; avançar o jogo também
aoLimpar(motivo => { mv.sel = null; mv.conf = null; if (motivo === "passo") mv.vendas = null; });

/** muda o estado da aba e redesenha */
export function mudarMv(f: (m: typeof mv) => void) { f(mv); avisar(); }

type Res = {erro?: string; msg?: string} | null | undefined | void;
/** uma ação do motor na aba: roda, salva e redesenha, e guarda o recado (erro ou mensagem) para o alto da aba.
 * Resposta null (comando que não fez nada) não muda nada, como na versão web. */
export function fazer(f: (G: Jogo) => Res) {
  agir(G => { const r = f(G); if (r === null) return; const m = r ? r.erro || r.msg || "" : ""; if (m) mv.msg = m; G.aviso = ""; });
}
