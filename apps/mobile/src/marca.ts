// Nome e proposta do jogo: vêm do conjunto de dados (NOMES.jogo), como na versão web (apps/web/src/marca.js)
import {NOMES} from "@dados";

export const JOGO = {nome: "Técnico 2026", arquivo: "Tecnico 2026", chamada: "", intro: "", ...(NOMES.jogo || {})};
