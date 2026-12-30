// Peças da tela do jogo ao vivo: o card do narrador, a estratégia ao vivo (a sua, que dá para trocar, e a do adversário,
// com o fôlego no ataque total e na retranca), as bolinhas da disputa de pênaltis e a barra do relógio.
// Versão web: narrarVivo em narrador.js, estVivoHTML em painel.js, disputaHTML em vivo.js; .narra/.lest/.disp/.relogio
import {useEffect, useRef, useState} from "react";
import {Animated, Easing, Platform, StyleSheet, Text, View} from "react-native";
import {EST, estDe, folegoSetor} from "@jogo/motor/engine/estrategia";
import {ladoDe} from "@jogo/motor/engine/rodada";
import {mudarEstrategiaAoVivo} from "@jogo/motor/comandos";
import {placarDisputa, type Narrado} from "@jogo/motor/narrador";
import {nomeC} from "@jogo/motor/texto";
import type {Estrategia, Jogo, Lado, Partida, Sigla} from "@jogo/motor/tipos";
import {Camisa, Seletor, comAlfa} from "../../componentes";
import {agir} from "../../jogo";
import {FIXAS, SOMBRA, texto, titulo, useCores, useTinta} from "../../tema";
import {LinhaNarra} from "../rodada/Narrados";
import {desEsc} from "../rodada/logica";
import {anunciar} from "./anuncio";

/** o último lance comentado, no alto do jogo (null: nenhum); o texto chega animado quando o lance muda, e o que está embaixo desliza quando ele
 *  é mais comprido ou mais curto do que o outro (parado: sem movimento) */
export function Narrador({n, h, a, parado}: {n: Narrado | null; h?: Sigla; a?: Sigla; parado?: boolean}) {
  const entra = useRef(new Animated.Value(1)).current, k = n?.k, ult = useRef<string | undefined>(undefined);
  if (k !== ult.current) { ult.current = k; if (k) entra.setValue(0); }
  // no iPhone, o card novo é anunciado (o primeiro, ao abrir a tela, o leitor de tela já lê sozinho); no Android, a região viva
  const lido = useRef(k);
  useEffect(() => {
    if (!k || !n || k === lido.current) return;
    lido.current = k;
    if (Platform.OS === "ios") anunciar(`${n.min} ${n.kick ? n.kick + ": " : ""}${desEsc(n.tit)}. ${desEsc(n.txt)}`);
  }, [k, n]);
  useEffect(() => {
    if (!k) return;
    Animated.timing(entra, {toValue: 1, duration: 350, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== "web"}).start();
  }, [k, entra]);
  const [alt, setAlt] = useState<Animated.Value | null>(null);
  const mediu = (v: number) => {
    if (!alt) setAlt(new Animated.Value(v)); else if (parado) alt.setValue(v);
    else Animated.timing(alt, {toValue: v, duration: 320, easing: Easing.bezier(0.3, 0, 0.2, 1), useNativeDriver: false}).start();
  };
  if (!n) return null;
  return (
    <Animated.View style={alt && {height: alt}}>
      <View accessibilityLiveRegion="polite" testID="narra" style={alt && estilos.solto} onLayout={e => mediu(e.nativeEvent.layout.height)}>
        <LinhaNarra n={[n.min, n.cls, n.ic, n.c1 ?? "", n.kick ?? "", n.tit, n.txt]} entra={entra} style={[estilos.narra, SOMBRA]} h={h} a={a} />
      </View>
    </Animated.View>
  );
}

/** as estratégias embaixo do painel: o nome de cada time; no seu lado, a escolha; no do adversário, a estratégia dele. No
 *  ataque total e na retranca, o fôlego de quem duela (seus atacantes × defensores deles, ou o contrário). T: a partida como a tela a
 *  conta (o adversário pode mudar de estratégia por causa de um lance que ainda não apareceu) */
export function EstVivo({G, P, T}: {G: Jogo; P: Partida; T: Partida}) {
  const c = useCores(), t = useTinta(), meu = ladoDe(P, G.clube), adv: Lado = meu === "h" ? "a" : "h";
  const k = estDe(P.L[meu]), at = k === "ataque", fa = folegoSetor(G, P.L[meu], at ? "A" : "D"), fb = folegoSetor(G, P.L[adv], at ? "D" : "A");
  const fol = (at || k === "retranca") && fa != null && fb != null ? `Fôlego: ${at ? "seu ataque" : "sua defesa"} ${Math.round(fa)}% × ${at ? "defesa" : "ataque"} deles ${Math.round(fb)}%` : "";
  const nome = (l: Lado) => (
    <View style={[estilos.tn, l === "a" && {justifyContent: "flex-end"}]}>
      {l === "h" ? <Camisa s={P[l]} tam={18} h={P.h} a={P.a} /> : null}
      <Text numberOfLines={1} style={[estilos.tnTxt, {color: t.muted}]}>{nomeC(P[l])}</Text>
      {l === "a" ? <Camisa s={P[l]} tam={18} h={P.h} a={P.a} /> : null}
    </View>
  );
  const lado = (l: Lado) => (
    <View style={[estilos.le, l === "a" && {alignItems: "flex-end"}]}>
      {nome(l)}
      {l === meu ? (
        <View style={{alignSelf: "stretch"}}>
          <Seletor<Estrategia> testID="estVivo" rotulo="Estratégia" valor={k} aoMudar={v => agir(G => mudarEstrategiaAoVivo(G, v))}
            opcoes={(Object.keys(EST) as Estrategia[]).map(e => ({v: e, rot: EST[e].n}))} />
        </View>
      ) : (
        <View accessible accessibilityLabel={`Estratégia ${l === "h" ? "do mandante" : "do visitante"}: ${EST[estDe(T.L[l])].n}`}
          style={[estilos.ea, {borderColor: c.line, backgroundColor: comAlfa(c.line, 0.6)}, l === "a" && {justifyContent: "flex-end"}]}>
          <Text numberOfLines={1} style={[estilos.eaTxt, {color: c.ink}]}>{EST[estDe(T.L[l])].n}</Text>
        </View>
      )}
    </View>
  );
  return (
    <View style={estilos.lest}>
      <View style={estilos.lados}>{lado("h")}{lado("a")}</View>
      {fol ? <Text testID="estFol" style={[estilos.fol, {color: t.muted}]}>{fol}</Text> : null}
    </View>
  );
}

/** bolinhas da disputa: cada cobrança (converteu ou perdeu) e as que faltam até a 5ª */
export function Disputa({P}: {P: Partida}) {
  const c = useCores(), n = placarDisputa(P), feitas: Record<Lado, boolean[]> = {h: [], a: []};
  P.pen!.seq!.slice(0, P.penK).forEach(x => feitas[x[0]].push(!!x[2]));
  const tot = Math.max(5, feitas.h.length, feitas.a.length);
  const linha = (l: Lado) => (
    <View style={estilos.dl} accessible accessibilityLabel={`${nomeC(P[l])} ${n[l]}: ${feitas[l].map(x => x ? "converteu" : "perdeu").join(", ") || "nenhuma cobrança"}`}>
      <View style={estilos.dn}><Camisa s={P[l]} tam={17} h={P.h} a={P.a} /><Text numberOfLines={1} style={[estilos.dnTxt, {color: c.ink}]}>{nomeC(P[l])}</Text></View>
      <Text style={[estilos.db, {color: c.ink}]}>{n[l]}</Text>
      <View style={estilos.bl}>
        {Array.from({length: tot}, (_, i) => {
          const ok = feitas[l][i];
          return (
            <View key={i} style={[estilos.bola, {borderColor: c.line}, ok === true && estilos.ok, ok === false && estilos.er]}>
              {ok != null ? <Text style={estilos.bolaTxt}>{ok ? "✓" : "✕"}</Text> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
  return <View testID="vivoPen" style={[estilos.disp, {borderBottomColor: c.line}]}>{linha("h")}{linha("a")}</View>;
}

/** barra do relógio: o minuto de 0 a 90 (na súmula, ou sobre a grama, assistindo) */
export function Relogio({m, grama}: {m: number; grama?: boolean}) {
  const c = useCores();
  return (
    <View testID="vivoRel" accessibilityRole="progressbar" accessibilityLabel="Minuto do jogo" accessibilityValue={{min: 0, max: 90, now: m}}
      style={[estilos.relogio, {backgroundColor: grama ? "rgba(255,255,255,.2)" : c.line}, grama && estilos.relGrama]}>
      <View style={{width: `${Math.min(100, m / 90 * 100)}%`, height: "100%", backgroundColor: FIXAS.acc}} />
    </View>
  );
}

const estilos = StyleSheet.create({
  solto: {position: "absolute", left: 0, right: 0, top: 0},
  narra: {borderTopWidth: 0, borderRadius: 18, overflow: "hidden", marginTop: 12, marginBottom: 16, paddingLeft: 8},
  lest: {paddingTop: 10, paddingHorizontal: 10, paddingBottom: 12, gap: 8},
  lados: {flexDirection: "row", gap: 10},
  le: {flex: 1, minWidth: 0, gap: 4},
  tn: {flexDirection: "row", alignItems: "center", gap: 6, maxWidth: "100%"},
  tnTxt: {fontFamily: texto(600), fontSize: 12.5, lineHeight: 15, flexShrink: 1},
  ea: {alignSelf: "stretch", height: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, flexDirection: "row", alignItems: "center"},
  eaTxt: {fontFamily: texto(600), fontSize: 16, flexShrink: 1},
  fol: {fontFamily: texto(400), fontSize: 12.5, lineHeight: 16, marginTop: -2},
  disp: {paddingTop: 10, paddingHorizontal: 14, paddingBottom: 6, gap: 6, borderBottomWidth: 1},
  dl: {flexDirection: "row", alignItems: "center", gap: 8},
  dn: {flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center"},
  dnTxt: {fontFamily: texto(600), fontSize: 14, flexShrink: 1, marginLeft: 5},
  db: {width: 22, textAlign: "center", fontFamily: titulo(800), fontSize: 20, fontVariant: ["tabular-nums"]},
  bl: {flexDirection: "row", gap: 4},
  bola: {width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center"},
  ok: {backgroundColor: "#22803a", borderColor: "#22803a"},
  er: {backgroundColor: "#c62828", borderColor: "#c62828"},
  bolaTxt: {color: "#fff", fontSize: 11, lineHeight: 13, fontFamily: texto(700)},
  relogio: {height: 6, overflow: "hidden"},
  relGrama: {borderRadius: 4}
});
