// Campinho ao vivo no app: o campo inteiro, deitado, logo abaixo do estádio no placar, com os 22 nas camisas da partida e a
// bola. Onde cada um está vem do motor (@jogo/motor/campo, quadroDoCampo: a posse, a pressão, a estratégia, os lances do
// minuto e a saída de bola); aqui só se desenha. O mandante começa à esquerda, e os times trocam de lado no intervalo. Cada jogada dura
// LANCE minutos do relógio: a cada jogada nova, os jogadores deslizam até o lugar novo e a bola vai até o pé de quem a
// recebe, nesse mesmo tempo (no driver nativo). Em 4x e com movimento reduzido, eles pulam de um quadro para o outro.
// Onde há 3D, a cena é a de Campo3D.tsx, e este desenho fica para quem não consegue. Numa substituição, o jogo para, uma
// tarja diz quem entra e quem sai, e um toque pula. Num cartão ou numa lesão, a falta acontece, o jogo para, a tarja diz de quem é, e um
// toque pula. Em 3D, os gols e as grandes chances acontecem nele mesmo, e um toque leva à etapa seguinte. Visto de cima, eles têm uma cena à
// parte: antes dela, a bola vai até quem a começa (a deixa), a bola parada é avisada, e um toque abre a cena já. Versão web: campinho.js e .cpv, .cptr e .cpav em 07-jogo.css
import {memo, useEffect, useMemo, useRef, useState, type ReactNode} from "react";
import {Animated, Easing, Platform, Pressable, StyleSheet, Text, View} from "react-native";
import Svg, {Circle, Path, Rect} from "react-native-svg";
import {REPLAY_GOL} from "@jogo/motor/data/base";
import {CAMPINHO, CASO_DE_CIMA, COBRA_DE_CIMA, LANCE, SAI_DE_CIMA, avisoDaDeixa, comoSeVe, quadrosDaDeixa, quadroDepois, quadroDaCobranca, quadroDoExpulso, quadroDoCampo, quadroNoCaso, type NoCampo, type QuadroCampo} from "@jogo/motor/campo";
import {MARCA as APITO, doCaso} from "@jogo/cena3d/trilha";
import {COBRANCAS, EXPULSO, foiFalta, msPorMinuto, nomeDoCaso, ritmoDoCampo, type Caso, type Deixa, type Parada} from "@jogo/motor/aovivo";
import {camisaNaCena} from "@jogo/motor/camisa";
import {nomeCurto} from "@jogo/motor/consultas";
import {coresDaCena, type BolaParada} from "@jogo/motor/replay";
import type {Id, Jogo, Lado, Partida} from "@jogo/motor/tipos";
import {CamisaDe} from "../../componentes";
import {texto, titulo} from "../../tema";
import {vv} from "./estado";
import {Quadro3DCampo} from "./Campo3D";
import {BolaDesenho, TRACO} from "./Replay";
import {tem3D} from "./Replay3D";
import {PARADAS, avisoDaParada} from "@jogo/motor/rotulos";
import {casoCobrou, casoHouve, casoSaiu, largaLance, mudaPerigo, pulaLance, pularCaso, pularTroca, somDoJogo} from "./relogio";

const {larg: W, alt: H} = CAMPINHO, MOLDURA = 3, LW = W + 2 * MOLDURA, LH = H + 2 * MOLDURA, ESCALA = 0.62, nativo = Platform.OS !== "web";
/** o campinho aparece na versão com replay, se o técnico não o desligou */
export const campinhoLigado = (G: Jogo) => REPLAY_GOL && !G.semCampo;

// as linhas do campo (medidas de um campo de 105 × 68, na escala do desenho: 100 × 64)
const LINHAS = (() => {
  const {area: [ax, ay], pequena: [px, py], gol, raio} = CAMPINHO, m = H / 2;
  const lado = (inv: boolean) => {
    const X = (v: number) => inv ? W - v : v, s = inv ? -1 : 1;
    return `M${X(0)} ${m - ay / 2}H${X(ax)}V${m + ay / 2}H${X(0)}M${X(0)} ${m - py / 2}H${X(px)}V${m + py / 2}H${X(0)}` +
      `M${X(ax)} ${m - 7.3}A${raio} ${raio} 0 0 ${inv ? 0 : 1} ${X(ax)} ${m + 7.3}` +
      `M${X(0)} ${m - gol / 2}H${X(0) - s * 1.8}V${m + gol / 2}H${X(0)}`;
  };
  return `M0 0H${W}V${H}H0ZM${W / 2} 0V${H}${lado(false)}${lado(true)}`;
})();
/** o gramado: as faixas, as linhas, o círculo central e as marcas do meio e dos pênaltis */
const Gramado = memo(function Gramado({larg}: {larg: number}) {
  const m = H / 2;
  return (
    <Svg width={larg} height={larg * LH / LW} viewBox={`${-MOLDURA} ${-MOLDURA} ${LW} ${LH}`} accessible={false}>
      <Rect x={-MOLDURA} y={-MOLDURA} width={LW} height={LH} rx={2} fill="#2f7a3d" />
      {Array.from({length: 5}, (_, k) => <Rect key={k} x={k * 20 + 10} y={0} width={10} height={H} fill="rgba(255,255,255,.035)" />)}
      <Path d={LINHAS} fill="none" stroke="rgba(255,255,255,.6)" strokeWidth={0.35} />
      <Circle cx={W / 2} cy={m} r={CAMPINHO.raio} fill="none" stroke="rgba(255,255,255,.6)" strokeWidth={0.35} />
      {[W / 2, CAMPINHO.marca, W - CAMPINHO.marca].map(x => <Circle key={x} cx={x} cy={m} r={0.45} fill="rgba(255,255,255,.7)" />)}
    </Svg>
  );
});

// as marcas dos lances dos últimos minutos, sobre a cabeça do jogador (no desenho: x em torno de 0, y de -5,2 a -2,2)
const MARCA: Record<NonNullable<NoCampo["marca"]>, ReactNode> = {
  am: <Rect x={-0.75} y={-4.6} width={1.5} height={2.1} rx={0.2} fill="#f2c94c" stroke="rgba(0,0,0,.33)" strokeWidth={0.15} />,
  vm: <Rect x={-0.75} y={-4.6} width={1.5} height={2.1} rx={0.2} fill="#e03b3b" stroke="rgba(0,0,0,.33)" strokeWidth={0.15} />,
  les: <Path d="M-.35-4.8h.7v.75h.75v.7h-.75v.75h-.7v-.75h-.75v-.7h.75Z" fill="#e03b3b" stroke="#fff" strokeWidth={0.18} />,
  ent: <Path d="M0-5 1-3.5H-1Z" fill="#5fd38a" stroke="rgba(0,0,0,.33)" strokeWidth={0.15} />
};

type Cores = ReturnType<typeof coresDaCena>;
interface Pos {x: Animated.Value; y: Animated.Value}
/** um jogador: a camisa (do goleiro, ou do time, com o desenho da camisa 1), o número, a marca do lance e, com a bola, o
 *  nome. Fica em (0, 0) e anda pelas transformações */
const Jogador = memo(function Jogador({G, j, pos, cores, u, nome}: {G: Jogo; j: NoCampo; pos: Pos; cores: Record<Lado, Cores>; u: number; nome: string}) {
  const gk = j.s === "G", c = gk ? cores[j.l === "h" ? "a" : "h"] : cores.h, tam = 7.4 * ESCALA * u;
  return (
    <Animated.View style={[estilos.no, {opacity: j.marca === "vm" ? 0.55 : 1, transform: [{translateX: pos.x}, {translateY: pos.y}]}]}>
      <View style={{position: "absolute", left: -tam / 2, top: -4 * ESCALA * u, width: tam, height: tam}}>
        <CamisaDe c={camisaNaCena(c, gk ? "gol" : j.l === "h" ? "at" : "def")} tam={tam} contorno={TRACO} numero={G.P[j.id]?.cam} />
      </View>
      {j.marca ? (
        <View style={{position: "absolute", left: -1.5 * u, top: -5.2 * u}}>
          <Svg width={3 * u} height={3 * u} viewBox="-1.5 -5.2 3 3" accessible={false}>{MARCA[j.marca]}</Svg>
        </View>
      ) : null}
      {nome ? (
        <View style={{position: "absolute", left: -12 * u, width: 24 * u, top: 2 * u, alignItems: "center"}}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1} style={[estilos.nome, {fontSize: 2.6 * u, lineHeight: 3.1 * u}]}>{nome}</Text>
        </View>
      ) : null}
    </Animated.View>
  );
});

/** a tarja da substituição: o nome de quem entra e o de quem sai, uma linha para cada troca, com a cor do time. E a de um cartão ou
 *  de uma lesão (caso): o que foi e com quem. alto: em cima, para não cobrir quem está embaixo */
const Tarja = memo(function Tarja({G, P, duplas = [], caso, alto}: {G: Jogo; P: Partida; duplas?: Parada["duplas"]; caso?: Caso; alto?: boolean}) {
  const [sobe] = useState(() => new Animated.Value(0)), cores = coresDaCena(P, "h"), varias = duplas.length > 1, cor = (l: Lado) => ({borderLeftColor: (l === "h" ? cores.at : cores.def)[0]});
  useEffect(() => { Animated.timing(sobe, {toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: nativo}).start(); }, [sobe]);
  const quem = (id: Id, sinal: ReactNode) => (
    <View style={estilos.quem}>
      {sinal}
      {G.P[id].cam ? <Text maxFontSizeMultiplier={1} style={estilos.cam}>{G.P[id].cam}</Text> : null}
      <Text numberOfLines={1} maxFontSizeMultiplier={1} style={estilos.quemNome}>{nomeCurto(G.P[id].n)}</Text>
    </View>
  ), seta = (s: string, color: string) => <Text maxFontSizeMultiplier={1} style={[estilos.seta, {color}]}>{s}</Text>;
  return (
    <Animated.View testID={caso ? "tarjaCaso" : "tarjaTroca"} style={[estilos.tarja, alto && {top: 8, bottom: "auto"}, {opacity: sobe, transform: [{translateY: sobe.interpolate({inputRange: [0, 1], outputRange: [12, 0]})}]}]}>
      <View style={[estilos.tarjaTopo, varias && {paddingTop: 3, paddingBottom: 2}]}>
        <Text maxFontSizeMultiplier={1} style={estilos.tarjaTit}>{caso ? nomeDoCaso(caso).toUpperCase() : varias ? "SUBSTITUIÇÕES" : "SUBSTITUIÇÃO"}</Text>
        <Text maxFontSizeMultiplier={1} style={estilos.tarjaDica}>toque para pular</Text>
      </View>
      {duplas.map(d => <View key={d.entra.id} style={[estilos.linha, varias && {paddingVertical: 2}, cor(d.l)]}>{quem(d.entra.id, seta("▲", "#54f080"))}{quem(d.sai.id, seta("▼", "#ff6a5c"))}</View>)}
      {caso ? <View style={[estilos.linha, cor(caso.l)]}>{quem(caso.id, caso.tipo === "les" ? seta("✚", "#ff6a5c") : <View style={[estilos.cartao, {backgroundColor: caso.tipo === "am" ? "#f2c94c" : "#e03b3b"}]} />)}</View> : null}
    </Animated.View>
  );
});

/** a bola parada que vem aí, antes da cena dela. baixo: embaixo, para não cobrir quem está em cima */
function Aviso({txt, baixo}: {txt: string; baixo?: boolean}) {
  const [sobe] = useState(() => new Animated.Value(0));
  useEffect(() => { Animated.timing(sobe, {toValue: 1, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: nativo}).start(); }, [sobe]);
  return <Animated.View testID="avisoParada" style={[estilos.aviso, baixo && {top: "auto", bottom: 10}, {opacity: sobe, transform: [{translateY: sobe.interpolate({inputRange: [0, 1], outputRange: [12, 0]})}]}]}><Text maxFontSizeMultiplier={1} style={estilos.avisoTxt}>{txt}</Text></Animated.View>;
}
/** T: a partida como a tela a conta (até a cena de um lance se resolver, ainda sem ele); rola: o jogo está andando; parada: a
 *  substituição que está na tela (a do motor), ou null; segura: há uma a caminho, que a transição ainda não abriu; lance: um gol ou uma
 *  chance está acontecendo no próprio campinho, ou o replay dele; deixa: a bola vai até o começo da cena de um lance (a do motor), ou null; caso: o cartão ou a lesão
 *  em curso, ou null; agora: a hora deste desenho */
interface PropsCampinho {G: Jogo; P: Partida; T: Partida; m: number; esconder: boolean; rola: boolean; parada: Parada | null; segura: boolean; lance: boolean; deixa: Deixa | null; caso: Caso | null; agora: number}
/** o cartão já foi mostrado, e o expulso está deixando o campo */
const saindo = (c: Caso | null, agora: number) => !!c && c.cobra == null && c.sai != null && (!!c.saiu || agora >= c.sai);
interface PropsCampo extends PropsCampinho {aoAvisar: (d: Deixa, qual: BolaParada) => void}
let falhou = false;  // o campinho em 3D não deu neste aparelho
/** visto de cima, com quem levou o cartão embaixo: a tarja dele vai para o alto (e fica até a cobrança) */
const noAlto = ({G, T, m, caso}: PropsCampinho) => !!caso && (!tem3D() || falhou) && caso.sai == null && comoSeVe(quadroNoCaso(G, T, m, caso)).jog.some(j => j.id === caso.id && j.y > 40);
/** o campinho no minuto m, com a tarja da substituição ou o aviso da bola parada por cima (o toque pula o resto da substituição,
 *  do cartão ou da lesão, ou leva o lance à etapa seguinte) */
export function Campinho(p: PropsCampinho) {
  const troca = p.esconder ? null : p.parada, deixa = p.esconder ? null : p.deixa, caso = p.esconder ? null : p.caso, [aviso, setAviso] = useState<{d: Deixa; qual: BolaParada} | null>(null), [aoAvisar] = useState(() => (d: Deixa, qual: BolaParada) => setAviso({d, qual}));
  return (
    <View>
      <Campo {...p} aoAvisar={aoAvisar} />
      {troca ? <Pressable testID="pularTroca" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={pularTroca} style={estilos.sobre}><Tarja key={troca.t0} G={p.G} P={p.P} duplas={troca.duplas} /></Pressable>
        : caso ? (
          <Pressable testID="pularCaso" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={pularCaso} style={estilos.sobre}>
            {foiFalta(caso) && p.agora >= caso.falta && p.agora < caso.cartao ? <Aviso key={caso.t0} txt={PARADAS.fal} /> : null}
            {caso.cobra != null && caso.volta ? <Aviso key={"b" + caso.t0} txt={COBRANCAS[caso.volta]} baixo={noAlto(p)} /> : null}
            {saindo(caso, p.agora) ? <Aviso key={"s" + caso.t0} txt={EXPULSO} baixo={!tem3D() || falhou} /> : null}
            {p.agora >= caso.cartao && !saindo(caso, p.agora) && (caso.cobra == null || caso.sai == null) ? <Tarja key={"c" + caso.t0} G={p.G} P={p.P} caso={caso} alto={noAlto(p)} /> : null}
          </Pressable>)
        : (deixa || p.lance) && !p.esconder ? <Pressable testID="pulaLance" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={pulaLance} style={estilos.sobre}>{deixa && aviso?.d === deixa ? <Aviso txt={avisoDaParada(p.G, deixa.inicio) ?? PARADAS[aviso.qual]} /> : null}</Pressable> : null}
    </View>
  );
}
// em 3D, ou visto de cima quando o aparelho não consegue
function Campo(p: PropsCampo) {
  const [em3D, setEm3D] = useState(() => tem3D() && !falhou), [larg, setLarg] = useState(0);
  if (!em3D) return <CampinhoDeCima G={p.G} P={p.P} T={p.T} m={p.m} esconder={p.esconder} parada={p.parada} deixa={p.deixa} caso={p.caso} cobra={p.caso?.cobra ?? null} indo={saindo(p.caso, p.agora)} aoAvisar={p.aoAvisar} />;
  // escondido, sai do caminho sem se desmontar: a cena e o contexto continuam prontos para a volta
  return (
    <View testID="vivoCampo" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none"
      onLayout={ev => { const w = Math.round(ev.nativeEvent.layout.width); if (w && !p.esconder && w !== larg) setLarg(w); }}
      style={[estilos.campo, {aspectRatio: LW / LH}, p.esconder && {position: "absolute", left: 0, top: 0, width: larg || 1, opacity: 0}]}>
      {larg ? <Quadro3DCampo key={larg} {...p} larg={larg} alt={larg * LH / LW} aoFalhar={() => { falhou = true; setEm3D(false); largaLance(); }} /> : null}
    </View>
  );
}
const TOQUE = [{som: "toque", vol: 0.2}] as const;
/** o campo visto de cima (escondido na cena de um lance e na disputa de pênaltis, sem perder onde cada um estava) */
const CampinhoDeCima = memo(function CampinhoDeCima({G, P, T, m, esconder, parada, deixa, caso, cobra, indo, aoAvisar}: Omit<PropsCampo, "rola" | "agora" | "segura" | "lance"> & {/** quando a cobrança começou (null: ainda não) */ cobra: number | null; /** o expulso está deixando o campo */ indo: boolean}) {
  const [larg, setLarg] = useState(0), u = larg / LW;
  // o que já está desenhado: o minuto, a jogada, a escala, se ficou escondido desde então, a posição de cada um e da bola
  const s = useRef({m: -1, lance: "", u: 0, escondido: false, jog: new Map<Id, Pos>(), bola: {x: new Animated.Value(0), y: new Animated.Value(0)}, virado: false, anim: null as Animated.CompositeAnimation | null, parada: null as Parada | null, deixa: null as Deixa | null, caso: null as Caso | null, cobra: null as number | null, indo: false, etapa: 0}).current;
  // numa substituição, o quadro do mesmo minuto muda (quem entrou no lugar de quem saiu); na deixa, a bola vai até o começo da cena;
  // e, na volta de uma cena, ela está com quem a cena mostrou
  // numa deixa em etapas (antes de um escanteio, de um lateral ou de um pênalti), cada uma começa quando a anterior acaba
  const [feita, setFeita] = useState<{d: Deixa; n: number} | null>(null), etapa = deixa && feita?.d === deixa ? feita.n : 0, etapas = useMemo(() => deixa ? quadrosDaDeixa(quadroDoCampo(G, T, m), deixa.inicio) : null, [G, T, m, deixa]);
  useEffect(() => { if (!deixa || !etapas || etapas.length <= etapa + 1) return; const k = setTimeout(() => setFeita({d: deixa, n: etapa + 1}), deixa.dur * etapas[etapa].parte); return () => clearTimeout(k); }, [deixa, etapas, etapa]);
  const q = useMemo(() => comoSeVe(etapas ? etapas[etapa].q : caso ? cobra != null ? quadroDaCobranca(quadroNoCaso(G, T, m, caso), caso) : indo ? quadroDoExpulso(quadroNoCaso(G, T, m, caso), caso) : quadroNoCaso(G, T, m, caso) : s.escondido && !esconder ? quadroDepois(G, T, m) : quadroDoCampo(G, T, m)), [G, T, m, parada, etapas, etapa, caso, cobra, indo, esconder]);  // eslint-disable-line react-hooks/exhaustive-deps
  const cores = useMemo(() => ({h: coresDaCena(P, "h"), a: coresDaCena(P, "a")}), [P]);
  const px = (x: number) => (x + MOLDURA) * u;
  // quem chegou agora já aparece no lugar dele; numa substituição, vem da lateral
  const pos = (j: NoCampo) => { let e = s.jog.get(j.id); if (!e) { const v = !!parada?.duplas.some(d => d.entra.id === j.id); e = {x: new Animated.Value(px(v ? 52 : j.x)), y: new Animated.Value(px(v ? -8 : j.y))}; s.jog.set(j.id, e); } return e; };
  // quem sai continua na tela enquanto a substituição dura
  const saem = (parada?.duplas ?? []).filter(d => s.jog.has(d.sai.id) && !q.jog.some(j => j.id === d.sai.id)).map(({l, sai}): NoCampo => ({id: sai.id, l, s: sai.gol ? "G" : G.P[sai.id].s, x: 0, y: 0}));
  useEffect(() => {
    if (!larg) return;
    if (esconder) { s.escondido = true; return; }
    const troca = parada && parada !== s.parada ? parada : null; s.parada = parada;
    const leva = deixa && (deixa !== s.deixa || etapa !== s.etapa) ? deixa : null; s.deixa = deixa; s.etapa = etapa;
    const novoCaso = caso && caso !== s.caso, bate = cobra != null && cobra !== s.cobra, sai = indo && !s.indo; s.caso = caso; s.cobra = cobra; s.indo = indo; if (!troca && !leva && !novoCaso && !bate && !sai && s.m === m && s.u === u && !s.escondido) return;
    // leva todos (e a bola) para o quadro q, no tempo dado (0: na hora)
    const aplicar = (q: QuadroCampo, ms: number) => {
      s.anim?.stop(); s.anim = null;
      const vai: Animated.CompositeAnimation[] = [], ir = (v: Animated.Value, para: number, e = Easing.linear) => {
        if (ms) vai.push(Animated.timing(v, {toValue: para, duration: ms, easing: e, useNativeDriver: nativo})); else v.setValue(para);
      };
      for (const j of q.jog) { const e = pos(j); ir(e.x, px(j.x)); ir(e.y, px(j.y)); }
      // a bola sai do pé, corre e chega macio no pé de quem recebe
      ir(s.bola.x, px(q.bola.x), Easing.inOut(Easing.ease)); ir(s.bola.y, px(q.bola.y), Easing.inOut(Easing.ease));
      if (vai.length) { s.anim = Animated.parallel(vai); s.anim.start(); }
      s.lance = q.lance;
    };
    // o deslize dura a jogada inteira; parado em 4x, com movimento reduzido, no primeiro quadro e quando a tela muda de tamanho
    // (no intervalo, os times trocam de lado: ninguém atravessa o campo)
    const virou = !!q.virado !== s.virado; s.virado = !!q.virado; const parado = virou || s.m < 0 || s.u !== u || (G.vel || 1) >= 4 || !!vv.semReplay, ms = LANCE * msPorMinuto(G);
    // a jogada que sai do meio depois de uma saída de bola começa na saída, mesmo se ela não chegou a ser desenhada (o
    // relógio andou logo depois da cena do gol, com o campinho escondido): a saída aparece na hora e a bola sai dela
    const k = q.lance[0] === "p" ? +q.lance.slice(1) - 1 : -1;
    if (leva) aplicar(q, etapa ? leva.dur * etapas![etapa].parte : Math.max(200, leva.dur * etapas![0].parte - (performance.now() - leva.t0)));
    // um cartão ou uma lesão: os dois e a bola se encontram, e é aí que o jogo para
    // depois do cartão, o expulso vai até a lateral, e cada um, para o lugar dele na cobrança
    else if (caso) { if (novoCaso || bate || sai || s.lance !== q.lance || s.u !== u) aplicar(q, sai ? SAI_DE_CIMA * 0.9 / ritmoDoCampo(G) : bate ? COBRA_DE_CIMA * 0.6 / ritmoDoCampo(G) : novoCaso ? CASO_DE_CIMA / ritmoDoCampo(G) : 0); }
    else if (!parado && k >= 0 && s.lance !== q.lance && s.lance !== `s${k}`) { aplicar(comoSeVe(quadroDoCampo(G, P, k)), 0); aplicar(q, ms); somDoJogo(TOQUE); }
    // numa jogada nova, cada um vai para o lugar novo; depois de escondido, já aparece nele
    else if (s.lance !== q.lance || s.u !== u) { if (s.lance !== q.lance && !parado && !s.escondido) somDoJogo(TOQUE); aplicar(q, parado || s.escondido ? 0 : ms); }  // a bola sai do pé de alguém
    mudaPerigo(q.ataque);
    s.m = m; s.u = u; s.escondido = false;
    // a substituição: quem entra corre da lateral até o lugar, e quem sai vai embora por ela
    if (troca) for (const {entra, sai} of troca.duplas) {
      const e = s.jog.get(entra.id), j = q.jog.find(j => j.id === entra.id), f = s.jog.get(sai.id), vai = (v: Animated.Value, para: number, ms: number) => Animated.timing(v, {toValue: px(para), duration: ms, easing: Easing.inOut(Easing.ease), useNativeDriver: nativo}).start();
      if (e && j) { vai(e.x, j.x, 1500); vai(e.y, j.y, 1500); }
      if (f) { vai(f.x, 48, 1300); vai(f.y, -8, 1300); }
    }
    // quem saiu de campo sai também daqui
    const em = new Set([...q.jog.map(j => j.id), ...(parada?.duplas ?? []).map(d => d.sai.id)]); for (const id of [...s.jog.keys()]) if (!em.has(id)) s.jog.delete(id);
  });
  useEffect(() => () => { s.anim?.stop(); mudaPerigo(false); }, [s]);
  // a bola parada que vem aí é avisada quando a bola está chegando (ou já saiu)
  useEffect(() => { const qual = deixa?.inicio.parada; if (!deixa || !qual) return; const k = setTimeout(() => { aoAvisar(deixa, qual); if (qual === "fal" || qual === "pen") somDoJogo(APITO); }, deixa.dur * avisoDaDeixa(deixa.inicio)); return () => clearTimeout(k); }, [deixa, aoAvisar]);
  useEffect(() => { if (!caso || !larg) return; const k = setTimeout(() => { somDoJogo(doCaso(caso)); casoHouve(); }, Math.max(0, CASO_DE_CIMA / ritmoDoCampo(G) - (performance.now() - caso.t0))); return () => clearTimeout(k); }, [G, caso, !larg]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!indo || caso?.sai == null || !larg) return; const k = setTimeout(casoSaiu, Math.max(0, SAI_DE_CIMA / ritmoDoCampo(G) - (performance.now() - caso.sai))); return () => clearTimeout(k); }, [G, indo, !larg]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cobra == null || !larg) return; const k = setTimeout(() => { somDoJogo([{som: "toque", vol: 0.3}]); casoCobrou(); }, Math.max(0, COBRA_DE_CIMA / ritmoDoCampo(G) - (performance.now() - cobra))); return () => clearTimeout(k); }, [G, cobra, !larg]);  // eslint-disable-line react-hooks/exhaustive-deps
  const bola = 1.9 * u;
  return (
    <View testID="vivoCampo" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      onLayout={ev => { const w = Math.round(ev.nativeEvent.layout.width); if (w && w !== larg) setLarg(w); }}
      style={[estilos.campo, esconder && {display: "none"}, {aspectRatio: LW / LH}]}>
      {larg ? <>
        <Gramado larg={larg} />
        {saem.map(j => <Jogador key={"s" + j.id} G={G} j={j} pos={s.jog.get(j.id)!} cores={cores} u={u} nome="" />)}
        {q.jog.map(j => <Jogador key={j.id} G={G} j={j} pos={pos(j)} cores={cores} u={u} nome={q.bola.dono === j.id ? nomeCurto(G.P[j.id].n) : ""} />)}
        <Animated.View style={[estilos.no, {transform: [{translateX: s.bola.x}, {translateY: s.bola.y}]}]}>
          <View style={[estilos.bola, {left: -bola / 2, top: -bola / 2, width: bola, height: bola, borderRadius: bola / 2}]}><BolaDesenho tam={bola} /></View>
        </Animated.View>
      </> : null}
    </View>
  );
});

const estilos = StyleSheet.create({
  campo: {marginTop: 10, marginHorizontal: 10, marginBottom: 2, borderRadius: 14, overflow: "hidden", backgroundColor: "#0f3b25"},
  // a área do campo, sem as margens dele
  sobre: {position: "absolute", left: 10, right: 10, top: 10, bottom: 2},
  tarja: {position: "absolute", left: 8, right: 8, bottom: 8, borderRadius: 10, overflow: "hidden", backgroundColor: "rgba(9,22,16,.9)"},
  tarjaTopo: {flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 10, paddingTop: 5, paddingBottom: 4},
  tarjaTit: {fontFamily: titulo(700), fontSize: 12, lineHeight: 14, letterSpacing: 0.7, color: "#cfe3d6"},
  tarjaDica: {fontFamily: texto(500), fontSize: 11, lineHeight: 14, color: "#9db5a6"},
  linha: {flexDirection: "row", gap: 8, paddingVertical: 5, paddingHorizontal: 10, borderLeftWidth: 5, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,.1)"},
  aviso: {position: "absolute", top: 10, alignSelf: "center", paddingHorizontal: 14, paddingTop: 5, paddingBottom: 4, borderRadius: 99, backgroundColor: "rgba(9,22,16,.88)"},
  avisoTxt: {fontFamily: titulo(700), fontSize: 17, lineHeight: 20, letterSpacing: 0.5, color: "#fff"},
  quem: {flex: 1, flexDirection: "row", alignItems: "center", gap: 6, minWidth: 0},
  seta: {fontSize: 11, lineHeight: 15},
  cartao: {width: 10, height: 14, borderRadius: 2},
  cam: {fontFamily: texto(600), fontSize: 12, lineHeight: 16, color: "#b9cabf", fontVariant: ["tabular-nums"]},
  quemNome: {flexShrink: 1, fontFamily: titulo(700), fontSize: 15, lineHeight: 18, letterSpacing: 0.3, color: "#fff"},
  no: {position: "absolute", left: 0, top: 0, width: 0, height: 0, overflow: "visible"},
  nome: {textAlign: "center", fontFamily: titulo(700), letterSpacing: 0.1, color: "#fff", textShadowColor: "rgba(0,0,0,.8)", textShadowOffset: {width: 0, height: 0}, textShadowRadius: 2},
  bola: {position: "absolute", backgroundColor: "#fff", shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 1, shadowOffset: {width: 0, height: 0.5}, elevation: 1}
});
