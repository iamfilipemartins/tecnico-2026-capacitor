// Armazém do app aberto no navegador (expo start --web, testes): o localStorage, como na versão web
import type {Armazem} from "@jogo/motor/plataforma";

export const armazem: Armazem = {
  getItem: k => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
  removeItem: k => localStorage.removeItem(k)
};
export const gravarPendentes = () => Promise.resolve();
export function hidratar() {}
