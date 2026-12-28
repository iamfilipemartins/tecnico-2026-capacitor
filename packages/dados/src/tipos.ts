// O que uma base precisa exportar (a fictícia, em ficticio.ts, ou outra, por DADOS=caminho: docs/DADOS.md).

/** Textos que dependem da base: nome da liga e da Copa, regras, créditos. */
export interface Nomes {
  /** prefixo do armazenamento: jogos salvos de bases diferentes não se misturam */
  id: string;
  /** "ficticio", "real"… */
  conjunto: string;
  /** temporada em que o jogo começa (sem ele, 2026); as idades da base ficam sempre na escala de 2026 */
  ano?: number;
  /** regras de acesso e queda (sem elas, as do artefato original): quem sobe da Série C também ganha força; quem cai
   * perde um pouco, mas guarda o maior overall da carreira (o potencial) e, na temporada seguinte, a faixa da forma vai
   * mais alto. Com a 6ª coluna de CLUBES_TXT, vale também para quem caiu antes da primeira temporada */
  acessoQueda?: boolean;
  /** a carreira começa na pré-temporada da primeira temporada (janela de transferências aberta, patrocínio e categoria
   * de base para escolher), não na rodada 1 */
  preTemporada?: boolean;
  /** replay do gol no jogo ao vivo: a jogada que o narrador descreve, mostrada com as camisas no campinho */
  replayGol?: boolean;
  liga: string;
  copa: string;
  /** apelidos para os garotos da categoria de base */
  apelidosBase: string[];
  /** título do artefato (opcional) */
  titulo?: string;
  /** nome e proposta do jogo (opcional; apps/web/src/marca.js) */
  jogo?: {nome?: string; arquivo?: string; chamada?: string; intro?: string;
    /** símbolo da marca no cabeçalho, no lugar da bola (antes da escolha do clube): o viewBox e o miolo de um SVG só
     * com formas (path, circle, ellipse, rect, line), sem texto, estilos nem transformações */
    simbolo?: {vb: string; svg: string}};
  txt: {mando: string; fama: string; hab: string; assist: string; classicos: string; auge: string; estadios: string; cred: string; sobre: string};
}

/** Desenho da camisa 1 de um clube, no viewBox 0 0 24 24 da camisa (o corpo vai de x 6,7 a 17,3 e de y 2,5 a 21,5).
 * Sem desenho, a camisa é lisa: corpo na cor 1, mangas e gola na cor 2. */
export interface Uniforme {
  /** v: listras verticais; h: listras horizontais; f: faixa diagonal (do ombro direito ao quadril esquerdo de quem
   * olha); p: faixas horizontais no peito; l: lisa, para dizer a cor das mangas e da gola */
  t: "v" | "h" | "f" | "p" | "l";
  /** v e h: [cor, largura] que se repetem de um lado ao outro do corpo (v) ou do ombro à barra (h); p: as faixas do
   * peito, de cima para baixo */
  s?: [string, number][];
  /** cor de fundo (f, p e l) */
  b?: string;
  /** cor da faixa diagonal (f) */
  k?: string;
  /** onde começam as faixas do peito (p) */
  y?: number;
  /** cor das mangas; sem ela, as listras seguem pelas mangas */
  m?: string;
  /** cor da gola; sem ela, a cor 2 do clube */
  g?: string;
}

/** As exportações de uma base. */
export interface Dados {
  /** um clube por linha: sigla,nome,divisão,cor1,cor2 e, opcional, a série na temporada anterior */
  CLUBES_TXT: string;
  /** um jogador por linha, separado por ";" (data/base.ts lê) */
  BASE_TXT: string;
  /** fator de mando de campo por clube (1 = média) */
  MANDO: Record<string, number>;
  /** tamanho da torcida por clube (1 a 5) */
  TORCIDA: Record<string, number>;
  /** estádio de cada clube: [nome, capacidade] */
  ESTADIOS: Record<string, [string, number]>;
  /** clubes com time feminino */
  FEM: Set<string>;
  /** clássicos: "SIG1|SIG2" (em ordem alfabética) → nome */
  CLASSICOS: Record<string, string>;
  /** final da Copa: [estádio, capacidade, cidade] */
  FINAL_COPA: [string, number, string];
  /** auge dos consagrados: "nome|clube" → força */
  PICO: Record<string, number>;
  /** características dos consagrados: "nome|clube" → habilidades */
  HAB_REAL: Record<string, string[]>;
  /** migração de jogos salvos em bases antigas */
  CHAVES_ANT: string[];
  F_ANT: number[];
  NOMES: Nomes;
  /** desenho da camisa 1 por clube (opcional): listras, faixa diagonal ou faixas no peito; quem não está aqui usa a
   * camisa lisa */
  UNIFORMES?: Record<string, Uniforme>;
  /** [calção, meião] com a camisa 1, por clube (opcional): quem não está aqui usa as duas cores da camisa */
  CALCOES?: Record<string, [string, string]>;
  /** a aparência de um jogador nas cenas em 3D (opcional): "nome|clube" → um código curto (docs/DADOS.md). Quem não está aqui
   * tem a aparência sorteada */
  APARENCIA?: Record<string, string>;
}
