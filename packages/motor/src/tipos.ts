// Tipos do motor: o formato de G (o jogo aberto, que é também o que vai para o jogo salvo) e das peças dele.
// Os nomes dos campos são curtos porque vêm do formato do jogo salvo: não renomeie (quebraria os jogos salvos).

/** sigla do clube ("ABC"); também LIVRE (sem clube) e BASE_C (categoria de base) */
export type Sigla = string;
/** id do jogador: o índice dele em G.P */
export type Id = number;
/** setor: goleiro, defensor, meio-campista, atacante */
export type Setor = "G" | "D" | "M" | "A";
/** setor de jogador de linha (sem o goleiro) */
export type SetorLinha = Exclude<Setor, "G">;
export type Div = "A" | "B";
/** série de um clube: A e B disputam o campeonato; na C, o clube fica uma temporada fora das competições (base com clubes na Série C) */
export type Serie = Div | "C";
/** lado na partida: mandante (home) ou visitante (away) */
export type Lado = "h" | "a";
export type Fase = "liga" | "playoff" | "final" | "fim" | "mercado";
export type Estrategia = "equilibrado" | "posse" | "retranca" | "ataque";
/** "4-4-2", "4-3-3"... (as chaves de FORM) */
export type Formacao = string;
/** quantos por setor */
export type PorSetor<T = number> = Record<Setor, T>;
/** dicionário por sigla de clube */
export type PorClube<T> = Record<Sigla, T>;
/** dicionário por id de jogador */
export type PorId<T> = Record<Id, T>;

/** um clube da base (uma linha de CLUBES_TXT) */
export interface Clube {
  s: Sigla;
  n: string;
  /** divisão inicial ("A", "B" ou "C": na Série C, fora das competições na primeira temporada) */
  d: string;
  /** cores (hex) */
  c1: string;
  c2: string;
  /** série na temporada anterior (opcional): quem estava numa série acima caiu antes da primeira temporada */
  ant?: string;
}

/** um jogador como vem da base (uma linha de BASE_TXT) */
export interface JogadorBase {
  /** clube */
  c: Sigla;
  /** nome */
  n: string;
  /** número da camisa ("" quando não tem) */
  num: string;
  /** posição mostrada (G, DEF, MC, ATA) */
  pos: string;
  s: Setor;
  /** idade em 2026 (null: desconhecida) */
  i: number | null;
  /** força */
  f: number;
  /** potencial */
  pot: number;
  /** características: "Fin", "Pas", "Dri", "Cab", "Col", "Ref"... */
  hab: string[];
}

/** um jogador no jogo (G.P[id]) */
export interface Jogador extends JogadorBase {
  id: Id;
  /** clube e nome originais (identidade na base: chave do jogo salvo) */
  oc: Sigla;
  on: string;
  /** força de referência da temporada (a forma f varia em volta dela) */
  ce: number;
  /** força no começo da temporada */
  fx: number;
  /** maior força que já teve */
  mx: number;
  /** cartões amarelos acumulados (campeonato) */
  am: number;
  /** jogos de suspensão (campeonato) */
  sus: number;
  /** lesões na temporada */
  les: number;
  /** gols, jogos, cartões amarelos, cartões vermelhos e assistências no campeonato */
  g: number;
  j: number;
  ca: number;
  cv: number;
  as: number;
  /** fim do contrato (temporada); null: sem contrato */
  ct: number | null;
  /** salário (mil por mês) */
  sal: number;
  /** temporada em que anunciou a aposentadoria */
  apo?: number | null;
  /** clube que o emprestou (null/ausente: não está emprestado) */
  ep?: Sigla | null;
  /** temporada seguinte à queda do clube (regras de acesso e queda): nela, a faixa da forma vai mais alto */
  qd?: number | null;
  /** fôlego perdido no jogo anterior da semana (desgaste) */
  dg?: number;
  /** até que dia está lesionado */
  lv?: number;
  /** na Copa: gols, jogos, amarelos, vermelhos e suspensão */
  kg?: number;
  kj?: number;
  ka?: number;
  kac?: number;
  /** amarelos na Copa (acumulados para suspensão) */
  kam?: number;
  ksus?: number;
  kvm?: number;
  /** jogos e clube na temporada anterior a uma troca (estatísticas) */
  cam?: number;
  camC?: Sigla;
  /** histórico de forças (temporadas) */
  t?: number[] | null;
  /** texto de histórico do jogador */
  h?: string;
  /** joia da base (potencial extra) */
  joia?: number;
}

/** um jovem revelado na base (ainda não é jogador do jogo: vira um ao ser promovido) */
export interface Prospecto {
  n: string;
  /** posição mostrada (G, DEF, MC, ATA) */
  pos: string;
  s: Setor;
  /** idade em 2026 (como em JogadorBase) */
  i: number;
  /** força e potencial */
  f: number;
  pot: number;
  hab: string[];
  /** joia (potencial 10 acima) */
  joia?: number;
  rid?: undefined;
  ren?: undefined;
}
/** um jogador que renasceu no seu time e está na base (fora do elenco) */
export interface Renascido {
  /** id dele em G.P */
  rid: Id;
  /** temporada em que renasceu */
  ren: number;
  n?: undefined;
}
/** um jovem da categoria de base (G.base[]): um prospecto novo ou um jogador que renasceu (rid) */
export type Garoto = Prospecto | Renascido;

/** linha da tabela de um campeonato (G.tab[s]) */
export interface LinhaTabela {
  j: number;
  v: number;
  e: number;
  d: number;
  gp: number;
  gc: number;
  p: number;
}
/** linha da classificação: a da tabela com a sigla e o saldo */
export interface LinhaClassificacao extends LinhaTabela {
  s: Sigla;
  sg: number;
}

/** um jogo do seu clube na temporada (G.camp[]) */
export interface JogoCampanha {
  adv: Sigla;
  casa: boolean;
  /** placar e resultado (null: rodada jogada antes de você assumir o clube) */
  gp: number | null;
  gc: number | null;
  r: "V" | "E" | "D" | null;
  /** capacidade do estádio (jogos em casa) */
  cp?: number;
  /** público */
  pu?: number;
}

/** tipo de evento: gol, pênalti perdido, substituição, amarelo, vermelho, lesão, jogador de linha no gol */
export type TipoEvento = "gol" | "pp" | "sub" | "am" | "vm" | "les" | "gk";
/** evento de partida: [minuto, tipo, jogador, lado, ...detalhes]. Detalhes: gol [assistência ou null, "pen"/"fal"];
 *  pp [goleiro ou null, "def"/"fora"/"trave"]; sub [quem saiu] (o id é quem entrou); vm [1 se foi o 2º amarelo];
 *  les [semanas fora] */
export type Evento = [m: number, tipo: TipoEvento, id: Id, l: Lado, x?: number | null, y?: string];

/** cobradores escolhidos pelo técnico */
export interface Cobradores {
  pen: Id | null;
  fal: Id | null;
  /** ordem dos cobradores na disputa de pênaltis */
  ord?: (Id | null)[];
}

/** força de um time: índices de ataque e de defesa (indices e idxLado) */
export interface Indices {
  att: number;
  def: number;
}

/** quem saiu sem substituição: [id, motivo (vm: expulso; les: lesionado), quem ficou com a vaga dele] (a vaga, quando
 *  quem saiu era o goleiro: o jogador de linha que deu lugar ao goleiro reserva ou que foi para o gol) */
export type Fora = [id: Id, motivo: "vm" | "les", vaga?: Id];

/** um time numa partida em andamento (P.L.h / P.L.a) */
export interface Escalacao {
  /** em campo */
  on: Id[];
  /** titulares */
  ini: Id[];
  /** substituídos */
  saiu: Id[];
  /** fora do jogo sem substituição */
  fora: Fora[];
  /** substituições feitas e paradas usadas */
  sub: number;
  par: number;
  /** parada aberta (as trocas do mesmo minuto cabem nela) */
  aberta: boolean;
  /** minutos em que a IA para para trocar */
  plano: number[];
  cob: {pen: Id | null; fal: Id | null} | null;
  /** fôlego de cada um (0 a 100) */
  en: PorId<number>;
  /** capitão */
  cap: Id | null;
  est: Estrategia;
  /** estratégia no começo do jogo */
  est0?: Estrategia;
  /** jogador de linha improvisado no gol */
  gol?: Id;
  /** retrato do jogo na última reavaliação de estratégia da IA (placar, em campo, trocas, estratégia do adversário) */
  sinal?: string;
  /** mudanças de formação feitas pela IA (no máximo 2 por jogo) */
  tat?: number;
}

/** estatísticas de um lado: posse, chances, finalizações, no alvo, pênaltis */
export interface EstatLado {
  pos: number;
  ch: number;
  fin: number;
  alvo: number;
  pen: number;
}
export interface Estatisticas {
  h: EstatLado;
  a: EstatLado;
  /** posse dos últimos minutos (média que esquece devagar); falta antes do primeiro minuto */
  pr?: number;
}

/** uma cobrança da disputa de pênaltis: [lado, batedor, convertido (1 ou 0), goleiro adversário] */
export type CobrancaPen = [l: Lado, id: Id, ok: number, gk: Id | null];
/** disputa de pênaltis: gols de cada lado, quem venceu e a sequência das cobranças */
export interface Penaltis {
  h: number;
  a: number;
  v: Lado;
  seq?: CobrancaPen[];
}

/** grande chance perdida: [minuto, lado, como (defesa do goleiro, para fora, trave, salva em cima da linha), autor,
 *  goleiro adversário, quantos eventos havia (posição na lista de eventos)] */
export type Chance = [m: number, l: Lado, tipo: "def" | "fora" | "trave" | "linha", id: Id, gk: Id | null, nev: number];
/** mudança de estratégia da IA: [minuto, lado, estratégia nova, quantos eventos havia] */
export type MudancaEst = [m: number, l: Lado, est: Estrategia, nev: number];

/** uma partida em andamento (G.partida.A[] / B[]) */
export interface Partida {
  h: Sigla;
  a: Sigla;
  neutro: boolean;
  gh: number;
  ga: number;
  ev: Evento[];
  /** amarelados na partida */
  am: Id[];
  L: Record<Lado, Escalacao>;
  /** seus lesionados esperando o técnico escolher quem entra (partida ao vivo) */
  pend: Id[];
  /** seu goleiro que saiu sem reposição, esperando o técnico decidir quem vai para o gol (partida ao vivo) */
  golPend?: Id | null;
  /** nome do clássico ("" se não é) */
  cl: string;
  /** grandes chances perdidas */
  ch?: Chance[];
  /** mudanças de estratégia da IA (só para o narrador) */
  me?: MudancaEst[];
  /** motivação: normal, briga (por título ou contra a queda), nada */
  mot?: string;
  /** posse: o dia de cada time no jogo e as fases de pressão (ruído que muda a cada minuto) */
  pb?: number;
  pm?: number;
  /** público e renda */
  pub?: number;
  renda?: number;
  st?: Estatisticas;
  cap?: number;
  /** placar da ida (Copa) e pênaltis */
  pi?: number[];
  pen?: Penaltis;
  /** Copa: 1 nos jogos de ida (empate não vai para os pênaltis) e 1 em todos (o narrador fala dos cartões da Copa) */
  p0?: number;
  kc?: number;
  /** notas de quem jogou, no fim do jogo: [nota, parte individual (gols, cartões, defesas...)] */
  nt?: PorId<[nota: number, ind: number]>;
  /** registro do narrador (só a tela, no seu jogo) */
  narr?: Narracao[];
  /** até onde o registro do narrador já foi (narrador.ts) */
  nst?: EstadoNarracao;
  /** as jogadas que se viram no campinho, pela posição do lance em ev (ou a chave da grande chance): a lista de frases e a posição nela */
  como?: JogadasVistas;
  /** disputa de pênaltis ao vivo (seu jogo): cobranças já mostradas e minutos do relógio desde o começo dela */
  penK?: number;
  penT?: number;
}

export type JogadasVistas = Record<string, [lista: string, k: number]>;
/** uma linha do registro do narrador: [minuto ("45'"), classe, ícone, cor, clube, título, texto] */
export type Narracao = [min: string, cls: string, ic: string, c1: string, kick: string, tit: string, txt: string];
/** até onde o registro do narrador foi: eventos, mudanças de estratégia e grandes chances já narrados, e as fases ("i"
 *  começo, "t" intervalo, "s" 2º tempo, "f" fim, "p" pênaltis) */
export interface EstadoNarracao {
  ev: number;
  me: number;
  /** falta nos jogos salvos antes das grandes chances (vale 0) */
  ch: number;
  f: string;
}

/** a rodada em andamento (G.partida) */
export interface Rodada {
  tipo: "liga" | "copa" | "playoff";
  /** rótulo ("Rodada 3", "Copa · Oitavas"...) */
  rot: string;
  min: number;
  /** dia do jogo (dias desde o começo do ano) */
  dia: number | null;
  /** fora de jogo nesta rodada (lesionados e suspensos) */
  fora: Id[];
  A: Partida[];
  B: Partida[];
}

/** escalação resumida de um jogo terminado */
export interface EscalacaoFeita {
  cap: Id | null;
  ini: Id[];
  fora: Fora[];
}

/** um jogo terminado, como fica em G.ult */
export interface JogoFeito {
  h: Sigla;
  a: Sigla;
  gh: number;
  ga: number;
  ev: Evento[];
  L: Record<Lado, EscalacaoFeita>;
  /** motivação (normal, briga, copa, playoff, nada), capacidade do estádio, público e renda (só nos jogos com público) */
  mt?: string;
  cp?: number;
  pu?: number;
  rd?: number;
  st: Estatisticas;
  cl?: string;
  /** só no seu jogo: grandes chances defendidas por cada goleiro e a nota de cada um que jogou */
  df?: PorId<number>;
  nt?: PorId<number>;
  pen?: Penaltis;
  pi?: number[];
  /** 1: campo neutro (final da Copa) */
  neutro?: number;
  /** placar agregado (playoff) */
  agr?: number[];
  /** registro do narrador (seu jogo) */
  narr?: Narracao[];
  /** as jogadas que se viram no campinho (seu jogo) */
  como?: JogadasVistas;
}

/** resultado resumido de um jogo da Copa */
export interface JogoCopa {
  h: Sigla;
  a: Sigla;
  gh: number;
  ga: number;
  /** placares da ida e da volta */
  legs?: [number, number][];
  pen?: Penaltis;
  pi?: number[];
}

/** a última rodada jogada (G.ult) */
export interface UltimaRodada {
  rot: string;
  A: JogoFeito[];
  B: JogoFeito[];
  tipo?: "copa";
  /** a rodada da Copa jogada no meio da semana */
  copa?: {rot: string; jogos: JogoCopa[]};
}

/** uma rodada terminada, como sai de encerrarPartidas (vira G.ult) */
export interface RodadaFeita {
  rot: string;
  tipo: Rodada["tipo"];
  A: JogoFeito[];
  B: JogoFeito[];
}

/** a Copa da temporada (G.copa) */
export interface Copa {
  seed: number;
  /** fase atual (índice) */
  fase: number;
  /** confrontos da fase: [mandante da ida, visitante da ida] */
  jogos: [Sigla, Sigla][];
  /** placares da ida de cada confronto */
  ida?: [number, number][] | null;
  /** 0: ida; 1: volta */
  perna?: number;
  /** quem segue vivo e quem entrou direto nas oitavas */
  vivos: Sigla[];
  diretos: Sigla[];
  /** fases já jogadas */
  res: {fase: number; jogos: JogoCopa[]}[];
  /** gols na Copa por jogador */
  art: PorId<number>;
  campeao: Sigla | null;
  vice: Sigla | null;
}

/** playoff da Série B (G.po): dois confrontos de ida e volta */
export interface Playoff {
  conf: [Sigla, Sigla][];
  perna: number;
  /** placar agregado de cada confronto */
  ag: [number, number][];
  venc: Sigla[];
}

/** manchete do jornal */
export interface Manchete {
  ic: string;
  t: string;
  peso: number;
}

/** prêmio individual: [nome, clube, valor] (média, gols ou assistências) */
export type Premio = [n: string, c: Sigla, v: number];
/** prêmios de uma série */
export interface PremiosSerie {
  craque: Premio | null;
  rev: Premio | null;
  art: Premio | null;
  gar: Premio | null;
  /** seleção da temporada (4-3-3) */
  sel: Selecionado[];
}
/** um jogador da seleção da temporada: [nome, clube, setor, média] */
export type Selecionado = [n: string, c: Sigla, s: Setor, v: number];

/** balanço do seu clube na temporada (R$ mi): receitas (bilheteria, patrocínio, prêmios, TV, vendas) e despesas (compras,
 *  custos do clube, investimentos, manutenção, salários) */
export interface Balanco {
  bil: number;
  comp: number;
  cus: number;
  inv: number;
  man: number;
  pat: number;
  prem: number;
  sal: number;
  tv: number;
  vend: number;
}

/** metas da diretoria (G.dir) */
export interface Diretoria {
  /** confiança (0 a 100) */
  conf: number;
  /** 1: já avisou que está insatisfeita (volta a 0 com a confiança em 40) */
  alerta: number;
  temp: number;
  /** rodada em que o técnico assumiu (a posição só conta 10 rodadas depois) */
  desde: number;
  /** quanto a confiança mudou na última rodada */
  ult: number;
  /** meta no campeonato: posição máxima (0: subir, na B) e o texto */
  liga: {pos: number; txt: string};
  /** meta na Copa: fase a alcançar (índice de COPA.nomes) e o texto; null: sem meta */
  copa: {fase: number; txt: string} | null;
  fin: {txt: string};
}

/** demissão (G.dem): de onde, quando e os convites */
export interface Demissao {
  de: Sigla;
  temp: number;
  rod: number;
  /** confiança da diretoria na demissão */
  conf: number;
  /** meio: demitido durante a temporada; fim: a diretoria não renovou; queda: o clube caiu para a Série C */
  quando: "meio" | "fim" | "queda";
  /** clubes que oferecem o cargo */
  ofs: Sigla[];
}

/** tipo de patrocínio (as chaves de PAT_TIPOS) */
export type TipoPat = "fixo" | "meta" | "vit" | "gols" | "copa" | "titulo" | "luvas" | "bienal";
/** meta do bônus de patrocínio no campeonato (as chaves de OBJ_TXT) */
export type ObjetivoPat = "top4" | "top10" | "fica" | "sobe";
/** proposta de patrocínio (G.pat.of[]): as condições sorteadas, em frações do valor base (faltam nas de jogos salvos antigos) */
export interface OfertaPat {
  /** patrocinador */
  n: string;
  t: TipoPat;
  /** multiplicador do valor base (mercado do ano e sorteio) */
  k: number;
  /** parte fixa */
  f?: number;
  /** bônus (meta, vitória, gol, fase da Copa, título) ou luvas */
  x?: number;
  /** Copa: bônus se for campeão */
  y?: number;
}
/** valores de um patrocínio com a força atual do time (R$ mi): a parte fixa e o que o tipo acrescenta */
export interface ValoresPat {
  fixo: number;
  /** meta no campeonato: bônus e a meta */
  bonus?: number;
  obj?: ObjetivoPat;
  /** por vitória e por gol no campeonato */
  vit?: number;
  gol?: number;
  /** Copa: por fase vencida e se for campeão */
  fase?: number;
  camp?: number;
  /** título: bônus e a série */
  tit?: number;
  div?: Div;
  /** luvas na assinatura */
  luvas?: number;
  /** 2: duas temporadas com o valor travado */
  anos?: number;
}
/** contrato de patrocínio assinado (G.pat.ok): os valores da oferta, o patrocinador e o bônus já recebido */
export interface ContratoPat extends ValoresPat {
  n: string;
  t: TipoPat;
  /** clube que assinou (falta no contrato herdado ao assumir outro clube no meio da temporada) */
  c?: Sigla;
  /** bônus recebido até agora (R$ mi) */
  bon?: number;
  /** 1: assinado sem escolha (a oferta fixa na rodada 1, ou o contrato que o clube novo já tinha) */
  auto?: number;
  /** 1: segundo ano de um contrato de duas temporadas */
  ano2?: number;
  /** contrato de duas temporadas: vale até esta temporada */
  ate?: number;
}
/** patrocínio do seu clube na temporada (G.pat) */
export interface Patrocinio {
  temp: number;
  /** mercado de patrocínio do ano (0,78 a 1,22); falta depois de assumir outro clube no meio da temporada */
  clima?: number;
  /** ofertas e o contrato assinado (null: ainda não escolheu) */
  of: OfertaPat[];
  ok: ContratoPat | null;
}

/** situação de uma proposta recebida: nova; pedi (você pediu mais); aceita (o clube topou o pedido: falta você confirmar);
 *  ultima (o clube subiu até o teto); fim (venceu ou o clube desistiu: sai da lista) */
export type SituacaoOferta = "nova" | "pedi" | "aceita" | "ultima" | "fim";

/** proposta de outro clube por um jogador seu (G.ofertas[]): compra ou, com t "emp", empréstimo */
export interface Oferta {
  id: Id;
  clube: Sigla;
  /** valor oferecido (empréstimo: 0) */
  v: number;
  /** o máximo que o clube paga, que não aparece (empréstimo: não tem até o jogo ser salvo e aberto) */
  max?: number;
  /** por quantas vezes de resposta (dias ou rodadas) ainda vale */
  ate: number;
  st: SituacaoOferta;
  /** quanto você pediu (st "pedi") */
  pv?: number;
  /** empréstimo: titular garantido (1) ou não (0) e a taxa que o clube paga */
  t?: "emp";
  tit?: number;
  taxa?: number;
}

/** tipo de negociação: compra (ou contratação de quem está sem clube), renovação, oferecer um jogador seu por empréstimo
 *  (cede) ou pedir um emprestado (pede) */
export type TipoNeg = "compra" | "renova" | "cede" | "pede";
/** situação de uma negociação: env (enviada), contra (contraproposta), acordo (a compra espera você confirmar), ok (fechada),
 *  rec (recusada) */
export type SituacaoNeg = "env" | "contra" | "acordo" | "ok" | "rec";

/** o que toda negociação do seu clube tem (G.neg[]) */
export interface NegBase {
  /** número da negociação (G.negN) */
  k: number;
  t: TipoNeg;
  id: Id;
  /** clube do jogador quando a proposta foi feita (LIVRE se estava sem clube; renova e cede: o seu) */
  c: Sigla;
  /** valor, salário e anos de contrato (renova: temporadas a mais, 0 muda só o salário; empréstimo: v 0, an 0 e o salário
   *  atual) */
  v: number;
  sal: number;
  an: number;
  st: SituacaoNeg;
  /** quantas propostas já foram feitas por ele (na terceira sem acordo, o clube encerra) */
  n: number;
  /** resposta e em que vez de resposta (G.tick) chegou */
  msg?: string;
  tk?: number;
  /** o clube encerrou a negociação nesta janela (1) */
  fim?: number;
  /** contraproposta: valor e salário pedidos */
  cv?: number;
  cs?: number;
  /** quantas vezes de resposta a contraproposta ou o acordo ainda valem */
  ate?: number;
}
/** compra ou renovação: leva os fatores sorteados na primeira proposta, que valem para as seguintes */
export interface NegProposta<T extends "compra" | "renova" = "compra" | "renova"> extends NegBase {
  t: T;
  /** fator do mínimo que o clube aceita, do salário que o jogador pede e da chance de quem quase não joga recusar a
   *  renovação (r3 falta em jogos salvos antigos) */
  r1: number;
  r2: number;
  r3?: number;
}
/** empréstimo: ceder um jogador seu ou pedir um de outro clube (sem fatores sorteados) */
export interface NegEmprestimo<T extends "cede" | "pede" = "cede" | "pede"> extends NegBase {
  t: T;
  r1?: undefined;
  r2?: undefined;
  r3?: undefined;
}
/** negociação do seu clube (G.neg[]); um membro por tipo, para que x.t === "cede" || x.t === "pede" estreite os dois lados */
export type Negociacao = NegProposta<"compra"> | NegProposta<"renova"> | NegEmprestimo<"cede"> | NegEmprestimo<"pede">;

/** transferência: [ano, rodada (0 na pré-temporada), jogador, de, para, preço, empréstimo (1)] */
export type Transferencia = [ano: number, rod: number, id: Id, de: Sigla, para: Sigla, preco: number, emp?: number];

/** obra no estádio: clube, nova capacidade, temporada em que fica pronta */
export interface Obra {
  s: Sigla;
  cap: number;
  t: number;
}
/** área de investimento com níveis (0 a INV.niveis): categoria de base e comissão técnica */
export type AreaInv = "base" | "com";
/** investimentos de um clube (G.inv[s]): nível de cada área e capacidade do estádio depois das ampliações */
export interface Investimentos {
  base?: number;
  com?: number;
  cap?: number;
}

/** resumo de uma temporada (G.resumo e G.hist[]) */
export interface Resumo {
  temp: number;
  clube: Sigla;
  campA: Sigla;
  campB: Sigla;
  campC: Sigla | null;
  rebaixados: Sigla[];
  promovidos: Sigla[];
  caemB: Sigla[];
  /** os que voltam da Série C para a B (só com clubes na Série C; os de caemB vão para o lugar deles) */
  sobemC?: Sigla[];
  div: Div;
  pos: number;
  pts: number;
  /** artilheiro da Série A: [nome, clube, gols] */
  artA: [n: string, c: Sigla, g: number] | null;
  /** campanha na Copa */
  copa: string;
  premios: Record<Div, PremiosSerie>;
  po: {conf: [Sigla, Sigla][]; ag: [number, number][]; venc: Sigla[]} | null;
  /** como a diretoria avaliou as metas */
  dir?: {conf: number; liga: boolean; copa: boolean | null; fin: boolean; metas: {liga: string; copa: string | null; fin: string}};
  /** finanças da temporada */
  fin?: Balanco & {cx: number};
  /** patrocínio da temporada e o bônus recebido; com meta (obj) ou título (tit: a série), se cumpriu (null: sem contrato) */
  pat?: {n: string; t: TipoPat; fixo: number; bon: number; obj?: ObjetivoPat; tit?: Div; ok?: boolean} | null;
  premio?: number;
}

/** o jogo aberto */
export interface Jogo {
  /** versão do formato e da base */
  v: number;
  bv: number;
  /** id da carreira (sigla + código) */
  cid: string;
  /** seu clube */
  clube: Sigla;
  temp: number;
  rod: number;
  fase: Fase;
  seed: number;
  form: Formacao;
  /** começou com escalação/clube personalizado */
  custom: boolean;
  /** clubes de cada divisão; C: os que passam a temporada fora das competições (só com clubes na Série C na base) */
  div: Record<Div, Sigla[]> & {C?: Sigla[]};
  /** os que voltaram da Série C na virada de temporada: na pré-temporada, reforçam mais o elenco */
  voltaC?: Sigla[];
  P: Jogador[];
  /** quantos jogadores vêm da base de dados (os depois deles subiram da categoria de base) */
  nb?: number;
  /** sua escalação */
  esc: Id[];
  autoEsc: boolean;
  /** quantos titulares a escalação automática completou no último jogo */
  completou?: number;
  /** estratégia, capitão e cobradores escolhidos */
  est?: Estrategia;
  cap?: Id | null;
  cob: Cobradores;
  tab: PorClube<LinhaTabela>;
  /** classificação final (antes do playoff) */
  final?: Record<Div, LinhaClassificacao[]> | null;
  /** seus jogos na temporada */
  camp: JogoCampanha[];
  hist: Resumo[];
  resumo: Resumo | null;
  po: Playoff | null;
  copa: Copa;
  /** rodada em andamento e a última jogada */
  partida?: Rodada | null;
  ult: UltimaRodada | null;
  /** a rodada da Copa jogada no meio da semana, até a rodada do campeonato */
  copaUlt?: {rot: string; jogos: JogoCopa[]} | null;
  copaManch?: Manchete[] | null;
  manch: Manchete[] | null;
  /** notas de cada jogador no campeonato da temporada: [soma das notas, jogos] (chave: id, que vem em texto de Object.entries) */
  nt: Record<string, [soma: number, jogos: number]>;
  /** sequência de resultados de cada clube ("VED...") */
  seq: PorClube<string>;
  /** artilheiros do seu clube em todas as temporadas: [nome, gols] */
  hc: PorId<[string, number]>;
  /** os artilheiros (hc) de cada clube que você já treinou, guardados ao trocar de clube */
  hcs?: PorClube<PorId<[string, number]>>;
  /** posição do seu clube rodada a rodada (null: rodada jogada antes de você assumir o clube) */
  posH?: (number | null)[];
  /** nomes trocados (renascidos): nome atual e o de antes */
  nomes: Record<string, {n: string; de: string}>;
  /** draft (formato antigo, só na migração) */
  draft: null | {final?: Record<Div, LinhaClassificacao[]> | null};
  /** média e dispersão das forças de cada divisão */
  nivel: Record<Div, {m: number; sd: number}>;
  /** quando o jogo foi criado */
  t: number;
  dir: Diretoria;
  /** a demissão, até assumir outro clube */
  dem?: Demissao | null;
  /** convites de outros clubes no fim da temporada */
  conv?: Sigla[] | null;
  fama: number;
  /** caixa de cada clube (R$ mi) */
  cx: PorClube<number>;
  bal: Balanco;
  /** patrocínio de cada clube por temporada (R$ mi) */
  pv: PorClube<number>;
  pat: Patrocinio;
  /** investimentos de cada clube: nível de cada área e capacidade do estádio */
  inv?: PorClube<Investimentos>;
  /** ampliações do estádio em andamento */
  obras?: Obra[];
  /** jogos na Copa por clube */
  kj?: PorClube<number>;
  /** janela (janelaN) em que cada clube da IA fez a última contratação de peso (uma por janela) */
  peso?: PorClube<number>;
  /** apoio da torcida */
  apoT: number;
  /** categoria de base */
  base: Garoto[];
  /** pré-temporada (janela de transferências): dia atual e quantos dias tem */
  merc?: {dia: number; dias: number} | null;
  /** propostas recebidas pelos seus jogadores e as suas negociações */
  ofertas: Oferta[];
  neg: Negociacao[];
  /** número da última negociação */
  negN?: number;
  /** lista de negociáveis */
  lst: Id[];
  /** transferências da temporada (as da IA e as suas; das dispensas, só as do seu clube) */
  transf: Transferencia[];
  /** vez de resposta das negociações e as respostas da última */
  tick?: number;
  resp?: {tk: number; xs: string[]};
  /** lembrete na aba Mercado */
  lembra?: number;
  /** aviso para mostrar na tela */
  aviso?: string;
  /** tela: preparação (escalação, tabela, carreira) ou jogo (a rodada ao vivo e o resultado) */
  modo?: "prep" | "jogo";
  /** velocidade do jogo ao vivo: 1, 2 ou 4 */
  vel?: number;
  /** replay no jogo ao vivo: 0 (ou ausente) todos os gols, 1 só os do seu time, 2 desligado, 3 todos os gols e, sem o campinho em 3D, as grandes chances */
  rep?: number;
  /** campinho ao vivo desligado (o jogo ao vivo mostra só o placar e os lances, sem o campo animado) */
  semCampo?: boolean;
}

/** resposta de uma ação do técnico (investir, assinar patrocínio, promover da base...): o erro (nada mudou) ou o que fez */
export type Resposta = {erro: string; ok?: undefined; msg?: undefined} | {ok: true; msg: string; erro?: undefined};

/** estado do motor fora de G (não vai para o jogo salvo) */
export interface EstadoMotor {
  /** competição do jogo em montagem ou em andamento */
  compSus: "liga" | "copa" | null;
  /** dia do jogo em montagem ou em andamento */
  diaJogo: number | null;
  /** o último jogo salvo lido era de uma versão incompatível */
  salvoIncompat: boolean;
}
