// Estado da página. G, BASE e o estado do motor vêm de @jogo/motor (ligação viva: os módulos leem direto e trocam só por
// setG/setBASE). O resto do estado da página que mais de um módulo altera fica no objeto S.
export {BASE, EM, G, setBASE, setG} from "@jogo/motor/estado";

export const S = {
  // página
  ultAba: null, avisoEsc: "", aba: "jogo", divTab: "A", escolha: null, trocando: false, regrasDe: null,
  // salvamento
  statusSalvo: "", db: null, uid: null, dbLido: false, filaSalvar: Promise.resolve(), timerSalvar: 0,
  // lista de jogos salvos
  listaVis: false, apagarCid: null, confDesde: 0
};
