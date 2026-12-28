// Campinho ao vivo no app: o campo inteiro, deitado, logo abaixo do estádio no placar, com os 22 nas camisas da partida e a
// bola. Onde cada um está vem do motor (@jogo/motor/campo, quadroDoCampo: a posse, a pressão, a estratégia, os lances do
// minuto e a saída de bola); aqui só se desenha. O mandante fica sempre à esquerda e o visitante à direita. Cada jogada dura
// LANCE minutos do relógio: a cada jogada nova, os jogadores deslizam até o lugar novo e a bola vai até o pé de quem a
// recebe, nesse mesmo tempo (no driver nativo). Em 4x e com movimento reduzido, eles pulam de um quadro para o outro.
// Onde há 3D, a cena é a de Campo3D.tsx, e este desenho fica para quem não consegue. Versão web: campinho.js e .cpv em
// 07-jogo.css
import {memo, useEffect, useMemo, useRef, useState, type ReactNode} from "react";
import {Animated, Easing, Platform, StyleSheet, Text, View} from "react-native";
import Svg, {Circle, Path, Rect} from "react-native-svg";
import {REPLAY_GOL} from "@jogo/motor/data/base";
import {CAMPINHO, LANCE, quadroDoCampo, type NoCampo, type QuadroCampo} from "@jogo/motor/campo";
import {msPorMinuto} from "@jogo/motor/aovivo";
import {corPeito, desenhoCamisa, escurecer, nomeCurto} from "@jogo/motor/consultas";
import {coresDaCena} from "@jogo/motor/replay";
import {txt} from "@jogo/motor/texto";
import type {Id, Jogo, Lado, Partida} from "@jogo/motor/tipos";
import {Camisa} from "../../componentes";
import {titulo} from "../../tema";
import {vv} from "./estado";
import {Quadro3DCampo} from "./Campo3D";
import {BolaDesenho, CamisaCores, TRACO} from "./Replay";
import {tem3D} from "./Replay3D";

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
  const gk = j.s === "G", c = gk ? cores[j.l === "h" ? "a" : "h"] : cores.h, lado = j.l === "h" ? "at" : "def";
  const um = gk ? null : c.um[lado], cor = c[lado], p = G.P[j.id], tam = 7.4 * ESCALA * u;
  const tinta = txt(gk ? c.gol : um ? corPeito(um) : cor[0]), borda = !!um && !!desenhoCamisa(um);
  return (
    <Animated.View style={[estilos.no, {opacity: j.marca === "vm" ? 0.55 : 1, transform: [{translateX: pos.x}, {translateY: pos.y}]}]}>
      <View style={{position: "absolute", left: -tam / 2, top: -4 * ESCALA * u, width: tam, height: tam}}>
        {gk ? <CamisaCores tam={tam} corpo={c.gol} mangas={escurecer(c.gol, 0.72)} gola={c.def[0]} faixa />
          : um ? <Camisa s={um} tam={tam} contorno={TRACO} />
          : <CamisaCores tam={tam} corpo={cor[0]} mangas={cor[1]} gola={cor[1]} />}
        {p?.cam ? <Text maxFontSizeMultiplier={1} style={[estilos.num, {top: 2.85 * ESCALA * u, fontSize: 3.4 * ESCALA * u, lineHeight: 3.9 * ESCALA * u, color: tinta}, borda && {textShadowColor: tinta === "#fff" ? "#111" : "#fff", textShadowRadius: 0.3 * u}]}>{p.cam}</Text> : null}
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

interface PropsCampinho {G: Jogo; P: Partida; m: number; esconder: boolean}
let falhou = false;  // o campinho em 3D não deu neste aparelho
/** o campinho no minuto m: em 3D, ou visto de cima quando o aparelho não consegue */
export function Campinho(p: PropsCampinho) {
  const [em3D, setEm3D] = useState(() => tem3D() && !falhou), [larg, setLarg] = useState(0);
  if (!em3D) return <CampinhoDeCima {...p} />;
  // escondido, sai do caminho sem se desmontar: a cena e o contexto continuam prontos para a volta
  return (
    <View testID="vivoCampo" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden pointerEvents="none"
      onLayout={ev => { const w = Math.round(ev.nativeEvent.layout.width); if (w && !p.esconder && w !== larg) setLarg(w); }}
      style={[estilos.campo, {aspectRatio: LW / LH}, p.esconder && {position: "absolute", left: 0, top: 0, width: larg || 1, opacity: 0}]}>
      {larg ? <Quadro3DCampo key={larg} {...p} larg={larg} alt={larg * LH / LW} aoFalhar={() => { falhou = true; setEm3D(false); }} /> : null}
    </View>
  );
}
/** o campo visto de cima (escondido na cena de um lance e na disputa de pênaltis, sem perder onde cada um estava) */
const CampinhoDeCima = memo(function CampinhoDeCima({G, P, m, esconder}: PropsCampinho) {
  const [larg, setLarg] = useState(0), u = larg / LW;
  // o que já está desenhado: o minuto, a jogada, a escala, se ficou escondido desde então, a posição de cada um e da bola
  const s = useRef({m: -1, lance: "", u: 0, escondido: false, jog: new Map<Id, Pos>(), bola: {x: new Animated.Value(0), y: new Animated.Value(0)}, anim: null as Animated.CompositeAnimation | null}).current;
  const q = useMemo(() => quadroDoCampo(G, P, m), [G, P, m]);
  const cores = useMemo(() => ({h: coresDaCena(P, "h"), a: coresDaCena(P, "a")}), [P]);
  const px = (x: number) => (x + MOLDURA) * u;
  // quem chegou agora (troca) já aparece no lugar dele
  const pos = (j: NoCampo) => { let e = s.jog.get(j.id); if (!e) { e = {x: new Animated.Value(px(j.x)), y: new Animated.Value(px(j.y))}; s.jog.set(j.id, e); } return e; };
  useEffect(() => {
    if (!larg) return;
    if (esconder) { s.escondido = true; return; }
    if (s.m === m && s.u === u && !s.escondido) return;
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
    const parado = s.m < 0 || s.u !== u || (G.vel || 1) >= 4 || !!vv.semReplay, ms = LANCE * msPorMinuto(G);
    // a jogada que sai do meio depois de uma saída de bola começa na saída, mesmo se ela não chegou a ser desenhada (o
    // relógio andou logo depois da cena do gol, com o campinho escondido): a saída aparece na hora e a bola sai dela
    const k = q.lance[0] === "p" ? +q.lance.slice(1) - 1 : -1;
    if (!parado && k >= 0 && s.lance !== q.lance && s.lance !== `s${k}`) { aplicar(quadroDoCampo(G, P, k), 0); aplicar(q, ms); }
    // numa jogada nova, cada um vai para o lugar novo; depois de escondido, já aparece nele
    else if (s.lance !== q.lance || s.u !== u) aplicar(q, parado || s.escondido ? 0 : ms);
    s.m = m; s.u = u; s.escondido = false;
    // quem saiu de campo sai também daqui
    const em = new Set(q.jog.map(j => j.id)); for (const id of [...s.jog.keys()]) if (!em.has(id)) s.jog.delete(id);
  });
  useEffect(() => () => s.anim?.stop(), [s]);
  const bola = 1.9 * u;
  return (
    <View testID="vivoCampo" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      onLayout={ev => { const w = Math.round(ev.nativeEvent.layout.width); if (w && w !== larg) setLarg(w); }}
      style={[estilos.campo, esconder && {display: "none"}, {aspectRatio: LW / LH}]}>
      {larg ? <>
        <Gramado larg={larg} />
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
  no: {position: "absolute", left: 0, top: 0, width: 0, height: 0, overflow: "visible"},
  num: {position: "absolute", left: 0, right: 0, textAlign: "center", fontFamily: titulo(800), textShadowOffset: {width: 0, height: 0}},
  nome: {textAlign: "center", fontFamily: titulo(700), letterSpacing: 0.1, color: "#fff", textShadowColor: "rgba(0,0,0,.8)", textShadowOffset: {width: 0, height: 0}, textShadowRadius: 2},
  bola: {position: "absolute", backgroundColor: "#fff", shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 1, shadowOffset: {width: 0, height: 0.5}, elevation: 1}
});
