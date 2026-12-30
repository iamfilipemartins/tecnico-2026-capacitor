// Tela do jogo ao vivo (da aba Jogo, enquanto G.partida existe): o aviso, o card do narrador, a cena do lance, o placar (o
// do fim do jogo), o campinho ao vivo, a sua estratégia, a disputa de pênaltis, o relógio, os lances e as estatísticas do
// seu jogo, o painel de trocas, as escalações e os outros jogos da rodada minuto a minuto. Sem o seu time (fase da Copa, playoff da Série B), a lista de
// placares ao vivo. Os controles ficam na barra de baixo (Controles.tsx). Versão web: pAoVivo, atualizarVivo, pAssistir e
// assistirHTML em vivo.js
import {memo, useDeferredValue, useEffect, useRef} from "react";
import {AppState, StyleSheet, Text, View, type ViewInstance} from "react-native";
import {ESTADIOS, FINAL_COPA} from "@dados";
import {lanceNoCampinho} from "@jogo/cena3d/palco";
import {cartaoNarrador, casoNaTela, cenaNaTela, deixa, festa, parada, partidaNaTela, trocaNaTela} from "@jogo/motor/aovivo";
import {minhaPartida} from "@jogo/motor/engine/rodada";
import {placarDisputa} from "@jogo/motor/narrador";
import {nomeC} from "@jogo/motor/texto";
import type {Jogo, Partida} from "@jogo/motor/tipos";
import {Aviso, Placar, T} from "../../componentes";
import {useJogo, useVersao} from "../../jogo";
import {useRolagem} from "../../rolagem";
import {texto, useTinta} from "../../tema";
import {Bloco} from "../rodada/Bloco";
import {Escalacoes} from "../rodada/Escalacoes";
import {Estatisticas} from "../rodada/Estatisticas";
import {Eventos} from "../rodada/Eventos";
import {Resultados} from "../rodada/Resultados";
import {mil} from "../rodada/logica";
import {vv} from "./estado";
import {Disputa, EstVivo, Narrador, Relogio} from "./Pecas";
import {abrirNaTela, ajustaFundo, andando, iniciarRelogio, ouvir, rolarTrocas} from "./relogio";
import {PainelTrocas} from "./Trocas";
import {Replay} from "./Replay";
import {preparaPartida} from "./Replay3D";
import {Campinho, campinhoLigado} from "./Campinho";

export {BarraVivo} from "./Controles";

export function TelaAoVivo() {
  const G = useJogo()!;  // a casca só abre a tela com o jogo aberto e G.partida
  return minhaPartida(G) ? <JogoAoVivo G={G} P={minhaPartida(G)!} /> : <Assistir G={G} />;
}

/** o estádio e o público presente, embaixo das placas */
function Estadio({P}: {P: Partida}) {
  const t = useTinta();
  if (!P.pub) return null;
  return (
    <View style={estilos.estd}>
      <Text numberOfLines={1} style={[estilos.estdTxt, {color: t.muted, flexShrink: 1}]}>{P.neutro ? FINAL_COPA[0] : ESTADIOS[P.h]?.[0] || ""}</Text>
      <Text style={[estilos.estdTxt, {color: t.muted}]}><Text style={{fontFamily: texto(700), color: t.ink, fontVariant: ["tabular-nums"]}}>{mil(P.pub)}</Text> torcedores</Text>
    </View>
  );
}
/** o seu jogo, minuto a minuto */
function JogoAoVivo({G, P}: {G: Jogo; P: Partida}) {
  abrirNaTela(G);  // jogo reaberto: parado; com uma lesão esperando troca, no painel de trocas
  useEffect(() => preparaPartida(G, P), [G, P]);
  // o som: esta é a tela que se ouve, e a torcida acompanha cada mudança dela
  useEffect(() => { ouvir(true); return () => ouvir(false); }, []);
  useEffect(() => { ajustaFundo(); });
  const rol = useRolagem(), troca = useRef<ViewInstance>(null);
  const agora = performance.now(), comemora = festa(vv, agora), vemTroca = parada(vv, agora), naTroca = trocaNaTela(vv, agora), leva = deixa(vv, agora), caso = casoNaTela(vv, agora), lance = lanceNoCampinho(vv, agora), cena = cenaNaTela(vv, agora);
  // Pt: o jogo como a tela o conta. Durante a cena de um lance, é como estava antes dele, até a jogada se resolver
  const Pt = partidaNaTela(G, vv, agora) ?? P;
  const V = G.partida!, m = V.min, d = V.B.includes(P) ? "B" : "A", disp = P.penK != null && !!P.pen;
  // painel de trocas aberto pelo botão Trocas: a tela vai até ele
  useEffect(() => {
    if (!rolarTrocas.pedido || !vv.painel) return;
    rolarTrocas.pedido = false;
    requestAnimationFrame(() => rol.rolarAte(troca, "topo"));
  });
  // o rótulo do painel: competição e, na Copa, o agregado; no playoff, o agregado da volta; senão, a série; e o clássico
  const kpo = V.tipo === "playoff" && G.po ? G.po.conf.findIndex(x => x.includes(P.h)) : -1, hiPo = kpo >= 0 ? G.po!.conf[kpo][0] : null;
  const agPo = kpo >= 0 && G.po!.perna === 1 ? ` · agregado ${G.po!.ag[kpo][0] + (P.h === hiPo ? Pt.gh : Pt.ga)} × ${G.po!.ag[kpo][1] + (P.h === hiPo ? Pt.ga : Pt.gh)}` : "";
  const rot = `${V.rot}${V.tipo === "copa" ? (P.pi ? ` · agregado ${P.pi[0] + Pt.gh} × ${P.pi[1] + Pt.ga}` : "") : V.tipo === "playoff" ? agPo : ` · Série ${d}`}${P.cl ? ` · ${P.cl}` : ""}`;
  // o tempo e o minuto, à direita do rótulo do placar; na disputa, o placar das cobranças
  const np = disp ? placarDisputa(P) : null, st = np ? `pênaltis ${np.h} × ${np.a}` : m === 0 ? "vai começar" : vv.pausa === "intervalo" ? "intervalo" : vv.pausa ? "pausado" : m <= 45 ? "1º tempo" : "2º tempo";
  const estado = np || m === 0 ? st : `${st} · ${m}'`;
  return (
    <View style={estilos.tela}>
      {G.aviso ? <Aviso style={{marginTop: 16}}>{G.aviso}</Aviso> : null}
      <View style={estilos.sec}>
        <Narrador n={cartaoNarrador(G, vv, agora)} h={P.h} a={P.a} parado={vv.semReplay} />
        <Replay G={G} P={P} />
        <Placar testID="vivoBox" idMiolo="vivoPlacar" h={P.h} a={P.a} rot={rot} gh={Pt.gh} ga={Pt.ga} estado={estado} leitura={`${nomeC(P.h)} ${Pt.gh}, ${nomeC(P.a)} ${Pt.ga} · ${st}${disp ? "" : `, ${m} minutos`}`}>
            <Estadio P={P} />
            {campinhoLigado(G) ? <Campinho G={G} P={P} T={Pt} m={m} esconder={disp || (!!cena && !cena.trecho)} lance={lance} segura={!!vemTroca && !naTroca} rola={!!vemTroca || !!leva || !!caso || lance || (!vv.pausa && !comemora)} parada={naTroca} deixa={leva} caso={caso} agora={agora} /> : null}
            <EstVivo G={G} P={P} T={Pt} />
            {disp ? <Disputa P={P} /> : null}
            <Relogio m={m} />
            {Pt.ev.length ? <Eventos G={G} j={Pt} /> : <T v="peq" tam={15} muted style={estilos.nada}>Nada ainda.</T>}
            {m > 0 && Pt.st ? <Estatisticas j={Pt} vivo /> : null}
        </Placar>
        <View ref={troca} collapsable={false}>{vv.painel ? <PainelTrocas /> : null}</View>
      </View>
      <DeBaixo G={G} P={P} />
    </View>
  );
}

// as escalações e os outros jogos, embaixo do placar: a cada minuto, são redesenhados depois dele e aos pedaços, para o campinho não
// esperar por eles (vez: a mudança do jogo que elas mostram)
const DeBaixo = ({G, P}: {G: Jogo; P: Partida}) => <Blocos G={G} P={P} vez={useDeferredValue(useVersao())} />;
const Blocos = memo(function Blocos({G, P}: {G: Jogo; P: Partida; vez: number}) {
  const V = G.partida; if (!V) return null;  // o apito final chegou antes deste desenho
  const m = V.min, d = V.B.includes(P) ? "B" : "A", Pt = partidaNaTela(G, vv, performance.now()) ?? P;
  return (
    <>
      <Bloco titulo="Escalações"><Escalacoes G={G} j={Pt} /></Bloco>
      {(d === "A" ? ["A", "B"] as const : ["B", "A"] as const).filter(x => V[x].length > (x === d ? 1 : 0)).map(x => (
        <Bloco key={x} titulo={V.tipo === "copa" ? `Outros jogos da Copa · ${m}'` : `${x === d ? "Outros jogos" : "Jogos"} da Série ${x} · ${m}'`}>
          <Resultados jogos={V[x].filter(y => y !== P)} clube={G.clube} agora={m} testID={`vivo${x}`} />
        </Bloco>
      ))}
    </>
  );
});

/** jogos sem o seu time (fase da Copa ou playoff da Série B): a lista de placares ao vivo. Ao abrir (ou ao voltar do segundo
 *  plano), o relógio anda sozinho */
function Assistir({G}: {G: Jogo}) {
  const t = useTinta();
  useEffect(() => { if ((vv.pausa || !andando()) && AppState.currentState === "active") iniciarRelogio(); });
  const V = G.partida!, m = V.min, forte = {fontFamily: texto(700), color: t.ink};
  const estado = m === 0 ? "vai começar" : m >= 90 ? "fim" : <><Text style={forte}>{m}'</Text> · ao vivo</>;
  const titulo = (rot: string) => <Text accessibilityRole="header" style={[estilos.asst, {color: t.muted}]}>{rot} · {estado}</Text>;
  const nota = (s: string, k?: number) => <T key={k} v="mini" tam={13} muted style={estilos.asstN}>{s}</T>;
  let corpo;
  if (V.tipo === "copa") {
    // Copa sem o seu time: os jogos da fase (empate vai para os pênaltis no fim)
    corpo = <>
      {titulo(V.rot)}
      <Resultados jogos={V.A} clube={G.clube} agora={m} testID="vivoJogos" />
      {m >= 90 ? null : nota(V.A[0]?.p0 ? "Jogo de ida: ninguém é eliminado hoje, a vaga se decide na volta." : V.A[0]?.pi ? "Embaixo de cada placar, o agregado. Empate no agregado vai para os pênaltis." : "Empate no fim vai para os pênaltis.")}
    </>;
  } else {
    // playoff da Série B: na volta, o agregado de cada confronto
    const po = G.po!, perna = po.perna === 0 ? "ida" : "volta";
    const agr = perna === "volta" ? V.B.map((P, i) => {
      const k = po.conf.findIndex(x => x.includes(P.h)), [hi, lo] = po.conf[k];
      const aH = po.ag[k][0] + (P.h === hi ? P.gh : P.ga), aL = po.ag[k][1] + (P.h === hi ? P.ga : P.gh);
      return nota(`No agregado: ${nomeC(hi)} ${aH} × ${aL} ${nomeC(lo)}${aH === aL ? ` · empate classifica o ${nomeC(hi)}, mais bem colocado` : ""}`, i);
    }) : null;
    corpo = <>{titulo(`Playoff da Série B · ${perna}`)}<Resultados jogos={V.B} clube={G.clube} agora={m} testID="vivoJogos" />{agr}</>;
  }
  return (
    <View style={estilos.tela}>
      {G.aviso ? <Aviso style={{marginTop: 16}}>{G.aviso}</Aviso> : null}
      <View style={estilos.sec}>
        <Relogio m={m} grama />
        {corpo}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  // a casca tem 16 em cima; a versão web, 4: cada bloco usa a margem dela
  tela: {marginTop: -12},
  sec: {marginTop: 26},
  estd: {flexDirection: "row", justifyContent: "space-between", gap: 10, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 2},
  estdTxt: {fontFamily: texto(400), fontSize: 12.5, lineHeight: 16},
  nada: {paddingVertical: 10, paddingHorizontal: 14},
  asst: {marginTop: 14, marginHorizontal: 4, marginBottom: 8, fontFamily: texto(600), fontSize: 15, lineHeight: 20},
  asstN: {marginTop: 8, marginHorizontal: 4}
});
