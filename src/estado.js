// Estado compartilhado entre os módulos.
// G (o jogo aberto) e BASE (a base de jogadores) são lidos em quase todo o código: ficam como variáveis exportadas, que os
// módulos leem direto (ligação viva) e trocam só por setG/setBASE. O resto do estado da página que mais de um módulo
// altera fica no objeto S.
import {BASE_TXT} from "@dados";
import {lerBase} from "./data/base.js";

export let G = null;
export let BASE = lerBase(BASE_TXT);
export const setG = v => (G = v);
export const setBASE = v => (BASE = v);

export const S = {
  // competição e dia do jogo em montagem ou em andamento (motor)
  compSus: null, diaJogo: null,
  // página
  ultAba: null, avisoEsc: "", salvoIncompat: false, aba: "jogo", divTab: "A", escolha: null, trocando: false, regrasDe: null,
  // salvamento
  statusSalvo: "", db: null, uid: null, dbLido: false, filaSalvar: Promise.resolve(), timerSalvar: 0,
  // lista de jogos salvos
  listaVis: false, apagarCid: null, confDesde: 0
};
