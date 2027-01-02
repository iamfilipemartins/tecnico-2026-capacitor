// Narrador: os comentários da partida ao vivo e o registro do que foi narrado no seu jogo. Saiu de
// apps/web/src/ui/narrador.js (que ficou só com o HTML do card) com os mesmos textos e sorteios. Os textos já saem como a
// tela web os mostra e como ficam gravados no jogo (P.narr): nomes passam por esc() e os cartões trazem o ícone em HTML.
import {FINAL_COPA, NOMES} from "@dados";
import {CLUBES} from "./data/base.ts";
import {clubeDo} from "./engine/partida.ts";
import {estDe} from "./engine/estrategia.ts";
import {minhaPartida, rodarAte} from "./engine/rodada.ts";
import {artC, doC, noC} from "./engine/pretemporada.ts";
import {improvisado} from "./engine/lances.ts";
import {esc, nomeC} from "./texto.ts";
import type {Chance, Estrategia, Evento, Id, Jogador, Jogo, Lado, MudancaEst, Partida, PorId} from "./tipos.ts";

/** um comentário do narrador: chave (o mesmo lance tem sempre a mesma; a tela só refaz o card quando ela muda), minuto
 *  (número e texto), classe (gol, am, vm, les, sub, gk, pp, chance, est, fase, dispok), ícone, cor e nome do clube, título
 *  e texto */
export interface Narrado {
  k: string;
  t: number;
  min: string;
  cls: string;
  ic: string;
  c1?: string;
  /** clube no alto do card (o do gol não leva) */
  kick?: string;
  /** clube do lance */
  time?: string;
  tit: string;
  txt: string;
  /** mudança de estratégia: a frase curta, para quando ela vem como reação a um lance */
  curta?: string;
}
/** as fases do jogo que o narrador comenta: antes do começo, começo, intervalo, volta do 2º tempo e fim */
export type TipoFase = "pre" | "ini" | "int" | "2t" | "fim";
type Valores = Record<string, string | number | undefined>;

// ---------- narrador: card no alto do jogo ao vivo que comenta o último lance ----------
// cada lance tem a sua semente: o texto sorteado é sempre o mesmo para aquele lance, e não muda a cada atualização da tela
export function semente(...xs: (string | number)[]): number { let h = 2166136261; for (const c of xs.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
export const sorteia = <T>(lista: readonly T[], s: number): T => lista[s % lista.length];
// sorteio de um lance: cada lista sorteada com a semente do lance e uma marca própria
const sorteador = (sd: number) => <T>(lista: readonly T[], tag: string | number): T => sorteia(lista, semente(sd, tag));
export const maiusc = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
// preenche um modelo: {a} autor, {b} quem deu o passe, {g} goleiro, {t} o time (com artigo), {d} do time, {n}/{k} números,
// {s} série, {m} minuto; a frase começa sempre com maiúscula
export const preenche = (t: string, v: Valores) => maiusc(t.replace(/\{(\w)\}/g, (_, k: string) => String(v[k] ?? ""))).replace(/\bde o goleiro/g, "do goleiro").replace(/\ba o goleiro/g, "ao goleiro");
export const NARRA = {
  // como saiu o gol: pelo tipo de jogador que marcou (e quem deu o passe)
  gol: {
    cab: {com: ["{b} cruza na medida e {a} sobe mais que a zaga para cabecear no canto.", "Escanteio cobrado por {b}, {a} ganha pelo alto e testa firme, sem chance para {g}.",
        "{b} levanta na área e {a} desvia de cabeça para o fundo da rede.", "Cruzamento de {b} da direita, {a} aparece no segundo pau e cabeceia para baixo.",
        "Falta levantada por {b}, {a} se antecipa à marcação e manda de cabeça no ângulo.", "{b} cruza da esquerda e {a} mergulha de peixinho para marcar.",
        "Bola parada de {b}, {a} sobe sozinho na pequena área e não perdoa."],
      sem: ["Bate-rebate na área depois do escanteio, e {a} completa de cabeça.", "Bola alçada na área, {a} sobe sozinho e cabeceia para o gol.",
        "{a} aproveita a sobra do escanteio e testa no canto de {g}.", "Cobrança de falta na área, {a} desvia de cabeça e engana {g}.",
        "Na segunda bola, {a} ganha de todo mundo pelo alto e marca."]},
    fin: {com: ["{b} rola para {a}, que bate de primeira no ângulo.", "{a} recebe de {b} na entrada da área e solta uma bomba no canto de {g}.",
        "{b} acha {a} livre, e o chute cruzado não dá chance para {g}.", "{b} ajeita de cabeça e {a} emenda um voleio espetacular.",
        "{a} recebe de {b}, gira em cima do marcador e chuta rasteiro no canto.", "Toque de {b} para {a}, que tira de {g} com categoria.",
        "{b} serve {a} na meia-lua, e o chute colocado morre no ângulo de {g}."],
      sem: ["{a} arrisca de fora da área e acerta o canto.", "{a} pega a sobra na entrada da área e enche o pé: golaço!", "{a} rouba a bola no meio-campo, avança e bate cruzado.",
        "{a} recebe na entrada da área, ajeita e bate colocado no canto de {g}.", "{a} solta uma bomba de longe, e a bola morre no ângulo."]},
    dri: {com: ["{a} recebe de {b}, passa por dois marcadores e toca na saída de {g}.", "Tabela entre {b} e {a}, que dribla {g} e empurra para o gol vazio.",
        "{b} lança, {a} dá um chapéu no zagueiro e bate de primeira.", "{a} recebe de {b} na ponta, corta para dentro e finaliza no canto.",
        "{b} toca curto, {a} deixa o marcador no chão e marca com tranquilidade."],
      sem: ["{a} arranca, deixa a marcação para trás e finaliza no canto.", "{a} dribla dois na área e bate sem chance para {g}.",
        "Jogada individual de {a}: passa por três e toca na saída de {g}.", "{a} puxa o contra-ataque sozinho, entra na área e bate cruzado.",
        "{a} recebe de costas, gira sobre o zagueiro e chuta no canto."]},
    // defensor que marca sem ser de cabeça: dentro da área, quase sempre na bola parada (sobra, rebote, desvio)
    zag: {com: ["{b} cruza, a zaga afasta mal e {a}, que subiu para a bola parada, bate de primeira dentro da área.", "Escanteio de {b}, a bola sobra na pequena área e {a} empurra para o gol.",
        "{b} levanta a falta, a bola quica na área e {a} chega batendo de perto.", "{b} rola na pequena área e {a}, que apareceu de surpresa no ataque, finaliza.",
        "Na cobrança de falta de {b}, {a} desvia de pé e engana {g}.", "{b} acha {a} infiltrado na área, e o chute cruzado não dá chance para {g}.",
        "Lateral cobrado por {b} na área, a bola sobra e {a} chuta de primeira."],
      sem: ["Escanteio, bate-rebate na área e {a}, que subiu para ajudar, bate de perto.", "{g} solta a bola depois da cobrança de falta, e {a} aproveita o rebote.",
        "A bola sobra na pequena área depois do escanteio, e {a} manda para as redes.", "{a} aparece de surpresa na área e completa o cruzamento de primeira.",
        "Na sobra da bola parada, {a} dá um carrinho e empurra para o gol.", "{a} fica na área depois do escanteio e chuta de primeira a bola que voltou.",
        "Confusão na pequena área depois da falta levantada, e {a} toca para o gol."]},
    comum: {com: ["{b} cruza rasteiro e {a} aparece para completar.", "Passe de {b}, e {a} finaliza com tranquilidade.",
        "Contra-ataque rápido: {b} conduz e serve {a}, que não desperdiça.", "{b} acha {a} nas costas da defesa, e ele bate na saída de {g}.",
        "Troca de passes envolvente, {b} serve e {a} só empurra para as redes.", "{b} ganha a dividida no meio e lança {a}, que não perdoa.",
        "Depois de uma boa troca de passes, {b} toca para {a} marcar."],
      sem: ["{g} solta o rebote e {a} aproveita a sobra.", "Bate-rebate na área, e {a} manda para as redes.", "{a} aproveita um erro na saída de bola e finaliza para o gol.",
        "{g} rebate o chute, e {a} chega primeiro para marcar.", "A zaga afasta mal, e {a} bate de primeira para o gol.",
        "O chute de {a} desvia no zagueiro e tira {g} da jogada.", "A bola sobra na pequena área e {a} completa para o gol."]},
    pas: ["{b} enfia na medida e {a} toca na saída de {g}.", "Lançamento longo de {b}, {a} domina e bate cruzado.",
      "Que passe de {b}! Achou {a} livre, que só teve o trabalho de tocar para o gol.", "{b} faz um lançamento de 40 metros, e {a} finaliza de primeira.",
      "Passe de calcanhar de {b}, e {a} bate sem deixar cair."],
    driAst: ["{b} passa pelo marcador na linha de fundo e rola para {a} só empurrar.", "Jogada individual de {b} pela ponta, cruzamento rasteiro e {a} completa.",
      "{b} dribla dois e serve {a} na marca do pênalti, que bate firme.", "{b} invade a área driblando e rola para trás, onde {a} chega batendo."],
    // pênalti (pelo cobrador do time) e falta direta (pelo cobrador de faltas)
    pen: ["Pênalti para {t}! {a} cobra com categoria e desloca {g}.", "Pênalti! {a} bate firme no canto, sem chance para {g}.", "Pênalti marcado, e {a} converte com frieza.",
      "{a} cobra o pênalti no meio do gol: {g} caiu para o lado.", "Pênalti para {t}: {a} bate de cavadinha e marca!"],
    fal: ["Cobrança de falta perfeita de {a}, no ângulo de {g}.", "Falta frontal: {a} passa a bola por cima da barreira e {g} só olha.", "{a} cobra a falta com efeito, e a bola morre no canto.",
      "Que cobrança de {a}! A bola passa por cima da barreira e entra no ângulo.", "{a} bate a falta rasteira por baixo da barreira e engana {g}."],
    tit: ["Gol {d}!", "Goooool {d}!", "É gol {d}!", "Tem gol {d}!", "Bola na rede: gol {d}!", "Gol, gol, gol {d}!"],
    // o que o gol muda no placar
    abre: ["{t} abre o placar.", "{t} sai na frente.", "{t} inaugura o marcador.", "Está aberto o placar: vantagem {d}."],
    empata: ["{t} empata o jogo.", "Tudo igual de novo!", "{t} deixa tudo igual.", "{t} busca o empate.", "Placar igualado!"],
    vira: ["{t} vira o jogo!", "Virada {d}!", "{t} completa a virada!"],
    desempata: ["{t} volta a ficar na frente.", "{t} desempata.", "{t} retoma a vantagem.", "{t} passa à frente de novo."],
    amplia: ["{t} amplia a vantagem.", "{t} abre dois gols de vantagem.", "{t} amplia o placar.", "{t} dá mais um passo rumo à vitória."],
    goleada: ["{t} amplia: é goleada!", "{t} não para: {n} gols de vantagem.", "Passeio {d}!", "{t} transforma o jogo num passeio."],
    desconta: ["{t} desconta e volta para o jogo.", "{t} diminui a diferença.", "{t} encosta no placar.", "{t} reage e diminui."],
    honra: ["{t} desconta.", "{t} diminui o prejuízo.", "{t} desconta, mas segue atrás."],
    tarde: ["No apagar das luzes, ", "Nos minutos finais, ", "Já no fim, "],
    // destaques: o mais marcante do gol
    hat: ["Hat-trick de {a}!", "É o terceiro dele: hat-trick de {a}!", "{a} pede música: três gols no jogo!"],
    mais: ["{a} já tem {n} gols no jogo!", "Jogo inesquecível de {a}: {n} gols!"],
    lider: ["Artilheiro da Série {s}, chega a {k} gols.", "Segue isolado na artilharia da Série {s}, agora com {k}.", "O goleador da Série {s} chega a {k} gols."],
    assume: ["Com {k} gols, assume a artilharia da Série {s}.", "Chega a {k} e vira o artilheiro isolado da Série {s}."],
    divide: ["Com {k} gols, divide a artilharia da Série {s}.", "Chega a {k} e alcança o topo da artilharia da Série {s}."],
    dois: ["É o segundo dele no jogo.", "Dois gols dele na partida!", "{a} marca de novo!", "Ele já tinha marcado e repete a dose."],
    banco: ["Entrou aos {m}' e já deixou o dele.", "Saiu do banco aos {m}' para decidir.", "Mexida certeira: entrou aos {m}' e marcou."],
    bancoInt: ["Entrou no intervalo e já deixou o dele.", "Voltou do intervalo no time e já marcou."],
    menos: ["Mesmo com {n} em campo!", "Com {n} em campo, e mesmo assim marca!"],
    // quem tinha perdido uma chance (ou um pênalti) e agora marca
    redime: {fora: ["Depois de perder aquela chance aos {m}', {a} se redime.", "Tinha perdido um gol feito aos {m}'; desta vez, não perdoou."],
      trave: ["Ele tinha acertado a trave aos {m}'; agora, a bola entrou.", "Depois da bola na trave aos {m}', {a} desencanta."],
      def: ["{h} tinha defendido o chute dele aos {m}'; desta vez, não deu.", "Parou em {h} aos {m}', mas agora venceu o goleiro."],
      linha: ["A zaga tinha salvado o chute dele em cima da linha aos {m}'; agora, não teve jeito.", "Aos {m}' salvaram em cima da linha; agora, {a} não deu chance."],
      pp: ["Ele tinha perdido um pênalti aos {m}': redenção!", "Depois do pênalti perdido aos {m}', {a} se redime."]},
    naoFaz: ["Quem não faz, leva: {o} tinha perdido uma chance clara aos {m}'.", "Lei do futebol: {o} perdeu a chance aos {m}' e agora leva o gol."],
    resposta: ["Resposta imediata!", "Nem deu tempo de comemorar do outro lado!", "O troco veio rápido!"],
    marca: ["Chega a {k} gols na temporada.", "É o {k}º gol dele na temporada."],
    ast: ["{n} assistência de {b} no jogo.", "{b} dá o {o} passe para gol na partida."]
  },
  // pênalti perdido
  pp: {tit: ["Pênalti perdido!", "{a} perde o pênalti!", "Desperdiçou!"],
    def: ["{a} bate, e {g} defende! Que pegada!", "{g} adivinha o canto e pega o pênalti de {a}.", "{g} espera até o fim e defende a cobrança de {a}."],
    fora: ["{a} manda o pênalti para fora.", "{a} isola a cobrança, por cima do gol.", "{a} tenta colocar demais e a bola sai."],
    trave: ["{a} acerta a trave na cobrança!", "Na trave! {a} desperdiça o pênalti.", "{a} bate no travessão, e a chance vai embora."]},
  // grandes chances perdidas (não entram na súmula, só no narrador)
  chance: {
    trave: {tit: ["Na trave!", "Uh, na trave!", "Bola no poste!"], txt: ["{a} bate cruzado e a bola explode na trave.", "{a} acerta o travessão! Quase o gol {d}.", "{a} chuta, a bola bate na trave e sai."],
      vivo: ["{a} dribla o marcador na entrada da área e acerta a trave.", "{a} gira em cima do zagueiro e carimba a trave.", "{a} mata no peito, emenda de voleio, e a bola explode na trave.", "{a} corta para dentro, coloca, e a bola beija a trave.",
        "{a} sai cara a cara, desvia do goleiro, e a bola bate na trave.", "{a} arranca no contra-ataque, e a trave salva.", "{a} tenta a curva do bico da área e acerta a trave.", "{a} pega a sobra da zaga de primeira, e a bola bate na trave.", "{a} completa o cruzamento rasteiro, e a trave evita o gol."],
      zag: ["{a} sobe na bola parada e cabeceia no travessão.", "Escanteio, {a} ganha pelo alto e a bola explode na trave.", "{a} pega a sobra na área e chuta; a bola bate na trave."]},
    def: {tit: ["Que defesa!", "Defesaça de {g}!", "{g} salva!"], txt: ["{a} sai cara a cara, mas {g} faz grande defesa.", "Que defesa de {g}! {a} chutou no ângulo e ele buscou.", "{g} evita o gol num chute à queima-roupa de {a}."],
      vivo: ["{a} dribla o marcador, bate rasteiro, e {g} defende.", "{a} corta para dentro e tenta colocar, mas {g} voa e espalma.", "{a} emenda de voleio, e {g} salva.", "{a} gira em cima do zagueiro, chuta, e {g} defende.",
        "{a} bate de primeira da entrada da área, e {g} espalma.", "{a} completa o cruzamento rasteiro, e {g} salva à queima-roupa.", "{a} arranca no contra-ataque, e {g} fecha o ângulo.", "{a} arrisca de longe, com efeito, e {g} busca.", "{a} aproveita a sobra da zaga, bate firme, e {g} defende.", "{a} recebe a virada de jogo, bate cruzado, e {g} espalma."],
      zag: ["{a} sobe mais que todos no escanteio, cabeceia firme, e {g} faz grande defesa.", "Na cobrança de falta, {a} desvia de cabeça e {g} se estica para salvar.", "{a} bate de perto na sobra da bola parada, e {g} defende com o corpo."]},
    fora: {tit: ["Perdeu!", "Inacreditável!", "Que chance!"], txt: ["{a} sai na cara do gol e manda para fora.", "{a} perde gol feito, sozinho na pequena área.", "{a} cabeceia livre, mas a bola passa raspando."],
      vivo: ["{a} arrisca de longe e manda por cima do gol.", "{a} dribla o marcador e bate rente à trave.", "{a} corta para dentro, tenta colocar, e a bola sai perto do ângulo.", "{a} mata no peito, emenda de voleio, e manda para fora.",
        "{a} gira em cima do zagueiro e bate cruzado, para fora.", "{a} arranca no contra-ataque, mas chuta ao lado do gol.", "{a} tenta a curva do bico da área, e a bola passa perto.", "{a} finaliza o cruzamento rasteiro de primeira, para fora.", "{a} recebe a virada de jogo, bate cruzado, e erra por pouco."],
      zag: ["{a} cabeceia livre na bola parada, mas manda por cima.", "Escanteio na cabeça de {a}, que testa para fora, raspando a trave.", "A bola sobra para {a} na pequena área, e ele isola."]},
    linha: {tit: ["Salvo em cima da linha!", "Tirou em cima da linha!"], txt: ["{a} chuta e a zaga salva em cima da linha.", "A bola de {a} ia entrando, mas um zagueiro tira em cima da linha."],
      vivo: ["{a} bate de primeira, e um zagueiro salva em cima da linha.", "{a} aproveita a sobra na área, e a zaga tira em cima da linha.", "{a} gira e bate rasteiro: um defensor salva em cima da linha.", "{a} completa o cruzamento rasteiro, e a zaga tira em cima da linha.",
        "{a} corta para dentro e coloca, mas um zagueiro salva em cima da linha.", "{a} emenda de voleio, e a zaga salva em cima da linha."],
      zag: ["{a} cabeceia no canto depois do escanteio, e a zaga tira em cima da linha.", "{a} desvia de cabeça a cobrança de falta, e um defensor salva em cima da linha."]}
  },
  // lembranças nas grandes chances: o mesmo jogador de novo, o goleiro que segue salvando, o lance que valia o empate ou a vitória
  lembra: {mesmo: ["De novo ele! {a} desperdiça mais uma.", "{a} perde a {n} chance no jogo."], goleiro: ["{g} está fechando o gol: é a {n} grande defesa dele.", "Mais uma de {g}, que vai salvando o time."],
    empate: ["Era o gol de empate!", "Por pouco não saiu o empate."], vitoria: ["Era o gol da vitória!", "Quase o gol da vitória."]},
  // disputa de pênaltis ao vivo, cobrança a cobrança
  disputa: {ini: ["Vai começar a disputa de pênaltis!", "Decisão nos pênaltis!", "Tudo igual: agora é nos pênaltis!"], iniTxt: ["{T} começa batendo.", "Cinco cobranças para cada lado; {T} bate primeiro."],
    ok: ["{a} bate no canto e converte.", "{a} desloca {g}: gol.", "Frieza de {a}: bola de um lado, goleiro do outro.", "{a} enche o pé, no alto: gol."],
    def: ["{g} defende a cobrança de {a}!", "Pegou! {g} defende o pênalti de {a}."], fora: ["{a} manda para fora!", "{a} isola a cobrança!"], trave: ["{a} acerta a trave!", "Na trave! {a} desperdiça."],
    fim: ["Fim da disputa: {T} avança!", "Acabou! {T} vence nos pênaltis."], fimFinal: [`Acabou! {T} é campeão da ${NOMES.copa}!`, "{T} é campeão nos pênaltis!"]},
  am: {
    todos: ["Chegou atrasado na dividida.", "Puxou a camisa para parar o contra-ataque.", "Falta dura no meio-campo.", "Carrinho por trás, e o árbitro não perdoa.",
      "Reclamou demais com o árbitro.", "Segurou o adversário pelo braço.", "Acertou o adversário com o braço na disputa de bola.", "Pisou no pé do adversário na dividida.",
      "Entrada forte no tornozelo do adversário.", "Discutiu com um adversário depois da falta.", "Atrasou o reinício do jogo de propósito."],
    D: ["Falta tática para matar o contra-ataque.", "Derrubou o atacante na entrada da área.", "Tranco por trás no atacante que escapava.", "Puxou o atacante na corrida."],
    M: ["Chegou com tudo na disputa do meio-campo.", "Parou a transição com uma falta tática."],
    A: ["Advertido por simulação na área.", "Chutou a bola para longe depois do apito.", "Entrou forte no goleiro na disputa pelo alto.", "Reclamou de um pênalti não marcado e foi advertido."],
    G: ["Saiu do gol e chegou atrasado na dividida.", "Reclamou demais com o árbitro.", "Saiu da área para reclamar com o árbitro.", "Derrubou o atacante na saída do gol."],
    cera: ["Fez cera para gastar o tempo.", "Demorou para cobrar o lateral e levou o cartão.", "Segurou a bola para gastar o tempo."],
    ceraG: ["Demorou demais para repor a bola.", "Fez cera no tiro de meta.", "Segurou a bola nas mãos além da conta."],
    terceiro: ["É o terceiro amarelo: ele cumpre suspensão no próximo jogo.", "Pendurado, ele está fora do próximo jogo.", "Era o terceiro amarelo: desfalque certo no próximo jogo."],
    tit: ["Amarelo para {a}", "Cartão amarelo para {a}", "{a} leva o amarelo"]
  },
  vm: {
    todos: ["Entrada com as travas expostas: vermelho direto.", "Agressão depois de uma discussão, e o árbitro expulsa.", "Cotovelada na disputa pelo alto. O VAR chama, e o árbitro dá vermelho.",
      "Derrubou o atacante quando era o último homem: vermelho direto.", "Carrinho violento por trás, e o árbitro não tem dúvida: vermelho.", "Deu um tapa no adversário depois da falta e foi expulso.",
      "Xingou o árbitro e levou o vermelho direto.", "Entrada perigosa no joelho do adversário: expulso."],
    G: ["Saiu do gol e derrubou o atacante fora da área: vermelho direto.", "Pegou a bola com a mão fora da área e foi expulso.", "Derrubou o atacante que saía cara a cara: vermelho.",
      "Agrediu um atacante depois de uma disputa na área e foi expulso."],
    seg: ["Chegou atrasado de novo e levou o segundo amarelo.", "Mais uma falta, segundo amarelo e vermelho.", "Reclamou depois de uma falta e recebeu o segundo amarelo.",
      "Já amarelado, puxou a camisa no contra-ataque e foi expulso.", "Mais um carrinho atrasado: segundo amarelo, e está fora."],
    tit: ["Vermelho para {a}!", "Expulso: {a}!", "{a} é expulso!"],
    titSeg: ["Segundo amarelo para {a}", "{a} recebe o segundo amarelo", "{a} expulso no segundo amarelo"],
    classico: ["O clima esquenta no clássico.", "Clássico pegado, e agora com um a menos.", "Os ânimos estão à flor da pele."],
    gancho: ["{T} fica com {n}{g} e perde {a} para o próximo jogo.", "{T} fica com {n}{g}, e {a} está suspenso para o próximo jogo.", "{T} fica com {n}{g}; {a} cumpre suspensão no próximo jogo."]
  },
  les: {
    todos: ["Sentiu a coxa depois de um pique.", "Torceu o tornozelo numa dividida.", "Levou uma pancada no joelho.", "Sentiu a panturrilha e pediu para sair.",
      "Caiu mal e sentiu o ombro.", "Sentiu a posterior da coxa ao esticar a perna.", "Choque de cabeça na disputa pelo alto.", "Sentiu o joelho depois de uma arrancada.",
      "Levou um pisão no pé e não consegue apoiar.", "Sentiu a virilha num chute.", "Caiu sentindo o tornozelo depois de uma entrada dura."],
    G: ["Caiu mal depois de uma defesa e sentiu o ombro.", "Choque com o atacante numa saída do gol.", "Sentiu a coxa num tiro de meta.", "Machucou a mão numa defesa difícil.",
      "Torceu o tornozelo ao cair numa saída do gol."],
    sai: ["Não tem condições de continuar.", "Vai precisar sair.", "O departamento médico pede a troca."],
    semTroca: ["Sem trocas, {t} fica com {n}.", "Sem substituições disponíveis, {t} fica com {n}."],
    prev: ["Previsão: {n} fora.", "O departamento médico prevê {n} de recuperação.", "Deve ficar {n} fora."],
    tit: ["{a} se machuca", "{a} sente lesão", "Problema físico para {a}"]
  },
  sub: {
    tit: ["Mudança {o}", "Mexida {o}", "Substituição {o}", "Alteração {o}"],
    titN: ["{n} mudanças {o}", "{n} trocas {o}"],
    gol: ["Com a expulsão do goleiro, {e} entra no gol no lugar de {s}."],
    golLes: ["{s} sai machucado, e {e} assume o gol.", "Troca no gol: {s}, machucado, dá lugar a {e}."],
    les: ["{s} sai machucado e dá lugar a {e}.", "{e} entra no lugar de {s}, que se machucou.", "Troca forçada: {s}, machucado, dá lugar a {e}."],
    ataque: ["Sai {s}, entra {e}: o time fica mais ofensivo.", "{e} entra no lugar de {s}, e o time vai para frente.", "Mudança ofensiva: sai {s}, entra {e}."],
    defesa: ["Sai {s}, entra {e}: o time se fecha mais.", "{e} entra no lugar de {s} para fechar o time.", "Mudança defensiva: sai {s}, entra {e}."],
    cansado: ["{s} sai cansado, e {e} entra com gás total.", "Sem fôlego, {s} dá lugar a {e}.", "{s}, exausto, deixa o campo para a entrada de {e}.", "Pernas novas: {e} entra no lugar de {s}, que já não aguentava."],
    comum: ["Sai {s}, entra {e}.", "{e} entra no lugar de {s}.", "{s} deixa o campo para a entrada de {e}.", "Troca de peças: sai {s}, entra {e}."],
    aplauso: ["{s} deixa o campo aplaudido depois de marcar{x}.", "{s}, que marcou{x}, sai aplaudido."],
    fimAtaque: ["O time fica mais ofensivo.", "O time vai para frente."],
    fimDefesa: ["O time se fecha mais.", "O time se protege."],
    fimCansado: ["Pernas descansadas para a reta final.", "Gás novo para o fim do jogo."]
  },
  gk: {tit: ["{a} vai para o gol", "{a} veste as luvas"], txt: ["Sem goleiro disponível, {p} veste as luvas até o fim da partida.", "Sem goleiro no banco, {a} é quem vai para o gol até o fim.", "Improviso no gol: {p} assume a meta até o apito final."]},
  fase: {
    pre: ["{h} e {v} já estão em campo.", "Tudo pronto para {h} × {v}.", "Os times estão perfilados: {h} e {v} vão começar."],
    classico: ["É dia de {c}!", "Começa o {c}!", "Bola rolando no {c}!"],
    classicoTxt: ["Clássico é clássico.", "Rivalidade à flor da pele.", "Não tem favorito em clássico."],
    fimClassico: ["O {c} é {d}: {x}.", "{T} leva o {c}: {x}."],
    fimPen: ["Empate em {x}: a vaga vai ser decidida nos pênaltis.", "Tudo igual em {x}. Agora, pênaltis!"],
    pen: {tit: ["Pênaltis: {T} avança!", "{T} vence nos pênaltis!", "Nos pênaltis, dá {T}!"], titFinal: ["{T} é campeão nos pênaltis!", "Nos pênaltis, {T} é campeão!"],
      txt: ["{T} vence a disputa por {x}.", "Nas cobranças, {T} leva a melhor: {x}."], erro: {def: "{a} parou em {g}", fora: "{a} mandou para fora", trave: "{a} acertou a trave"}},
    ini: ["O jogo começou!", "Bola rolando!", "Apita o árbitro: começou!", "Começa a partida!", "Rola a bola!"],
    iniTxt: ["{H} recebe {V}.", "{h} e {v} já se enfrentam.", "{V} visita {H}.", "Começa o duelo entre {h} e {v}."],
    neutro: [`{h} e {v} decidem a Copa no ${FINAL_COPA[0]}, em ${FINAL_COPA[2]}.`, `No ${FINAL_COPA[0]}, em ${FINAL_COPA[2]}, {h} e {v} começam a decisão.`],
    comeca: {retranca: ["começa na retranca", "começa com a retranca armada"], ataque: ["começa no ataque total", "começa partindo para cima"], posse: ["começa tocando a bola", "começa valorizando a posse de bola"]},
    int: ["Fim do primeiro tempo", "Intervalo", "Termina a primeira etapa"],
    intVence: ["{T} vai para o intervalo vencendo por {x}.", "{T} sai para o vestiário na frente: {x}.", "Vantagem {d} no intervalo: {x}."],
    intZero: ["Tudo igual e sem gols até aqui.", "Primeiro tempo sem gols.", "Zero a zero no intervalo."],
    intEmp: ["Tudo igual: {x}.", "Empate em {x} no intervalo."],
    st: ["Começa o segundo tempo", "Bola rolando no segundo tempo", "Volta o jogo"],
    stTxt: ["Bola rolando de novo.", "Os times voltam do vestiário.", "Recomeça a partida."],
    reage: ["precisa reagir", "precisa correr atrás do resultado", "precisa buscar o placar", "precisa de gols"],
    stEmp: ["Tudo igual no placar.", "Tudo em aberto.", "Ainda tudo igual."],
    fim: ["Fim de jogo", "Apita o árbitro: fim de jogo", "Acabou!"],
    fimVence: ["{T} vence {o} por {x}.", "Vitória {d}: {x}.", "{T} bate {o} por {x}."],
    fimGoleada: ["Goleada {d}: {x}.", "{T} atropela {o}: {x}."],
    fimZero: ["Fica no 0 × 0.", "Sem gols: 0 × 0.", "Empate sem gols."],
    fimEmp: ["Empate em {x}.", "Tudo igual no fim: {x}."]
  },
  est: {
    retranca: {tit: ["{nome} se fecha", "{nome} recua", "Retranca {d}"], menos: ["Com um a menos, {t} se fecha na retranca.", "Com um a menos, {t} recua todo mundo."],
      vence: ["{t} recua para segurar a vantagem.", "{t} fecha a casinha para garantir o resultado.", "{t} se fecha atrás para segurar o placar."],
      empata: ["{t} se fecha para segurar o empate.", "{t} se contenta com o empate e recua."], perde: ["{t} se fecha atrás para não levar mais.", "{t} recua para evitar um placar maior."],
      curta: ["{t} se fecha na retranca.", "{t} recua."]},
    ataque: {tit: ["{nome} vai para cima", "{nome} se lança ao ataque", "Pressão {d}"], mais: ["Com um a mais, {t} parte para o ataque total.", "Com um a mais, {t} se lança ao ataque."],
      perde1: ["{t} parte para o tudo ou nada atrás do empate.", "{t} vai para cima em busca do empate.", "{t} se lança ao ataque atrás do empate."],
      perde: ["{t} parte para o ataque total para diminuir o prejuízo.", "{t} se lança ao ataque para tentar a reação."],
      empata: ["{t} se lança ao ataque em busca da vitória.", "{t} vai para cima atrás do gol da vitória."], vence: ["{t} vai para cima atrás de mais gols.", "{t} não se contenta e parte para matar o jogo."],
      curta: ["{t} parte para o ataque total.", "{t} vai para cima."]},
    posse: {tit: ["{nome} cadencia o jogo", "{nome} prende a bola", "{nome} toca a bola"], vence: ["{t} passa a tocar a bola para esfriar o jogo.", "{t} prende a bola no ataque para gastar o tempo."],
      outro: ["{t} passa a trocar passes e controlar o meio-campo.", "{t} passa a valorizar a posse de bola."], curta: ["{t} passa a tocar a bola.", "{t} passa a cadenciar o jogo."]},
    equilibrado: {tit: ["{nome} se reorganiza", "{nome} volta ao equilíbrio"], outro: ["{t} volta a se equilibrar em campo.", "{t} reorganiza o time e volta ao equilíbrio."], curta: ["{t} volta a se equilibrar.", "{t} se reorganiza."]}
  }
};
// mais variações para o narrador: somadas às listas de cima (os mesmos marcadores de cada lista)
export const NARRA_MAIS = {
  gol: {
    cab: {com: ["{b} cobra o escanteio fechado e {a} desvia de cabeça na primeira trave.", "{b} levanta na cabeça de {a}, que testa firme no contrapé de {g}.",
        "Cruzamento milimétrico de {b}, e {a} cabeceia no canto, longe do alcance de {g}.", "{b} dá a casquinha na primeira trave e {a} completa de cabeça na segunda.",
        "{a} se livra da marcação e cabeceia o cruzamento de {b} para o fundo das redes.", "{b} cruza com veneno, {a} chega antes do zagueiro e testa para o gol."],
      sem: ["Escanteio na área, a zaga não afasta e {a} cabeceia sozinho.", "{a} sobe no meio de dois zagueiros e manda de cabeça para o fundo do gol.",
        "A bola atravessa a área e {a}, no segundo pau, cabeceia para baixo.", "Lateral cobrado na área, {a} se antecipa e desvia de cabeça.",
        "{a} sobe mais alto que todo mundo e testa no ângulo de {g}."]},
    fin: {com: ["{b} toca de lado e {a} bate colocado, de chapa, no cantinho.", "{b} rola na meia-lua e {a} acerta um chute seco, rasteiro, no canto de {g}.",
        "{a} recebe de {b}, ajeita para a perna boa e solta a bomba no ângulo.", "{b} dá o passe curto e {a} chuta de primeira, sem deixar a bola quicar.",
        "Belo passe de {b}; {a} mata no peito e bate de voleio.", "{b} acha {a} na entrada da área, e o chute vai no ângulo de {g}."],
      sem: ["{a} ajeita o corpo e bate de longe; a bola faz a curva e entra no ângulo.", "Sobra para {a} na meia-lua, e o chute de primeira vai no canto.",
        "{a} limpa a jogada na intermediária e acerta um chute rasteiro no cantinho.", "Que pancada de {a}! A bola entra no alto, sem chance para {g}.",
        "{a} recebe livre na entrada da área e não perdoa: chute colocado no canto.", "Do bico da área, {a} acerta um chute cruzado no ângulo oposto."]},
    dri: {com: ["{b} rola para {a}, que dá um corte seco no zagueiro e bate no canto.", "{a} gira em cima da marcação depois do passe de {b} e finaliza com categoria.",
        "{b} abre na ponta, {a} vai para cima do lateral, entra na área e fuzila.", "Depois do toque de {b}, {a} pedala, deixa o marcador para trás e toca no canto de {g}.",
        "{b} deixa {a} no mano a mano; ele dribla o zagueiro, dribla o goleiro e só empurra."],
      sem: ["{a} pega a bola no meio, passa por um, passa por dois e bate na saída de {g}.", "{a} faz fila na defesa e toca com categoria para o fundo do gol.",
        "Na base do talento: {a} dá um elástico no zagueiro e bate no canto.", "{a} entra driblando pela esquerda, corta para o meio e solta o chute no canto.",
        "{a} dá um drible desconcertante na entrada da área e finaliza rasteiro."]},
    comum: {com: ["{b} cruza da linha de fundo e {a}, na pequena área, só desvia para o gol.", "{b} recupera a bola no ataque e serve {a}, que bate sem chance para {g}.",
        "Escanteio curto, {b} cruza e {a} completa na segunda trave.", "{b} invade a área e rola para {a}, que chega batendo.",
        "Jogada ensaiada: {b} toca de lado e {a} finaliza no canto.", "{b} faz o pivô e devolve para {a}, que bate de primeira."],
      sem: ["Confusão na área, a bola sobra para {a}, que empurra para as redes.", "{g} espalma para o meio da área e {a} aproveita o rebote.",
        "{a} se antecipa ao zagueiro no meio da área e toca na saída de {g}.", "Bola espirrada na área, e {a}, de carrinho, empurra para o gol.",
        "O zagueiro recua mal e {a}, atento, toca por cima de {g}.", "{a} pressiona a saída de bola, rouba e bate na saída de {g}."]},
    pas: ["{b} dá um passe em profundidade perfeito, e {a} toca na saída de {g}.", "Lançamento de {b} por cima da defesa; {a} mata no peito e bate para o gol.",
      "{b} enxerga a infiltração de {a} e coloca a bola na medida.", "Que visão de jogo de {b}! Passe por entre os zagueiros, e {a} finaliza com tranquilidade.",
      "{b} vira o jogo com um lançamento longo, e {a} entra na diagonal para bater no canto."],
    driAst: ["{b} deixa dois marcadores no chão e serve {a}, que não desperdiça.", "Arrancada de {b} desde o meio-campo; ele atrai a marcação e rola para {a} marcar.",
      "{b} faz a jogada pela ponta, corta o lateral e cruza na cabeça de {a}.", "Caneta de {b} no zagueiro, passe açucarado, e {a} só completa."],
    pen: ["Pênalti para {t}! {a} bate forte, no alto, e {g} nem se mexe.", "{a} toma distância, cobra rasteiro no canto e marca.", "Pênalti a favor {d}, e {a} manda no ângulo. Indefensável!",
      "{a} faz a paradinha, espera {g} cair e toca no outro canto.", "Converte {a}! {g} até acertou o canto, mas a bola foi no cantinho."],
    fal: ["{a} cobra a falta com força, a bola desvia na barreira e engana {g}.", "Falta na entrada da área, e {a} coloca a bola no canto do goleiro: sem chance.",
      "{a} levanta a bola sobre a barreira, e ela cai no ângulo de {g}.", "Que batida de {a}! A falta sai forte, quica na frente de {g} e entra."],
    tit: ["Gooool {d}!", "Que gol {d}!", "Balançou a rede: gol {d}!", "Lá vem o gol {d}!"],
    abre: ["{t} tira o zero do placar.", "Primeiro gol do jogo, e é {d}.", "{t} começa na frente."],
    empata: ["{t} iguala o marcador.", "Empate! {t} volta para o jogo.", "{t} empata e reacende a partida."],
    vira: ["Que virada {d}!", "{t} estava atrás e agora está na frente!", "Virou! {t} passa à frente no placar."],
    desempata: ["{t} volta a ficar em vantagem.", "{t} quebra o empate de novo."],
    amplia: ["{t} aumenta a vantagem.", "{t} faz mais um e respira no jogo.", "{t} dobra a vantagem."],
    goleada: ["{t} não tem piedade.", "Atropelo {d}: a vantagem chega a {n} gols."],
    desconta: ["{t} diminui, e o jogo ganha emoção.", "{t} desconta e ainda acredita.", "Tem jogo de novo: {t} diminui."],
    honra: ["É o gol de honra {d}.", "{t} marca, mas a derrota segue encaminhada."],
    tarde: ["Na reta final, ", "Quando o jogo já caminhava para o fim, "],
    hat: ["{a} fecha a conta: três gols na partida!", "Noite de gala de {a}: hat-trick!"],
    dois: ["{a} balança a rede pela segunda vez.", "Dobradinha de {a} no jogo!"],
    banco: ["Estrela do técnico: {a} entrou aos {m}' e marcou.", "Entrou aos {m}' e precisou de pouco tempo para marcar."],
    resposta: ["Mal deu tempo de respirar e já tem gol do outro lado!", "Lá e cá: o troco veio na hora!"],
    naoFaz: ["Castigo para {o}, que perdeu uma chance clara aos {m}'.", "Pagou caro: {o} desperdiçou aos {m}' e agora leva o gol."]
  },
  pp: {tit: ["Não converte!", "Chance desperdiçada na marca da cal!"],
    def: ["{g} cresce na frente de {a} e espalma a cobrança!", "{a} bate a meia altura e {g} defende com segurança.", "Que defesa! {g} voa no canto e tira o pênalti de {a}."],
    fora: ["{a} bate rasteiro, mas a bola passa ao lado da trave.", "{a} escorrega na hora da batida e manda longe.", "Cobrança fraca e torta de {a}: para fora."],
    trave: ["{a} bate forte, e a bola explode no poste.", "No pé da trave! {a} desperdiça a cobrança."]},
  chance: {
    trave: {tit: ["No travessão!", "Carimbou a trave!"], txt: ["{a} bate colocado e a bola beija a trave antes de sair.", "Chute de fora de {a}: a bola bate no travessão e quica fora.",
      "{a} cabeceia, a bola explode no poste e volta para o campo.", "Que azar de {a}: o chute bate na trave e passa raspando pela linha.", "{a} solta a bomba, e a bola explode no travessão."]},
    def: {tit: ["Milagre de {g}!", "Espetacular, {g}!"], txt: ["{a} cabeceia no canto e {g} voa para espalmar.", "{g} fecha o ângulo e defende com o pé o chute de {a}.",
      "{a} bate colocado, mas {g} se estica todo e tira a bola.", "Chute forte de {a}, e {g} espalma para escanteio.", "{a} tenta encobrir, mas {g} recua e segura firme."]},
    fora: {tit: ["Por pouco!", "Passou perto!", "Desperdiçou!"], txt: ["{a} finaliza de primeira, e a bola passa a centímetros da trave.", "{a} recebe livre na área e isola por cima do gol.",
      "{a} tenta colocar, e a bola sai tirando tinta da trave.", "{a} pega mal na bola, sozinho, e manda para fora.", "Cara a cara com o gol, {a} chuta em cima do zagueiro, e a bola sai pela linha de fundo."]},
    linha: {tit: ["Em cima da linha!"], txt: ["{a} toca por cobertura, mas o zagueiro volta e tira em cima da linha.", "O chute de {a} ia entrando, e a zaga salva de carrinho na linha.",
      "{a} cabeceia para o gol vazio, e um defensor aparece em cima da linha."]}
  },
  lembra: {mesmo: ["{a} perde mais uma: já é a {n} chance desperdiçada.", "Não é o dia de {a}: é a {n} chance perdida."],
    goleiro: ["{g} é o nome do jogo: a {n} grande defesa.", "Muralha: {g} faz a {n} grande defesa da partida."],
    empate: ["Seria o empate!", "Quase o empate!"], vitoria: ["Seria o gol da vitória!", "Por um triz não saiu o gol da vitória."]},
  disputa: {ok: ["{a} cobra com categoria, no ângulo.", "{a} espera {g} cair e toca no meio: gol.", "Batida rasteira e precisa de {a}: gol."],
    def: ["{g} vai no canto certo e defende a cobrança de {a}!", "{g} brilha: defende a batida de {a}!"], fora: ["{a} bate por cima do travessão!", "A cobrança de {a} passa ao lado da trave!"],
    trave: ["{a} carimba o travessão!"]},
  am: {todos: ["Deu uma rasteira no adversário.", "Fez falta para parar a jogada de ataque.", "Entrou com o pé alto na disputa de bola.", "Tirou a bola com a mão para impedir o lance.",
      "Cometeu falta dura por trás no adversário."],
    D: ["Agarrou o atacante dentro da área numa bola parada.", "Deu um carrinho atrasado no atacante perto da lateral."],
    M: ["Segurou o meia adversário para impedir o contra-ataque.", "Chegou forte no tornozelo na disputa do meio-campo.", "Cometeu mais uma falta no mesmo setor e foi advertido."],
    A: ["Deu uma cotovelada no zagueiro na disputa pelo alto.", "Fez falta no goleiro na saída de bola."],
    cera: ["Demorou para sair na substituição e levou o amarelo.", "Ficou caído no gramado para gastar o tempo."]},
  vm: {todos: ["Entrada violenta por trás: o árbitro mostra o vermelho direto.", "Deu uma cabeçada no adversário e foi expulso.", "Impediu um gol claro com a mão: vermelho direto."],
    seg: ["Já amarelado, fez falta dura no meio-campo e recebeu o segundo amarelo.", "Segundo amarelo por reclamação: ele está fora do jogo."]},
  les: {todos: ["Sentiu uma fisgada na coxa ao dar um pique.", "Torceu o joelho numa mudança de direção.", "Levou uma joelhada na coxa e não consegue continuar.",
    "Caiu sentindo dores nas costas depois de uma disputa pelo alto."]},
  sub: {cansado: ["{s}, no limite físico, dá lugar a {e}.", "Com cãibras, {s} sai para a entrada de {e}."],
    comum: ["{e} vai para o jogo no lugar de {s}.", "O técnico mexe: entra {e}, sai {s}.", "Entra {e}, sai {s}."],
    ataque: ["O técnico arrisca: sai {s}, entra {e} para dar mais poder de fogo.", "{e} entra no lugar de {s} para dar mais força ao ataque."],
    defesa: ["{e} entra no lugar de {s} para reforçar a marcação.", "O técnico fecha o time: sai {s}, entra {e}."]},
  fase: {ini: ["Tá valendo: começou o jogo!", "Saída de bola: começou!"], iniTxt: ["{H} joga diante da sua torcida contra {V}.", "Em casa, {h} enfrenta {v}."],
    classicoTxt: ["É jogo de rivalidade e muita catimba.", "A cidade para para ver o clássico."],
    int: ["Acaba o primeiro tempo"], intVence: ["{T} vai vencendo por {x} na metade do jogo.", "Primeiro tempo {d}: {x}."],
    intZero: ["Nenhum gol nos primeiros 45 minutos.", "O placar segue zerado no intervalo."], intEmp: ["Os times vão para o vestiário empatados: {x}."],
    stTxt: ["Volta a bola a rolar para a etapa final.", "Mais 45 minutos pela frente."], fim: ["Termina a partida"],
    fimVence: ["{T} derrota {o}: {x}.", "Deu {d}: {x}.", "{T} fica com a vitória: {x}."], fimGoleada: ["{T} aplica uma goleada: {x}.", "Show {d}: {x}."],
    fimZero: ["Placar em branco: 0 × 0.", "Ninguém balançou as redes: 0 × 0."], fimEmp: ["Ninguém sai vencedor: {x}.", "Termina empatado: {x}."]}
};
type Textos = {[k: string]: string[] | Textos};
(function juntar(a: Textos, b: Textos) { for (const [k, v] of Object.entries(b)) { if (Array.isArray(v)) (a[k] as string[]).push(...v); else juntar(a[k] as Textos, v); } })(NARRA as unknown as Textos, NARRA_MAIS);
export const NUM = ["", "Uma", "Duas", "Três", "Quatro", "Cinco"], ORD = ["", "primeira", "segunda", "terceira", "quarta", "quinta"], ORDM = ["", "primeiro", "segundo", "terceiro", "quarto", "quinto"];
// estado da partida logo depois do lance k: placar antes dele, quantos em campo e quem estava no gol (o mesmo texto ao vivo
// e no registro do fim do jogo, mesmo que o jogo tenha seguido)
export function placarAte(P: Partida, k: number) { let gh = 0, ga = 0, piorH = 0, piorA = 0; for (let j = 0; j < k; j++) if (P.ev[j][1] === "gol") { if (P.ev[j][3] === "h") gh++; else ga++; piorH = Math.min(piorH, gh - ga); piorA = Math.min(piorA, ga - gh); } return {gh, ga, piorH, piorA}; }
export function emCampo(P: Partida, l: Lado, k: number) {
  const L = P.L[l], semTroca = new Set(L.fora.filter(x => x[1] === "les").map(x => x[0]));
  let n = (L.ini || L.on).length;
  for (let j = 0; j <= k && j < P.ev.length; j++) { const x = P.ev[j]; if (x[3] === l && (x[1] === "vm" || (x[1] === "les" && semTroca.has(x[2])))) n--; }
  return n;
}
export function goleiroAte(G: Jogo, P: Partida, l: Lado, k: number) {
  let g: Id | null = (P.L[l].ini || P.L[l].on).find(id => G.P[id].s === "G") ?? null;
  for (let j = 0; j <= k && j < P.ev.length; j++) {
    const [, t, id, l2, x] = P.ev[j]; if (l2 !== l) continue;
    if (t === "sub" && (x === g || G.P[id].s === "G")) g = id; else if (t === "gk") g = id; else if ((t === "vm" || t === "les") && id === g) g = null;
  }
  return g;
}
// a estratégia da IA: o que o time passa a fazer, conforme o placar e quantos tem em campo naquele momento (frase completa e
// frase curta, usada quando a mudança vem logo depois de um lance, como reação a ele)
export function narraEst(P: Partida, [mm, l, k, nev]: MudancaEst): Narrado & {curta: string} {
  const s = l === "h" ? P.h : P.a, o = l === "h" ? "a" : "h", pl = placarAte(P, nev), d = l === "h" ? pl.gh - pl.ga : pl.ga - pl.gh;
  const dif = emCampo(P, l, nev - 1) - emCampo(P, o, nev - 1), um = sorteador(semente(P.h, P.a, "est", mm, l, k));
  const v = {t: esc(artC(s)), d: esc(doC(s)), nome: esc(nomeC(s))}, f = (t: string) => preenche(t.replace("{nome}", v.nome), v), E = NARRA.est;
  const base = {k: `est|${mm}|${l}|${k}`, t: mm, min: `${mm}'`, cls: "est", ic: "📋", c1: CLUBES[s].c1};
  if (!E[k]) return {...base, tit: `${v.nome} muda de estratégia`, txt: f("{t} muda a forma de jogar."), curta: f("{t} muda a forma de jogar.")};
  const lista = k === "retranca" ? (dif < 0 ? E[k].menos : d > 0 ? E[k].vence : d === 0 ? E[k].empata : E[k].perde)
    : k === "ataque" ? (dif > 0 ? E[k].mais : d === -1 ? E[k].perde1 : d < -1 ? E[k].perde : d === 0 ? E[k].empata : E[k].vence)
    : k === "posse" ? (d > 0 ? E[k].vence : E[k].outro) : E[k].outro;
  return {...base, tit: f(um(E[k].tit, "tit")), txt: f(um(lista, "txt")), curta: f(um(E[k].curta, "curta"))};
}
// começo, intervalo, volta do 2º tempo e fim: o placar do intervalo conta só os gols do 1º tempo
export function narraFase(G: Jogo, P: Partida, tipo: TipoFase): Narrado {
  const ev = P.ev, F = NARRA.fase, um = sorteador(semente(P.h, P.a, "fase", tipo));
  const fase = (min: string, tit: string, txt: string): Narrado => ({k: tipo, t: parseInt(min), min, cls: "fase", ic: "📣", tit, txt});
  const k45 = ev.findIndex(x => x[0] > 45), pl = tipo === "fim" ? {gh: P.gh, ga: P.ga} : placarAte(P, k45 < 0 ? ev.length : k45);
  const ld: [Lado, number, number] | null = pl.gh === pl.ga ? null : pl.gh > pl.ga ? ["h", pl.gh, pl.ga] : ["a", pl.ga, pl.gh], lado = (l: Lado) => l === "h" ? P.h : P.a;
  // {h}/{v} nomes; {H}/{V} com artigo ("O Trovão recebe o Cometa"); {T} quem está na frente, {d} "do" time da frente, {o} o outro
  const w = ld && lado(ld[0]), outro = ld && lado(ld[0] === "h" ? "a" : "h");
  const f = (t: string) => preenche(t, {h: esc(nomeC(P.h)), v: esc(nomeC(P.a)), H: esc(artC(P.h)), V: esc(artC(P.a)), x: ld ? `${ld[1]} × ${ld[2]}` : `${pl.gh} × ${pl.ga}`,
    T: w ? esc(artC(w)) : "", d: w ? esc(doC(w)) : "", o: outro ? esc(artC(outro)) : ""});
  if (tipo === "pre") return fase("0'", "Vai começar", f(um(F.pre, "t")));
  if (tipo === "ini") {
    // como a IA começa (a estratégia equilibrada não é comentada)
    const comeca: Partial<Record<Estrategia, string[]>> = F.comeca, est = (x: Lado) => P.L[x].est0 ?? estDe(P.L[x]);
    const como = (["h", "a"] as const).filter(x => clubeDo(P, x) !== G.clube && comeca[est(x)])
      .map(x => ` ${maiusc(esc(artC(lado(x))))} ${um(comeca[est(x)]!, "c" + x)}.`).join("");
    const cl = P.cl ? " " + um(F.classicoTxt, "cl") : "";
    return fase("1'", P.cl ? preenche(um(F.classico, "tit"), {c: esc(P.cl)}) : um(F.ini, "tit"), f(um(P.neutro ? F.neutro : F.iniTxt, "txt")) + cl + como);
  }
  if (tipo === "int") return fase("45'", um(F.int, "tit"), ld ? f(um(F.intVence, "txt")) : pl.gh === 0 ? um(F.intZero, "txt") : f(um(F.intEmp, "txt")));
  if (tipo === "2t") {
    // quem mexeu no intervalo volta com as mudanças; quem está perdendo precisa reagir
    const perde = ld && lado(ld[0] === "h" ? "a" : "h"), reage = um(F.reage, "reage");
    const mud = (n: number) => n === 1 ? "uma mudança" : `${NUM[n] ? NUM[n].toLowerCase() : n} mudanças`;
    const frases = [P.h, P.a].map((c, j): [string, number] => [c, ev.filter(x => x[0] === 45 && x[1] === "sub" && x[3] === (j ? "a" : "h")).length])
      .filter(([c, n]) => n || c === perde).map(([c, n]) => maiusc(esc(artC(c))) + (n ? ` volta com ${mud(n)}` : "") + (c === perde ? `${n ? " e" : ""} ${reage}` : "") + ".");
    return {...fase("46'", um(F.st, "tit"), [um(F.stTxt, "txt"), ...frases].join(" ") + (ld ? "" : " " + um(F.stEmp, "emp"))), k: `2t|${frases.join()}`};
  }
  // fim de jogo (só no registro do fim da partida)
  const fc = (t: string) => preenche(t.replace(/\{c\}/g, esc(P.cl)), {T: w ? esc(artC(w)) : "", d: w ? esc(doC(w)) : "", x: ld ? `${ld[1]} × ${ld[2]}` : `${pl.gh} × ${pl.ga}`});
  return fase("90'", um(F.fim, "tit"), ld ? (P.cl && um([0, 1], "cl") ? fc(um(F.fimClassico, "txt")) : f(um(ld[1] - ld[2] >= 3 ? F.fimGoleada : F.fimVence, "txt")))
    : P.pen ? f(um(F.fimPen, "txt")) : pl.gh === 0 ? um(F.fimZero, "txt") : f(um(F.fimEmp, "txt")));
}
/** as frases de uma grande chance: lance de jogo; o defensor na bola parada; e as que só saem quando a jogada se viu no campinho */
export type ListaChance = "txt" | "zag" | "vivo";
const chaveDaChance = ([m, , , autor, , nev]: Chance): string => `c${m}.${autor}.${nev}`;
/** a frase de uma grande chance: a lista (txt, lance de jogo; zag, o defensor na bola parada) e a posição nela. A cena
 *  da chance (replay.ts, roteiroChance) sai daqui, então combina com o narrador */
export function comoDaChance(G: Jogo, P: Partida, [m, l, tipo, autor, , nev]: Chance): {lista: ListaChance; k: number; frase: string} {
  const C = NARRA.chance[tipo] || NARRA.chance.fora, vi = P.como?.[chaveDaChance([m, l, tipo, autor, null, nev])], viu = vi && C[vi[0] as ListaChance]?.[vi[1]]; if (viu) return {lista: vi[0] as ListaChance, k: vi[1], frase: viu};
  const lista = G.P[autor].s === "D" && C.zag ? "zag" : "txt", frases: readonly string[] = C[lista], k = semente(semente(P.h, P.a, "ch", m, l, autor, nev), "txt") % frases.length;  // defensor: na bola parada, de cabeça ou de perto
  return {lista, k, frase: frases[k]};
}
// grande chance perdida (trave, defesa, para fora, em cima da linha): não entra na súmula, só no narrador
export function narraChance(G: Jogo, P: Partida, lance: Chance): Narrado {
  const [m, l, tipo, autor, gk, nev] = lance, s = l === "h" ? P.h : P.a, C = NARRA.chance[tipo] || NARRA.chance.fora, um = sorteador(semente(P.h, P.a, "ch", m, l, autor, nev));
  const v = {a: esc(G.P[autor].n), g: gk != null ? esc(G.P[gk].n) : "o goleiro", t: esc(artC(s)), d: esc(doC(s))};
  // lembranças: o goleiro que segue salvando, o mesmo jogador perdendo de novo, ou o lance que valia o empate/a vitória
  const L = NARRA.lembra, ch = P.ch || [], j = ch.findIndex(c => c[0] === m && c[1] === l && c[3] === autor && c[5] === nev), antes: Chance[] = j < 0 ? [] : ch.slice(0, j);
  const defs = tipo === "def" && gk != null ? antes.filter(c => c[4] === gk && c[2] === "def").length + P.ev.filter((x, i) => i < nev && x[1] === "pp" && x[4] === gk && x[5] === "def").length : 0;
  const mesmo = antes.filter(c => c[3] === autor).length, pl = placarAte(P, nev), d = l === "h" ? pl.gh - pl.ga : pl.ga - pl.gh;
  const extra = defs ? preenche(um(L.goleiro, "lg"), {...v, n: ORD[defs + 1] || `${defs + 1}ª`}) : mesmo ? preenche(um(L.mesmo, "lm"), {...v, n: ORD[mesmo + 1] || `${mesmo + 1}ª`})
    : m >= 75 && d === -1 ? um(L.empate, "le") : m >= 80 && d === 0 ? um(L.vitoria, "lv") : "";
  const ic: Record<string, string> = {trave: "💥", def: "🧤", fora: "😱", linha: "🛡️"};
  return {k: `ch|${m}|${l}|${autor}|${nev}`, t: m, min: `${m}'`, cls: "chance", ic: ic[tipo] || "😱", c1: CLUBES[s].c1, kick: nomeC(s),
    tit: preenche(um(C.tit, "tit"), v), txt: preenche(comoDaChance(G, P, lance).frase, v) + (extra ? " " + extra : "")};
}
// como foi cada cobrança perdida na disputa (defesa só se houver goleiro)
export const tipoErro = (G: Jogo, P: Partida, i: number): "def" | "fora" | "trave" => { const x = P.pen!.seq![i], r = semente(P.h, P.a, "erro", i) % 10; return x[3] != null && !improvisado(G, x[3]) && r < 5 ? "def" : r < 8 ? "fora" : "trave"; };
/** placar da disputa de pênaltis depois de k cobranças (de saída, as já mostradas ao vivo) */
export const placarDisputa = (P: Partida, k = P.penK) => { const n = {h: 0, a: 0}; P.pen!.seq!.slice(0, k).forEach(x => { if (x[2]) n[x[0]]++; }); return n; };
// a disputa ao vivo: a abertura, cada cobrança (com o placar da disputa) e, na última, quem avança
export function narraCobranca(G: Jogo, P: Partida): Narrado {
  const k = P.penK!, D = NARRA.disputa, seq = P.pen!.seq!, n = placarDisputa(P), um = sorteador(semente(P.h, P.a, "disp", k));
  const tit = `Pênaltis: ${esc(nomeC(P.h))} ${n.h} × ${n.a} ${esc(nomeC(P.a))}`;
  if (k === 0) { const l = seq[0][0]; return {k: "disp0", t: 90, min: "90'", cls: "fase", ic: "🥅", tit: um(D.ini, "tit"), txt: preenche(um(D.iniTxt, "txt"), {T: esc(artC(l === "h" ? P.h : P.a))})}; }
  const [l, c, ok, gk] = seq[k - 1], s = l === "h" ? P.h : P.a, v = {a: esc(G.P[c].n), g: gk != null ? esc(G.P[gk].n) : "o goleiro"};
  let txt = preenche(um(ok ? D.ok : D[tipoErro(G, P, k - 1)], "txt"), v);
  if (k === seq.length) { const w = P.pen!.v === "h" ? P.h : P.a; txt += " " + preenche(um(P.neutro ? D.fimFinal : D.fim, "fim"), {T: esc(artC(w))}); }
  return {k: "disp" + k, t: 90, min: "90'", cls: ok ? "dispok" : "pp", ic: ok ? "⚽" : "❌", c1: CLUBES[s].c1, kick: nomeC(s), tit, txt};
}
// disputa de pênaltis (Copa): quem venceu, o placar e quem errou
export function narraPen(G: Jogo, P: Partida): Narrado {
  const X = P.pen!, F = NARRA.fase.pen, w = X.v === "h" ? P.h : P.a, um = sorteador(semente(P.h, P.a, "pen"));
  const v = {T: esc(artC(w)), x: `${Math.max(X.h, X.a)} × ${Math.min(X.h, X.a)}`};
  const erros = X.seq!.map((x, i) => x[2] ? null : preenche(F.erro[tipoErro(G, P, i)], {a: esc(G.P[x[1]].n), g: x[3] != null ? esc(G.P[x[3]].n) : "o goleiro"})).filter((x): x is string => Boolean(x));
  const lista = erros.length ? " " + maiusc(erros.join(", ").replace(/, ([^,]*)$/, " e $1")) + "." : "";
  return {k: "pen", t: 90, min: "90'", cls: "fase", ic: "🥅", c1: CLUBES[w].c1, tit: preenche(um(P.neutro ? F.titFinal : F.tit, "tit"), v), txt: preenche(um(F.txt, "txt"), v) + lista};
}
/** o comentário do último lance (o card no alto do jogo ao vivo). A mudança de estratégia da IA conta como lance (sem entrar
 *  na súmula); se ela vem no mesmo minuto ou no seguinte a um lance, é reação a ele e entra no fim do mesmo comentário, para o
 *  lance não sumir da tela. festa: um gol aos 45' ainda em comemoração (o intervalo espera); intervalo: o jogo está parado no
 *  intervalo */
export function narracao(G: Jogo, P: Partida, m: number, festa = false, intervalo = false): Narrado | null {
  if (P.penK != null && P.pen) return narraCobranca(G, P);
  const ev = P.ev, ult = (P.me || []).filter(x => x[3] === ev.length).pop(), uc = (P.ch || []).filter(x => x[5] === ev.length).pop();
  let ie = ev.length - 1;
  for (let j = ie; j >= 0 && ev[j][0] === ev[ie][0]; j--) if (ev[j][1] === "gol") { ie = j; break; }
  const e: Evento | undefined = ev[ie], gol = e && e[1] === "gol";
  // aos 45' o jogo está no intervalo (ou acabou de sair dele): o comentário segue sendo o do intervalo até a bola rolar
  const n = m === 0 ? narraFase(G, P, "pre") : (intervalo || (m === 45 && !festa)) && (!e || e[0] <= 45) ? narraFase(G, P, "int")
    : m >= 46 && (!e || e[0] <= 45) ? narraFase(G, P, "2t") : !e ? narraFase(G, P, "ini") : narraEvento(G, P, ie);
  if (!n || n.k === "pre" || n.k === "int") return n;
  // a grande chance mais recente, se veio depois do último lance
  const nc = uc && (gol ? uc[0] > n.t : uc[0] >= n.t) ? narraChance(G, P, uc) : null;
  if (nc) return ult && ult[0] > nc.t + 1 ? narraEst(P, ult) : nc;
  if (!ult) return n;
  if (ult[0] > n.t + 1) return narraEst(P, ult);
  if (ult[0] < n.t - 1) return n;  // mudança antiga, já comentada antes deste lance
  return {...n, k: `${n.k}|r${ult[0]}${ult[1]}${ult[2]}`, txt: `${n.txt} ${narraEst(P, ult).curta}`};
}
// o comentário de um lance da súmula (registro: no resumo do fim do jogo, sem pedir ação ao técnico)
export const daCopa = (P: Partida, t: string) => P.kc ? t.replace("próximo jogo", "próximo jogo da Copa") : t;
type Jeito = "cab" | "fin" | "dri" | "zag" | "comum";
/** as listas de frases de "como saiu o gol" (NARRA.gol): as cinco de quem marcou, com e sem passe, e as quatro à parte */
export type GrupoGol = `${Jeito}.${"com" | "sem"}` | "pas" | "driAst" | "pen" | "fal";
/** uma jogada pela frase dela no narrador: a lista e a posição nela (JOGADAS e JOGADAS_CHANCE, em replay.ts, têm as mesmas posições) */
export type Como = {grupo: GrupoGol; k: number} | {lista: ListaChance; k: number};
/** a frase de um gol: de que lista saiu, a posição nela e o modelo; quem deu o passe e quem estava no gol */
export interface ComoGol {
  grupo: GrupoGol;
  k: number;
  modelo: string;
  ast: Jogador | null;
  gid: Id | null;
}
const frasesDoGrupo = (g: GrupoGol): readonly string[] => { const N = NARRA.gol, [jeito, com] = g.split(".") as [Jeito, "com" | "sem" | undefined]; return (com ? N[jeito]?.[com] : N[g as "pas" | "driAst" | "pen" | "fal"]) ?? []; };
/** como saiu o gol do lance i: a jogada que se viu no campinho ou, sem ela, o sorteio do narrador (o mesmo lance tem sempre a mesma frase) */
export function comoDoGol(G: Jogo, P: Partida, i: number): ComoGol {
  const e = P.ev[i], [min, t, id, l, seg] = e, p = G.P[id], o: Lado = l === "h" ? "a" : "h", sd = semente(P.h, P.a, i, min, t, id);
  const N = NARRA.gol, ast = seg != null ? G.P[seg] : null, hab = p.hab || [], gid = goleiroAte(G, P, o, i), vi = P.como?.[i], viu = vi && frasesDoGrupo(vi[0] as GrupoGol)[vi[1]];
  if (viu) return {grupo: vi[0] as GrupoGol, k: vi[1], modelo: viu, ast, gid};
  // o jeito do gol sai das características de quem marcou: cabeceio, chute, drible ou uma jogada comum
  const pesos: [Jeito, number][] = p.s === "D" ? [["cab", 2.2 + (hab.includes("Cab") ? 2 : 0)], ["zag", 1.6]]  // defensor: de cabeça ou de perto, dentro da área
    : [["cab", hab.includes("Cab") ? 2 : 0], ["fin", hab.includes("Fin") ? 2 : 0], ["dri", hab.includes("Dri") ? 2 : 0], ["comum", 1]];
  let r = (sd % 1000) / 1000 * pesos.reduce((x, y) => x + y[1], 0), jeito: Jeito = "comum";
  for (const [k, w] of pesos) { if (r < w) { jeito = k; break; } r -= w; }
  const partes: [GrupoGol, readonly string[]][] = [e[5] === "pen" ? ["pen", N.pen] : e[5] === "fal" ? ["fal", N.fal] : [`${jeito}.${ast ? "com" : "sem"}`, N[jeito][ast ? "com" : "sem"]]];
  if (!e[5] && ast && (jeito === "fin" || jeito === "comum") && ast.hab?.includes("Pas")) partes.push(["pas", N.pas]);
  if (!e[5] && ast && jeito === "comum" && ast.hab?.includes("Dri")) partes.push(["driAst", N.driAst]);
  let k = semente(sd, "como") % partes.reduce((n, x) => n + x[1].length, 0), j = 0;
  while (k >= partes[j][1].length) k -= partes[j++][1].length;
  return {grupo: partes[j][0], k, modelo: partes[j][1][k], ast, gid};
}
// as frases de um cartão ou de uma lesão, conforme a posição de quem levou (e, no amarelo, o time que ganha no fim faz cera)
function frasesDoCaso(G: Jogo, P: Partida, i: number): readonly string[] {
  const [min, t, id, l, seg] = P.ev[i], s = G.P[id].s, gol = s === "G";
  if (t === "les") return NARRA.les[gol ? "G" : "todos"];
  if (t === "vm") return seg ? NARRA.vm.seg : NARRA.vm[gol ? "G" : "todos"];
  const A = NARRA.am, ganhando = (l === "h" ? P.gh - P.ga : P.ga - P.gh) > 0 && min >= 70;
  return (gol ? A.G : A.todos.concat(A[s as "D" | "M" | "A"])).concat(ganhando ? (gol ? A.ceraG : A.cera) : []);
}
/** como foi um cartão ou uma lesão, para o campinho encenar o que o narrador diz. Com falta em alguém: carrinho, chegada (a entrada
 *  atrasada) e tranco (o puxão, o braço). Sem falta: reclama, cera e simula. Na lesão: numa dividida, ou sozinho */
export type JeitoDoCaso = "carrinho" | "chegada" | "tranco" | "reclama" | "cera" | "simula" | "dividida" | "sozinho";
const JEITOS: [RegExp, JeitoDoCaso][] = [[/simula/, "simula"], [/cera|demor|segurou a bola|reinício|para longe|com a mão/i, "cera"], [/reclam|discut|xing/i, "reclama"], [/tranco|pux|segurou o adv|braço|agress|agred|cotovel|tapa/i, "tranco"],
  [/carrinho|travas|tornozelo do|joelho do|derrubou|saiu do gol/i, "carrinho"]];
/** o jeito do lance i (um cartão ou uma lesão), pela frase do narrador */
export function jeitoDoCaso(G: Jogo, P: Partida, i: number): JeitoDoCaso {
  const [min, t, id] = P.ev[i], txt = sorteador(semente(P.h, P.a, i, min, t, id))(frasesDoCaso(G, P, i), "txt");
  return t === "les" ? /dividida|pancada|choque de|pisão|entrada dura/i.test(txt) ? "dividida" : "sozinho" : JEITOS.find(([r]) => r.test(txt))?.[1] ?? "chegada";
}
export function narraEvento(G: Jogo, P: Partida, i: number, registro = false): Narrado | null {
  const ev = P.ev, e = ev[i], [min, t, id, l, seg] = e, p = G.P[id], s = l === "h" ? P.h : P.a, o: Lado = l === "h" ? "a" : "h", L = P.L[l];
  const sd = semente(P.h, P.a, i, min, t, id), um = sorteador(sd);
  const base = {k: `${i}|${t}|${id}`, t: min, min: `${min}'`, c1: CLUBES[s].c1, time: nomeC(s)}, nome = esc(p.n), nCampo = emCampo(P, l, i);
  const v = {a: nome, t: esc(artC(s)), d: esc(doC(s)), T: esc(maiusc(artC(s)))};
  // memória da partida: gols e assistências de cada um até este lance, e quem entrou do banco
  const golsDe = (pid: Id, ate = i) => ev.filter((x, j) => j <= ate && x[1] === "gol" && x[2] === pid).length;
  const astDe = (pid: Id, ate = i) => ev.filter((x, j) => j <= ate && x[1] === "gol" && x[4] === pid).length;
  const marcou = golsDe(id), jaMarcou = marcou ? (marcou > 1 ? ` Logo ele, que tinha marcado ${marcou} vezes.` : " Logo ele, que tinha marcado.") : "";
  if (t === "gol") {
    const N = NARRA.gol, {modelo, ast, gid} = comoDoGol(G, P, i), gk = gid != null ? G.P[gid] : null;
    const vg = {...v, b: ast ? esc(ast.n) : "", g: gk ? esc(gk.n) : "o goleiro"}, como = preenche(modelo, vg);
    // o que o gol muda no placar
    const {gh, ga, piorH, piorA} = placarAte(P, i), d1 = (l === "h" ? gh - ga : ga - gh) + 1, pior = l === "h" ? piorH : piorA;
    let ctx = preenche(um(gh + ga === 0 ? N.abre : d1 === 0 ? N.empata : d1 === 1 ? (pior < 0 ? N.vira : N.desempata) : d1 === 2 ? N.amplia : d1 >= 3 ? N.goleada : d1 === -1 ? N.desconta : N.honra, "ctx"), {...vg, n: d1});
    if (min >= 85 && (d1 === 0 || d1 === 1)) ctx = um(N.tarde, "tarde") + ctx.charAt(0).toLowerCase() + ctx.slice(1);
    // um destaque, o mais marcante: hat-trick, artilharia, o segundo no jogo, quem saiu do banco, com um a menos, resposta imediata...
    const noJogo = golsDe(id), temp = (p.g || 0) + noJogo, entrou = ev.find((x, j) => j < i && x[1] === "sub" && x[2] === id);
    const ant = ev.slice(0, i).reverse().find(x => x[1] === "gol"), resposta = ant && ant[3] !== l && min - ant[0] <= 2, nAst = ast ? astDe(seg!) : 0;
    const art = artilharia(G, P, id, temp), V = G.partida, serie = V && V.tipo === "liga" ? (V.B.includes(P) ? "B" : "A") : "";
    const dz = (lista: readonly string[], x: Valores = {}) => preenche(um(lista, "dest"), {...vg, ...x});
    // o último erro de quem marcou (chance perdida ou pênalti) e a chance que o outro time perdeu pouco antes
    type Erro = [m: number, tipo: keyof typeof N.redime, gk: Id | null | undefined];
    const erros = [...(P.ch || []).filter(c => c[1] === l && c[3] === id && c[5] <= i).map((c): Erro => [c[0], c[2], c[4]]), ...ev.slice(0, i).filter(x => x[1] === "pp" && x[2] === id).map((x): Erro => [x[0], "pp", x[4]])].sort((a, b) => a[0] - b[0]);
    const redime = erros[erros.length - 1];
    const naoFez = [...(P.ch || []).filter(c => c[1] === o && c[5] <= i && min - c[0] <= 6).map(c => c[0]), ...ev.slice(0, i).filter(x => x[1] === "pp" && x[3] === o && min - x[0] <= 6).map(x => x[0])].sort((a, b) => a - b).pop();
    const destaque = noJogo === 3 ? dz(N.hat) : noJogo > 3 ? dz(N.mais, {n: noJogo})
      : redime ? dz(N.redime[redime[1]] || N.redime.fora, {m: redime[0], h: redime[2] != null ? esc(G.P[redime[2]].n) : "o goleiro"})
      : art && temp >= 5 ? dz(N[art], {k: temp, s: serie})
      : noJogo === 2 ? dz(N.dois)
      : entrou ? (entrou[0] === 45 ? dz(N.bancoInt) : dz(N.banco, {m: entrou[0]}))
      : nCampo < emCampo(P, o, i) ? dz(N.menos, {n: nCampo})
      : naoFez != null ? dz(N.naoFaz, {m: naoFez, o: esc(artC(o === "h" ? P.h : P.a))})
      : resposta ? dz(N.resposta)
      : temp >= 10 && temp % 5 === 0 ? dz(N.marca, {k: temp})
      : nAst >= 2 ? dz(N.ast, {n: maiusc(ORD[nAst] || `${nAst}ª`), o: ORDM[nAst] || `${nAst}º`}) : "";
    return {...base, cls: "gol", ic: "⚽", tit: preenche(um(N.tit, "tit"), vg), txt: `${como} ${ctx}${destaque ? " " + destaque : ""}`};
  }
  if (t === "am") {
    const A = NARRA.am, lista = frasesDoCaso(G, P, i);
    const terceiro = ((P.kc ? p.kac : p.am) || 0) + 1 >= 3 ? " " + daCopa(P, um(A.terceiro, "3")) : "";
    return {...base, cls: "am", ic: '<i class="cartao am"></i>', tit: preenche(um(A.tit, "tit"), v), kick: base.time, txt: um(lista, "txt") + terceiro};
  }
  if (t === "vm") {
    const R = NARRA.vm, lista = frasesDoCaso(G, P, i);
    const gancho = daCopa(P, preenche(um(R.gancho, "g"), {...v, n: nCampo, g: p.s === "G" ? ", precisa de alguém no gol" : ""}));
    return {...base, cls: "vm", ic: '<i class="cartao vm"></i>', tit: preenche(um(seg ? R.titSeg : R.tit, "tit"), v), kick: base.time, txt: `${um(lista, "txt")}${jaMarcou} ${gancho}${P.cl ? " " + um(R.classico, "cl") : ""}`};
  }
  if (t === "pp") {
    const Q = NARRA.pp, gk = seg != null ? G.P[seg] : null;
    return {...base, cls: "pp", ic: "❌", tit: preenche(um(Q.tit, "tit"), v), kick: base.time, txt: preenche(um(Q[e[5] as "def" | "fora" | "trave"] || Q.fora, "txt"), {...v, g: gk ? esc(gk.n) : "o goleiro"})};
  }
  if (t === "les") {
    const Z = NARRA.les, meu = !registro && clubeDo(P, l) === G.clube && P.pend.includes(id), semTroca = L.fora.some(x => x[0] === id && x[1] === "les");
    return {...base, cls: "les", ic: "✚", tit: preenche(um(Z.tit, "tit"), v), kick: base.time,
      txt: `${um(frasesDoCaso(G, P, i), "txt")}${jaMarcou} ${meu ? "Escolha quem entra no lugar dele." : semTroca ? preenche(um(Z.semTroca, "s"), {...v, n: nCampo}) : um(Z.sai, "s")}${seg ? ` ${preenche(um(Z.prev, "pv"), {n: seg + (seg > 1 ? " semanas" : " semana")})}` : ""}`};
  }
  if (t === "gk") {
    const K = NARRA.gk, pos = p.pos === "DEF" ? "o defensor " : p.pos === "ATA" ? "o atacante " : "o meio-campista ";
    return {...base, cls: "gk", ic: "🧤", tit: preenche(um(K.tit, "tit"), v), kick: base.time, txt: preenche(um(K.txt, "txt"), {...v, p: pos + nome})};
  }
  if (t === "sub") {
    // trocas do mesmo time no mesmo minuto entram juntas no comentário
    const S = NARRA.sub, trocas: Evento[] = [];
    for (let j = i; j >= 0 && ev[j][1] === "sub" && ev[j][0] === min && ev[j][3] === l; j--) trocas.unshift(ev[j]);
    const ordem = (x: Jogador) => "GDMA".indexOf(x.s), machucou = (sai: Id) => ev.some(x => x[0] === min && x[1] === "les" && x[2] === sai);
    const golExpulso = ev.some(x => x[0] === min && x[1] === "vm" && x[3] === l && G.P[x[2]].s === "G");
    const k0 = `${i}|sub|${trocas.map(x => x[2]).join(",")}`, vo = {...v, o: esc(noC(s))};
    if (trocas.length === 1) {
      const [, , ent, , x] = trocas[0], sai = x!, pe = G.P[ent], ps = G.P[sai], fol = L.en?.[sai] ?? 100, vs = {...vo, e: esc(pe.n), s: esc(ps.n)};
      const lista = pe.s === "G" && ps.s !== "G" && golExpulso ? S.gol : machucou(sai) ? (pe.s === "G" ? S.golLes : S.les)
        : ordem(pe) > ordem(ps) ? S.ataque : ordem(pe) < ordem(ps) ? S.defesa : fol < 75 ? S.cansado : S.comum;
      const gs = golsDe(sai), aplauso = gs && !machucou(sai) ? " " + preenche(um(S.aplauso, "ap"), {...vs, x: gs > 1 ? ` ${gs} vezes` : ""}) : "";
      return {...base, k: k0, cls: "sub", ic: "⇄", tit: preenche(um(S.tit, "tit"), vo), txt: preenche(um(lista, "txt"), vs) + aplauso};
    }
    const sai = trocas.map(x => G.P[x[4]!]), ent = trocas.map(x => G.P[x[2]]), lista = (ps: Jogador[]) => ps.map(x => esc(x.n)).join(", ").replace(/, ([^,]*)$/, " e $1");
    const delta = ent.reduce((a, x) => a + ordem(x), 0) - sai.reduce((a, x) => a + ordem(x), 0), cansados = trocas.some(x => (L.en?.[x[4]!] ?? 100) < 75);
    const fim = delta > 0 ? um(S.fimAtaque, "f") : delta < 0 ? um(S.fimDefesa, "f") : cansados && min >= 60 ? um(S.fimCansado, "f") : "";
    return {...base, k: k0, cls: "sub", ic: "⇄", tit: preenche(um(S.titN, "tit"), {...vo, n: NUM[trocas.length] || trocas.length}), txt: `Saem ${lista(sai)}; entram ${lista(ent)}.${fim ? " " + fim : ""}`};
  }
  return null;
}
/** o gol leva o artilheiro da série à liderança da artilharia, a mantém ou a divide? ("" se não) */
export function artilharia(G: Jogo, P: Partida, id: Id, temp: number): "" | "lider" | "assume" | "divide" {
  const V = G.partida; if (!V || V.tipo !== "liga") return "";
  const jogos = V.A.includes(P) ? V.A : V.B, clubes = new Set(jogos.flatMap(j => [j.h, j.a])), vivo: PorId<number> = {};
  for (const j of jogos) for (const x of j.ev) if (x[1] === "gol") vivo[x[2]] = (vivo[x[2]] || 0) + 1;
  let outros = 0; for (const q of G.P) if (q.id !== id && clubes.has(q.c)) outros = Math.max(outros, (q.g || 0) + (vivo[q.id] || 0));
  return temp > outros ? (temp - 1 > outros ? "lider" : "assume") : temp === outros ? "divide" : "";
}
/** registro de tudo o que foi narrado no seu jogo (P.narr), para os eventos do jogo no fim da rodada: cada lance da súmula e
 *  cada mudança de estratégia da IA no momento em que acontece (mesmo pulando ao fim), mais o começo, o intervalo, a volta e o
 *  apito final (fim). festa: um gol aos 45' ainda em comemoração (o intervalo entra depois dela) */
export function registrarNarracao(G: Jogo, P: Partida | null | undefined, fim = false, festa = false): void {
  if (!P || !G.partida) return;
  const R = P.narr ||= [], st = P.nst ||= {ev: 0, me: 0, ch: 0, f: ""}, me = P.me || [], ch = P.ch || [], m = G.partida.min;
  st.ch ??= 0;  // jogos salvos antes das grandes chances
  const add = (n: Narrado | null) => { if (n) R.push([n.min, n.cls, n.ic, n.c1 || "", n.kick || "", n.tit, n.txt]); };
  const fase = (c: string, tipo: TipoFase) => { if (!st.f.includes(c)) { st.f += c; add(narraFase(G, P, tipo)); } };
  const segundo = (min: number) => { if (min >= 46) { fase("t", "int"); fase("s", "2t"); } };
  // mudanças de estratégia e grandes chances que vieram antes do lance k, em ordem de minuto
  const extras = (k: number) => {
    for (;;) {
      const a = st.me < me.length && me[st.me][3] <= k ? me[st.me] : null, b = st.ch < ch.length && ch[st.ch][5] <= k ? ch[st.ch] : null;
      if (!a && !b) break;
      if (a && (!b || a[0] <= b[0])) { segundo(a[0]); add(narraEst(P, a)); st.me++; } else { segundo(b![0]); add(narraChance(G, P, b!)); st.ch++; }
    }
  };
  if (m >= 1) fase("i", "ini");
  for (; st.ev < P.ev.length; st.ev++) {
    const j = st.ev, x = P.ev[j], prox = P.ev[j + 1];
    extras(j);
    segundo(x[0]);
    if (x[1] === "sub" && prox && prox[1] === "sub" && prox[0] === x[0] && prox[3] === x[3]) continue;  // trocas do mesmo time no mesmo minuto: um comentário só
    add(narraEvento(G, P, j, true));
  }
  extras(P.ev.length);
  if (m >= 46 || (m === 45 && (fim || !festa))) fase("t", "int");  // gol aos 45': o intervalo entra depois da festa
  if (m >= 46) fase("s", "2t");
  if (fim) { fase("f", "fim"); if (P.pen && !st.f.includes("p")) { st.f += "p"; add(narraPen(G, P)); } }
}
/** a jogada que se viu no campinho (o gol do lance i ou, com ch, a grande chance ch): a frase do narrador passa a ser a dela, também no
 *  registro, se ele já a tinha escrito */
export function viuJogada(G: Jogo, P: Partida, {i, ch}: {i: number; ch?: number}, como: Como): void {
  const x = ch != null ? P.ch?.[ch] : null; if (ch != null ? !x : P.ev[i]?.[1] !== "gol") return;
  const narra = () => x ? narraChance(G, P, x) : narraEvento(G, P, i, true), era = narra();
  (P.como ||= {})[x ? chaveDaChance(x) : i] = ["grupo" in como ? como.grupo : como.lista, como.k];
  const nova = narra(), R = P.narr; if (!era || !nova || !R) return;
  for (let j = R.length - 1; j >= 0; j--) if (R[j][0] === era.min && R[j][6] === era.txt) { R[j][6] = nova.txt; return; }
}
/** pular ao fim do seu jogo: minuto a minuto, para registrar a narração do que acontece até o apito */
export function rodarNarrando(G: Jogo, ate: number): void {
  const P = minhaPartida(G); if (!P) return rodarAte(G, ate, false);
  while (G.partida!.min < ate) { rodarAte(G, G.partida!.min + 1, false); registrarNarracao(G, P); }
}
