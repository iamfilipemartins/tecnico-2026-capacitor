// Nome e proposta do jogo: os deste repositório (src/marca-padrao.js), trocados campo a campo pelos da base (NOMES.jogo),
// para uma versão com outra base poder ter outro nome:
//  - nome: título, cabeçalho e mensagens; arquivo: nome do arquivo do jogo salvo (sem acentos);
//  - chamada: uma linha no cabeçalho da escolha de clube; intro: um parágrafo na escolha de clube e nas regras.
import {NOMES} from "@dados";
import {MARCA} from "./marca-padrao.js";

export const JOGO = {...MARCA, ...(NOMES.jogo || {})};
