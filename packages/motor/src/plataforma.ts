// Plataforma: o que o jogo pede do lugar onde roda. Na interface web são o navegador e o artefato do Claude
// (apps/web/src/platform/web.js) e a versão web do GitHub Pages (apps/web/src/platform/site.js); o app React Native
// (apps/mobile/src/plataforma) segue o mesmo contrato.
// O motor não usa nada disto: é o contrato das interfaces.

/** armazenamento de texto, síncrono (localStorage, ou um espelho em memória gravado em arquivos em segundo plano) */
export interface Armazem {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

/** conteúdo de um arquivo a salvar (um Blob serve) */
export interface ConteudoArquivo {
  text(): Promise<string>;
}

export interface Plataforma {
  /** roda como app instalado (Android ou iOS) */
  nativo: boolean;
  armazem: Armazem;
  /** salva o arquivo do jogo pelo jeito do sistema (menu de compartilhar) e devolve o recado para o jogador;
   * null: a plataforma não tem um jeito próprio e o jogo usa o download do navegador */
  salvarArquivoNativo(nome: string, conteudo: ConteudoArquivo): Promise<string | null>;
  /** mantém a tela ligada (jogo ao vivo) ou devolve o controle ao sistema */
  telaLigada(on: boolean): void;
  /** vibração curta (gols do seu jogo) */
  vibrar(): void;
  /** botão voltar do Android: a função fecha o que está por cima e devolve true; sem nada para fechar, o app vai para
   * segundo plano */
  aoVoltar(fn: () => boolean): void;
  /** prepara a plataforma (lê os jogos salvos, barras do sistema...) e chama start com os dados da recarga a quente do
   * artefato ({} fora dele) */
  iniciarApp(start: (dados: Record<string, unknown>) => void): void | Promise<void>;
}
