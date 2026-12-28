// A sorte dos testes, a do motor (que ele guarda ao carregar) separada da do three: ele tira números de Math.random a cada peça
// que cria, e mudar o desenho de um corpo mudaria a partida sorteada. Chame aSorte(semente) com o motor já carregado.
import {criarSorte} from "../../motor/tests/sorte.js";
export function aSorte(semente) { const outra = criarSorte(9); Math.random = () => outra.proximo(); globalThis.reiniciarSorte(semente); }
