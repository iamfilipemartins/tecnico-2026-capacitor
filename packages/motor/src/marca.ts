// Nome e proposta do jogo. Vêm do conjunto de dados (NOMES.jogo), para uma versão com outra base poder ter outro nome:
//  - nome: título, cabeçalho e mensagens; arquivo: nome do arquivo do jogo salvo (sem acentos);
//  - chamada: uma linha no cabeçalho da escolha de clube; intro: um parágrafo na escolha de clube e nas regras;
//  - simbolo: o desenho da marca no cabeçalho (sem ele, a bola).
import {NOMES} from "@dados";

export const JOGO: {nome: string; arquivo: string; chamada: string; intro: string; simbolo?: {vb: string; svg: string}} = {nome: "Técnico 2026", arquivo: "Tecnico 2026", chamada: "", intro: "", ...(NOMES.jogo || {})};
