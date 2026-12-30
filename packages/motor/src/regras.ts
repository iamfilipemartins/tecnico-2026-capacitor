// As regras do jogo em tópicos (título e itens), mostradas antes do primeiro jogo e na aba Carreira, na versão web e no app
import {FINAL_COPA, NOMES} from "@dados";
import {MIN_MS} from "./aovivo.ts";
import {ACESSO_QUEDA, ANO0, CLUBES, PRE_TEMPORADA, REPLAY_GOL} from "./data/base.ts";
import {MOT} from "./engine/nucleo.ts";

// base com clubes na Série C: os 4 últimos da B passam uma temporada fora das competições
const SERIE_C = Object.values(CLUBES).some(c => c.d === "C");
// quanto dura um minuto de jogo em 1x, 2x ou 4x: "0,6", "0,3", "0,15"
const minuto = (vel: number) => String(MIN_MS / vel / 1000).replace(".", ",");

// regras do jogo em tópicos: na tela antes do primeiro jogo e na aba Carreira
export const REGRAS: [string, string[]][] = [
  ["Antes de cada rodada", [
    "Monte o time na aba Escalação ou deixe a escalação automática, que escolhe os melhores disponíveis antes de cada rodada.",
    "Escolha a formação: 4-4-2, 4-3-3, 3-5-2, 4-5-1, 5-3-2 ou 3-4-3.",
    "A escalação precisa ter pelo menos 1 goleiro, 3 defensores e 2 meio-campistas.",
    "Suspensos e lesionados ficam de fora sozinhos.",
    "A prévia do jogo mostra as chances de vitória, empate e derrota e compara seu ataque e sua defesa com os do adversário."]],
  ["A partida", [
    "Toque em Jogar rodada: o jogo passa ao vivo, junto com todos os jogos das Séries A e B.",
    `O botão 1x, 2x ou 4x muda a velocidade: cada minuto de jogo dura ${minuto(1)} s em 1x, ${minuto(2)} s em 2x e ${minuto(4)} s em 4x.`,
    "Durante a partida as abas somem; no apito final, toque em Siga para a próxima rodada.",
    "Dá para pausar a qualquer momento ou pular direto para o fim; no intervalo o jogo para sozinho.",
    "O botão do alto-falante, ao lado da velocidade, liga e desliga o som; a mesma opção fica na aba Carreira e vale para este aparelho.",
    "Desgaste físico: quem está em campo perde fôlego ao longo do jogo e, cansado, rende menos: uns 10 a 13% no fim do jogo para quem jogou os 90 minutos. No intervalo recupera um pouco, e quem entra vem descansado.",
    "O meio-campo cansa mais rápido e a defesa, mais devagar. Ataque total cansa mais (uns 14 a 16% a menos no fim); retranca e posse de bola, menos. Trocar quem está cansado devolve força ao time: no fim do jogo, um reserva descansado uns 8 a 10 pontos mais fraco já rende tanto quanto o titular cansado. A barra sob o nome, na escalação do jogo, mostra o fôlego de cada um; no painel de trocas, cada reserva mostra quanto o ataque e a defesa mudam se ele entrar naquele minuto.",
    `Jogar em casa ajuda, e quanto ajuda varia por clube: ${NOMES.txt.mando}`]],
  ...(REPLAY_GOL ? [["Campinho e replays", [
    "O campinho embaixo do placar mostra os 22 em campo e quem tem a bola. As jogadas entre os lances são ilustrativas: quem decide o jogo é a força dos times.",
    "Em 1x e 2x, o relógio espera a saída de bola no começo de cada tempo e depois de cada gol, e para nas substituições, nos cartões e nas lesões. Depois de um cartão, o jogo recomeça com a cobrança; o expulso deixa o campo antes.",
    "Os gols, os pênaltis e as grandes chances acontecem no próprio campinho, e o relógio espera. Depois de um gol, o fim da jogada passa de novo, visto de trás do gol. Um toque leva à etapa seguinte. Em 4x os lances não aparecem, e o jogo quase não para.",
    "Com o campinho desligado, ou num aparelho sem 3D, a jogada do gol passa numa cena à parte.",
    "Na aba Carreira, em Replay e Campinho ao vivo, dá para escolher o que aparece.",
    "Depois do apito final, o botão Rever, embaixo do placar, mostra de novo os gols, os pênaltis perdidos e as cobranças da disputa do seu jogo, mesmo que você tenha pulado para o fim."]] as [string, string[]]] : []),
  ["Estratégia", [
    "Na Escalação, escolha a estratégia: equilibrado, ataque total, retranca ou posse de bola. A prévia mostra como ela muda as chances do jogo.",
    "Ataque total: jogo mais aberto, com uns 30% mais gols a favor e 20% mais contra, e o time cansa mais rápido. Contra um time mais forte, a defesa fica exposta: quanto maior a diferença, mais gols sofridos (até 50% a mais); contra os fortes, retranca e posse costumam render mais pontos. Com jogador a mais, sobra gente na cobertura e o contra-ataque deles assusta menos.",
    "No ataque total, o fôlego pesa mais: atacantes descansados contra defensores cansados marcam ainda mais (até 40% a mais), e atacantes cansados contra defensores inteiros, um pouco menos. Vale colocar atacantes descansados no fim do jogo.",
    "Retranca: menos chances para os dois lados. Serve para segurar um resultado ou para arrancar um empate de um time mais forte.",
    "A IA muda de estratégia durante o jogo quando vale a pena: a cada gol, expulsão, substituição (dela ou sua), quando você muda a sua estratégia e aos 60', 75' e 85'. Ela pesa o placar, o tempo que falta, a força de cada time naquele momento e o fôlego. A estratégia de cada time aparece no placar, embaixo de mandante e visitante.",
    "Na retranca, defensores com mais fôlego que os atacantes adversários seguram um pouco mais (até 20% menos gols sofridos); atacantes descansados que entram do outro lado furam a retranca. Com um jogador a menos, a retranca protege menos. O jogo ao vivo mostra esse duelo de fôlego embaixo da estratégia.",
    "Posse de bola: jogo mais lento, com menos chances para os dois lados quando os meios-campos se equivalem. Favorece quem tem o meio-campo melhor ou com mais meias, e castiga quem tem o pior. Cansa menos: contra um time mais forte com o meio-campo pior que o seu, costuma render mais que o ataque total.",
    "Durante o jogo dá para mudar a estratégia a qualquer momento, sem gastar troca.",
    "Os adversários também escolhem a estratégia pela força dos times e mudam no fim do jogo: quem está perdendo vai para cima, quem ganha por um gol se fecha nos minutos finais.",
    "Eles também mexem na formação: perdendo a partir dos 65', trocam um defensor ou meia por um atacante; ganhando por um gol a partir dos 78', trocam um atacante por um defensor.",
    "Quem entrou durante o jogo só sai de novo se se machucar."]],
  ["Substituições", [
    "Até 5 trocas por jogo, em até 3 paradas; as trocas do intervalo não contam como parada.",
    "Pode entrar jogador de qualquer posição: a formação muda e, com ela, a força do time. Defensor conta na defesa, atacante no ataque e meio-campista metade em cada um.",
    "O time precisa ter sempre pelo menos 1 goleiro, 3 defensores e 2 meio-campistas: se uma posição está no mínimo, quem sai dela só dá lugar a alguém da mesma posição.",
    "Goleiro só troca com goleiro.",
    "O painel de troca mostra como ficam a formação, o ataque e a defesa com cada jogador que pode entrar.",
    "Jogador lesionado tem de sair: o jogo para e você escolhe quem entra.",
    "Sem ninguém que possa entrar ou sem troca disponível, o time fica com um a menos."]],
  ["Goleiro expulso", [
    "A troca é obrigatória: sai um jogador de linha e entra um goleiro do banco. Sai alguém de uma posição acima do mínimo, se houver.",
    "Sem troca disponível ou sem goleiro no banco, um jogador de linha vai para o gol até o fim da partida (também de uma posição acima do mínimo, se houver).",
    "O improvisado aparece como G na escalação, com a posição de origem embaixo, e rende metade da força como goleiro. Ele quase não faz defesas: o time sofre gols com mais facilidade, e pênalti contra ele é praticamente gol.",
    "Vale também para goleiro machucado que não pode ser substituído."]],
  ["Cartões e lesões", [
    "3 amarelos na mesma competição suspendem por 1 jogo; um vermelho também. A suspensão é cumprida na competição em que aconteceu: cartões do campeonato não valem na Copa, e vice-versa.",
    "O expulso deixa o time com um a menos até o fim: com 10, o time faz cerca de metade dos gols, o adversário uns 60% a mais, e todos cansam mais rápido.",
    "Lesão tira o jogador de 1 a 4 semanas (às vezes, numa lesão mais séria, de 5 a 8). O tempo corre no calendário: numa semana com Copa e campeonato, ele perde os dois jogos."]],
  ["Força dos jogadores", [
    "A força oscila numa faixa de 8 pontos conforme a fase: ▲ em alta, ▼ em baixa.",
    "Nos jovens a faixa é maior: 12 pontos até 21 anos e 10 até 23.",
    ...(ACESSO_QUEDA ? [`Na temporada seguinte à queda do clube, a faixa vai ${MOT.faixaQueda} pontos mais alto (veja Fim da temporada).`] : []),
    "Quem joga melhora de fase com vitórias e gols e piora com derrotas e expulsões.",
    `${NOMES.txt.fama} têm até 4 pontos a mais, e os consagrados (28 anos ou mais e força 82 ou mais) ganham mais 1 ou 2 pontos.`,
    `Na aba Mercado, “Ver ficha” mostra o jogador: overall, faixa, potencial, características, contrato, as últimas temporadas no campeonato (jogos, gols, assistências e nota) e os números desde ${ANO0}. Dá para comparar lado a lado com um jogador do seu elenco no mesmo setor.`,
    "Promessas de até 23 anos crescem a cada temporada rumo ao potencial, umas mais rápido que outras; algumas são joias com potencial bem alto. Quem joga cresce mais rápido: com 15 jogos ou mais no campeonato, 30% mais; com menos de 5, 30% menos. No último ano de crescimento (23 anos), o jovem chega perto do potencial.",
    "O potencial que aparece no Mercado é o maior overall da carreira: para quem tem até 23 anos, o teto que pode alcançar crescendo; para os mais velhos, o maior overall que já teve."]],
  ["Características e assistências", [
    `${NOMES.txt.hab} Um jogador pode ter várias, ou nenhuma.`,
    "Fin (finalização): meias com 0,15 gol ou mais e atacantes com 0,30 ou mais. Têm mais chance de marcar que um jogador da mesma posição e força sem a característica: 2,6 vezes no meio e 1,5 vez no ataque.",
    "Cab (cabeceio): defensores com 0,09 gol ou mais, os zagueiros e laterais que mais marcam. Têm 3 vezes mais chance de marcar que os outros defensores.",
    "Pas (passe): quem mais dá assistências na posição (0,08 na defesa, 0,14 no meio, 0,16 no ataque). Têm mais chance de dar o passe para gol: 3,5 vezes na defesa, 3 no meio e 2 no ataque.",
    "Dri (drible): quem mais sofre faltas na posição. Ajuda um pouco a marcar e a dar assistência.",
    "Ref e Col, dos goleiros, só descrevem o jogador.",
    `Cerca de 2 em cada 3 gols têm assistência, ${NOMES.txt.assist}. Ela aparece no lance, com uma chuteira (👟) antes do nome de quem deu o passe, embaixo de quem marcou, e conta na linha de estatísticas do jogador.`,
    "Gols e assistências melhoram a fase do jogador (a assistência vale metade de um gol)."]],
  [`${NOMES.copa}`, [
    `Os 40 clubes${SERIE_C ? " das Séries A e B" : ""} disputam a ${NOMES.copa} em mata-mata de ida e volta, no meio do campeonato; só a final é em jogo único, no ${FINAL_COPA[0]}, em ${FINAL_COPA[2]}. Datas: 1ª fase depois das rodadas 3 e 5; 2ª fase, 8 e 10; oitavas, 13 e 15; quartas, 19 e 21; semifinal, 30 e 33. A final é o último jogo da temporada: num domingo de dezembro, na semana seguinte ao playoff da Série B, sem nenhum outro jogo na semana.`,
    "Os 20 da Série A e os 4 mais fortes da B entram na segunda fase; os outros 16 da B jogam a primeira. Depois vêm oitavas, quartas, semifinal e a final.",
    "O sorteio é livre: o time mais fraco faz a ida em casa e o mais forte decide em casa, na volta. Passa quem fizer mais gols na soma dos dois jogos (gol fora não vale mais); empate no agregado vai para os pênaltis no fim da volta. Na final, empate vai direto para os pênaltis.",
    "Com o seu time na fase, cada jogo é ao vivo antes da rodada, e na volta o placar mostra o agregado; empatando no agregado, a disputa de pênaltis também é ao vivo, cobrança a cobrança (dá para pular).",
    "Sem o seu time na fase, toque em Ver a Copa para acompanhar a lista de placares; se preferir jogar a rodada direto, os jogos são simulados e os resultados aparecem junto com a rodada. Na aba Tabela, em Copa, ficam o sorteio, os placares da ida e da volta e a artilharia.",
    "Na Copa, gols contam na artilharia da Copa. Os cartões da Copa só suspendem na Copa: 3 amarelos ou um vermelho tiram o jogador do próximo jogo da Copa. A lesão conta em semanas e vale para as duas competições.",
    "O campeonato é sempre no fim de semana e a Copa, no meio da semana. Quem joga dois jogos na mesma semana começa o segundo desgastado: com 90 minutos no primeiro, entra com fôlego 80 (menos minutos, menos desgaste; goleiro não desgasta). Na semana seguinte, todos voltam inteiros.",
    "A aba Calendário mostra os jogos da temporada com as datas, marca as semanas com dois jogos e quem está desgastado, para planejar o rodízio. A escalação automática e a IA poupam um pouco quem está desgastado."]],
  ["Clássicos", [
    `${NOMES.txt.classicos} e outros clássicos regionais são mais equilibrados (a diferença de força pesa menos) e têm uns 30% mais cartões.`]],
  ["Pênaltis, faltas e chances", [
    "Na Escalação, escolha quem bate os pênaltis e as faltas; no automático, bate o melhor finalizador em campo.",
    "Também na Escalação: o capitão (no automático, o titular mais experiente) e a ordem dos 5 primeiros na disputa de pênaltis. Com o capitão em campo, o time converte um pouco mais na disputa e sente menos as derrotas na fase dos jogadores.",
    "Quem tem Fin converte mais pênaltis (cerca de 78% contra 66%) e faz mais gols de falta. Goleiro forte pega mais.",
    "Além dos gols, o jogo tem pênaltis perdidos, bolas na trave, grandes defesas e chances perdidas, que o narrador comenta. As estatísticas (posse, finalizações, chances claras, cartões) aparecem no jogo e no fim.",
    "A posse de bola acompanha a força dos times (o mais forte fica mais com a bola, mesmo na retranca), o meio-campo e o cansaço dele, a estratégia, o mando e o placar: quem perde vai para cima e quem ganha recua, menos quando é bem mais forte. Ao vivo aparece também a posse dos últimos 10 minutos.",
    "O narrador lembra do jogo: quem perdeu uma chance e depois marca, o time que perdeu a chance e logo levou o gol, o goleiro que vai salvando o time."]],
  ["Notas, manchetes e prêmios", [
    "Cada jogador que entra em campo recebe uma nota de 0 a 10: resultado, gols, assistências, cartões, pênaltis, chances perdidas, defesas e jogo sem sofrer gol. A maior nota é o craque do jogo.",
    "A nota mexe um pouco na fase do jogador, e a média no campeonato aparece no elenco e na aba Tabela.",
    "No fim de cada rodada saem as manchetes: o seu time, liderança, goleadas, sequências, zona de rebaixamento e artilharia.",
    "No fim da temporada: craque, revelação (até 21 anos), artilheiro, garçom e a seleção do campeonato de cada série. Na Carreira fica o histórico do clube, com os títulos e os maiores artilheiros."]],
  ["Fim da temporada", [
    "São 38 rodadas, todos contra todos em turno e returno.",
    "Os 4 últimos da Série A caem para a B.",
    "Da Série B sobem os 2 primeiros e os vencedores do playoff (3º × 6º e 4º × 5º, em ida e volta); empate no placar somado classifica o mais bem colocado.",
    ...(ACESSO_QUEDA ? [
      `Quem sobe ganha força: metade da distância até o time mais fraco que ficou na divisão (vale para quem sobe para a A${SERIE_C ? " e para quem volta da Série C" : ""}). O resto vem do mercado, e quem sobe passa a receber a cota da nova série.`,
      `Quem cai perde um pouco de força, mas cada jogador guarda o maior overall da carreira (o potencial) e, na temporada seguinte, a forma pode subir ${MOT.faixaQueda} pontos a mais que o normal (a faixa só aumenta para cima). Depois dessa temporada, a faixa volta ao normal e o potencial continua o de antes da queda. Quem sai do clube que caiu (vendido, emprestado ou dispensado) perde a faixa maior.`]
    : ["Quem sobe ganha um pouco de força e quem cai perde um pouco; o resto vem do mercado (quem sobe passa a receber a cota da Série A)."]),
    ...(SERIE_C ? [
      "Os 4 últimos da Série B caem para a Série C e passam a temporada seguinte fora das competições: não jogam o campeonato nem a Copa. No lugar deles entram os 4 que estavam na Série C, que voltam para a B depois de um ano.",
      "Quem cai para a Série C perde os melhores com facilidade: na pré-temporada, os clubes das Séries A e B levam os destaques por bem menos que o valor (sem comprador, os 3 melhores rescindem e saem sem custo), titulares e bons jogadores com contrato terminando não renovam e, durante o ano, qualquer jogador sai por 60% do valor. Quem começa o jogo na Série C já começa assim. Na Série C o clube recebe metade da cota de TV da B e parte do patrocínio, sem bilheteria, e continua pagando os salários.",
      "Na volta para a Série B, o clube reforça o elenco na pré-temporada com agentes livres, empréstimos (reservas de outros clubes que entrariam no time) e compras, mais do que os outros clubes, mas sempre dentro do caixa e da folha que pode pagar.",
      "Se o seu time cair para a Série C, a diretoria encerra o seu contrato e você escolhe outro clube entre os que oferecem o cargo."] : []),
    `A partir dos 35 anos, o jogador pode anunciar, no começo da temporada, que ela será a última da carreira: quanto mais velho, maior a chance (aos 41, sempre; a média fica perto dos 38). Ele aparece com “última temporada”, vale metade no mercado e não renova além dela. No fim da temporada, ele se aposenta e renasce com o mesmo nome, como um jovem de 16 a 18 anos, com potencial perto do auge da carreira: o melhor overall que teve no jogo ou, para os consagrados, ${NOMES.txt.auge}. Mantém as características (Fin, Pas, Dri…) e escolhe um número livre. Quem renasce no seu time vai para a categoria de base, junto com os jovens da temporada: promova ou libere até a pré-temporada seguinte.`,
    "Cartões, lesões, gols e assistências zeram na temporada nova."]],
  ["Mercado e finanças", [
    "Cada clube tem um caixa, em R$ milhões. Entram a cota de TV (paga a cada rodada; maior na Série A e para quem tem torcida maior), o patrocínio, a bilheteria dos jogos em casa, a premiação e as vendas. Saem os salários e os custos do clube (a cada rodada), a manutenção das estruturas e as compras.",
    "Custos do clube (funcionários, viagens, concentração, departamento médico): de 10% a 20% das receitas de TV, patrocínio e bilheteria, mais nos clubes de torcida grande, que têm estrutura maior. Pagos a cada rodada.",
    "Manutenção das estruturas: centro de treinamento, estádio e categoria de base passam por manutenção a cada 3 temporadas, em rodízio (uma por temporada), paga no começo da temporada. Custa mais nos clubes grandes e 40% menos na Série B. As próximas aparecem na aba Mercado.",
    "Investimentos no clube (aba Mercado, Investir no clube): ampliar o estádio de 5.000 em 5.000 lugares, até 100.000 (R$ 2 mi por mil lugares, pronto no começo da próxima temporada; feito na pré-temporada, vale já para a rodada 1; cada mil lugares a mais custa R$ 80 mil por temporada, e a manutenção do estádio cresce com ele); categoria de base, 5 níveis (jovens com mais força e potencial, mais joias e, a partir do nível 3, um jovem a mais por ano); comissão técnica, 5 níveis (a cada nível, 4% menos cansaço no jogo, 6% menos desgaste em semana de dois jogos, 7% menos lesões e 6% menos tempo de recuperação). Cada nível custa mais e aumenta os custos do clube por temporada. Os clubes da IA com caixa sobrando também investem e fazem contratações de peso: um craque que entre no time titular, uma por janela.",
    "Os clubes da IA com muito caixa (mais de 1,5 temporada de receita) investem parte do excesso em obras e na base, e por isso o dinheiro não se acumula sem limite.",
    `Patrocínio: a cada temporada chegam quatro propostas, escolhidas na aba Mercado da pré-temporada até a rodada 1: sempre uma de valor fixo e mais três de tipos sorteados. Os tipos: meta no campeonato, bônus por vitória, por gol, por fase vencida na ${NOMES.copa}, pelo título, luvas pagas na assinatura ou contrato de duas temporadas com o valor travado.`,
    "O valor do patrocínio cresce com a força do time titular (força 70: uns R$ 6 mi; 80: uns R$ 15 mi; 87: perto de R$ 30 mi). As propostas com bônus têm uma parte fixa menor.",
    "O mercado de patrocínio sobe ou desce de um ano para o outro (até uns 20%), e as condições de cada proposta também mudam: o contrato mais vantajoso muda de temporada para temporada. Reforçar o time antes de assinar aumenta as ofertas. Sem escolha, fica a oferta de valor fixo.",
    "Bilheteria: o público acompanha o momento do time nos últimos 5 jogos. Quem briga pelo título, pelos 4 primeiros (na Série B, pelo acesso) ou contra o rebaixamento enche o estádio mesmo em má fase; quem não briga por mais nada perde público a partir da metade do campeonato. Clássicos, Copa e playoff atraem mais gente.",
    "O público varia bastante de jogo para jogo e cresce com adversário de torcida grande. Em clássico, o estádio lota quase sempre, em qualquer momento do time.",
    `Cada clube joga no seu estádio, ${NOMES.txt.estadios}. O público vem do tamanho da torcida e do momento, e o estádio limita: quem tem estádio pequeno e torcida grande lota e deixa renda de fora; quem tem estádio grande raramente enche.`,
    "Premiação do campeonato pela posição: na Série A, de R$ 36 mi (campeão) a R$ 7 mi (20º); na Série B, de R$ 10 mi a R$ 2 mi, mais R$ 10 mi para quem sobe.",
    `${NOMES.copa}: o prêmio depende da fase em que o time caiu (de R$ 0,5 mi na primeira fase a R$ 8 mi na semifinal); o vice leva R$ 25 mi e o campeão, R$ 40 mi.`,
    "Cada jogador tem salário (em R$ por mês) e contrato até o fim de uma temporada. Quando a temporada acaba, quem está com o contrato terminando e não renovou vira agente livre na hora, os do seu time também (o jogo avisa nas rodadas 30 e 36 e no resumo da temporada). Renovar (até 4 temporadas à frente) ou mudar o salário pode ser proposto a qualquer momento, na aba Mercado; depois da última rodada, a resposta sai na hora.",
    "Agentes livres são disputados: os clubes com necessidade (o jogador melhora o time ou cobre um setor com gente de menos) e dinheiro para o salário contratam os bons jogadores sem clube, cada vez mais rápido ao longo da pré-temporada. A temporada não começa com jogador bom sem clube se algum clube precisa dele e pode pagar. Uma proposta sua ainda sem resposta não segura o jogador: outro clube pode fechar antes.",
    "Toda negociação é por proposta: você envia, e a resposta chega no dia seguinte da pré-temporada (ou depois da rodada seguinte): aceita (negócio fechado), contraproposta (você pode aceitar na hora, fazer outra proposta ou desistir) ou recusa.",
    "Salário de mercado: depende da força e da idade. Os clubes de torcida grande (e os com muito caixa) pagam acima da média para segurar os seus, principalmente titulares e destaques; os pequenos pagam um pouco abaixo. Para tirar um jogador de um clube grande, o salário oferecido tem de superar o que ele já ganha.",
    "Na renovação o jogador pede perto do salário de mercado (destaques e titulares, um pouco mais); quem ganha acima dele aceita até uns 20% a menos. Quem ganha menos de 70% do mercado fica insatisfeito: cai um pouco de fase e recebe mais propostas.",
    "Tempo de jogo: entre 20 e 32 anos, quem jogou menos de 35% dos jogos do campeonato pede mais para renovar; quem jogou menos de 15% pode preferir sair e só renova por um salário bem maior. Reserva não pede para sair, mas renova com mais dificuldade.",
    "Categoria de base: a cada pré-temporada chegam de 2 a 4 jovens de 16 a 18 anos, alguns com potencial alto. Promova ao elenco (contrato de 3 temporadas, salário de jovem) ou libere; quem não subir até a pré-temporada seguinte vai embora.",
    "Empréstimos, só com a janela aberta e até o fim da temporada: ofereça um jogador seu, e até três clubes onde ele jogaria fazem propostas (que pagam o salário e às vezes uma taxa) para você escolher; ou peça emprestado um reserva de outro clube e pague o salário dele. Quem chegou ao clube pode sair por empréstimo em qualquer janela, inclusive na mesma; vendido, só a partir da janela seguinte. Titulares e destaques não são emprestados. Emprestado não pode ser vendido; dá para devolver (ou trazer de volta com a janela aberta) a qualquer momento.",
    "Janelas: a pré-temporada (10 dias, antes de cada temporada) e a janela do meio do ano, entre as rodadas 15 e 25. Só nelas dá para comprar e vender. Agentes livres (jogadores sem clube) podem ser contratados a qualquer momento, só pelo salário.",
    ...(PRE_TEMPORADA ? [`A carreira começa na pré-temporada de ${ANO0}, com a janela aberta: dá para reforçar o elenco antes da rodada 1. A tabela, a Copa e o calendário de ${ANO0} já estão sorteados.`] : []),
    "Comprar: você propõe o valor da transferência, o salário e a duração do contrato. O clube responde pelo valor: pede mais por titulares e o dobro pelos destaques (os 3 mais fortes do elenco); os negociáveis saem mais barato, e quem está com o caixa negativo vende por menos. O jogador responde pelo salário: clube maior, da Série A ou mais forte atrai e ele aceita menos. Na terceira tentativa sem acordo, o clube encerra a negociação naquela janela. Quando o clube e o jogador aceitam, a compra só acontece quando você confirma, na aba Mercado (o acordo vale até a resposta seguinte).",
    "Vender: liste o jogador como negociável (geralmente quem não vai ser aproveitado) e os clubes que precisam da posição e podem pagar fazem propostas, mais baixas que por quem não está à venda. Os outros também recebem propostas de vez em quando, acima do valor para convencer. Aceite, recuse ou peça mais: o clube responde no dia ou rodada seguinte, sobe até um teto que não mostra ou desiste. Se ele aceitar o que você pediu, a venda só acontece quando você confirma.",
    "As respostas das negociações aparecem na aba Mercado (marcada com um ponto quando há novidade), não na tela do fim do jogo.",
    "Os clubes da IA também têm negociáveis (quem sobra no elenco), que aparecem na busca. Quem trocou de clube só volta a ser negociado na temporada seguinte, e cada clube faz poucas contratações por janela: até 2 compras na pré-temporada (3 ou 4 para quem tem muito caixa) e 1 no meio do ano.",
    "Dispensar custa 3 meses de salário. O elenco vai até 45 jogadores, com pelo menos 2 goleiros, 6 defensores, 6 meio-campistas e 4 atacantes; quem estiver abaixo do mínimo quando a temporada começar completa com agentes livres.",
    "Com o caixa negativo não dá para comprar nem contratar: venda ou dispense para equilibrar."]],
  ["Diretoria", [
    `A cada temporada a diretoria define metas: no campeonato (pela força do elenco entre os da divisão: título, 6 primeiros, 12 primeiros, não cair ou, para os 3 mais fracos, não terminar entre os 2 últimos; na Série B, subir, 10 primeiros, não cair ou não terminar entre os 2 últimos), na ${NOMES.copa} (chegar às quartas ou às oitavas, para os mais fortes) e nas finanças (terminar com o caixa positivo).`,
    "A confiança da diretoria, de 0 a 100, aparece na aba Carreira. Sobe e desce a cada rodada com o resultado (contra o esperado pela força dos times e o mando), com a posição diante da meta (depois de 10 rodadas no cargo) e com o caixa negativo. Na Copa, cair antes da meta pesa e avançar anima.",
    "A partir da rodada 12, com a confiança abaixo de 12, você é demitido. No fim da temporada, cada meta cumprida ou não mexe na confiança (quanto mais longe da meta, pior): abaixo de 20, a diretoria não renova; acima de 75, com a meta do campeonato cumprida, clubes maiores podem fazer convites.",
    "Demitido, você escolhe entre os clubes que oferecem o cargo e continua no clube novo (no meio da temporada, a campanha segue a partir dali). Num convite, aceitar é opcional: você começa a pré-temporada no clube novo."]],
  ["Jogo salvo", [
    "O progresso é salvo sozinho durante o jogo.",
    "Em Carreira dá para salvar o jogo num arquivo e abri-lo em outro aparelho ou na versão sem internet."]]
];
