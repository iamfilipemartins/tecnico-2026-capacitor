// O jogo aberto para as telas. O motor guarda o jogo em G (mutável); as telas assinam um contador de versão que sobe a
// cada mudança (useSyncExternalStore) e redesenham. Cada ação muda o jogo por um comando do motor, salva e avisa.
import {useSyncExternalStore} from "react";
import "./motor";
import {BASE, G, setBASE, setG} from "@jogo/motor/estado";
import {carregarLocal, salvarLocal} from "@jogo/motor/save/local";
import {novaCarreira} from "@jogo/motor/comandos";
import type {Jogo, Sigla} from "@jogo/motor/tipos";
import {plataforma} from "./plataforma";

/** a base do conjunto de dados (a de um CSV importado entra no lugar dela com o jogo) */
export const BASE0 = BASE;
let versao = 0;
const ouvintes = new Set<() => void>();
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export function avisar() { versao++; for (const f of ouvintes) f(); }
/** o jogo aberto (null antes de escolher o clube); a tela redesenha quando ele muda */
/** conta as mudanças do jogo: um número novo a cada aviso */
export const useVersao = () => useSyncExternalStore(assinar, () => versao);
export function useJogo(): Jogo | null { useSyncExternalStore(assinar, () => versao); return G; }

export function salvar() { if (G) salvarLocal(plataforma.armazem, G, BASE); }
/** abre o jogo guardado no aparelho; false se não há */
export function abrirSalvo(): boolean {
  const r = carregarLocal(plataforma.armazem, BASE0);
  if (r) { setG(r.g); setBASE(r.base); }
  avisar();
  return !!r;
}
/** uma ação do jogador: muda o jogo, salva e redesenha */
export function agir(f: (G: Jogo) => void) { if (!G) return; f(G); salvar(); avisar(); }
/** começa uma carreira no clube escolhido */
export function comecar(s: Sigla) { setG(novaCarreira(BASE, s, BASE !== BASE0)); salvar(); avisar(); }
/** deixa a tela desenhar ("processando") antes de uma conta pesada do motor */
export const depoisDeDesenhar = (f: () => void) => new Promise<void>(ok => requestAnimationFrame(() => setTimeout(() => { f(); ok(); }, 0)));
