// Estado do motor.
// G (o jogo aberto) e BASE (a base de jogadores) são lidos em quase todo o código: ficam como variáveis exportadas, que os
// módulos leem direto (ligação viva) e trocam só por setG/setBASE.
import {BASE_TXT} from "@dados";
import {lerBase} from "./data/base.ts";
import type {EstadoMotor, Jogo, JogadorBase} from "./tipos.ts";

export let G: Jogo | null = null;
export let BASE: JogadorBase[] = lerBase(BASE_TXT);
export const setG = (v: Jogo | null) => (G = v);
export const setBASE = (v: JogadorBase[]) => (BASE = v);

// fora de G (não vão para o jogo salvo): competição e dia do jogo em montagem ou em andamento, e se o último jogo salvo
// lido era de uma versão incompatível
export const EM: EstadoMotor = {compSus: null, diaJogo: null, salvoIncompat: false};
