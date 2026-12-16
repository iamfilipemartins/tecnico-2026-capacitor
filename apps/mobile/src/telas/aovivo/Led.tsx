// Placar eletrônico do jogo ao vivo: rodada e estádio em cima; no painel de LED, o tempo, os dois times com os gols e, a
// cada gol do seu jogo, o "GOOOL!" piscando com o time que marcou (enquanto dura a festa do motor). Os nomes ficam do mesmo
// tamanho e diminuem até caber o nome mais longo da liga. Versão web: painelLed, ajustarLed e estadioVivo em painel.js,
// .led/.ltx/.lrow em 07-jogo.css (as letras com a máscara de pontos)
import {memo, useEffect, useRef, useState} from "react";
import {AccessibilityInfo, Animated, Platform, StyleSheet, Text, View, type LayoutChangeEvent, type StyleProp, type TextStyle} from "react-native";
import Svg, {Circle, Defs, Path, Pattern, Rect} from "react-native-svg";
import {ESTADIOS, FINAL_COPA} from "@dados";
import {CLUBES} from "@jogo/motor/data/base";
import {festa} from "@jogo/motor/aovivo";
import {placarDisputa} from "@jogo/motor/narrador";
import {nomeC} from "@jogo/motor/texto";
import type {Lado, Partida} from "@jogo/motor/tipos";
import {texto, titulo, useTinta} from "../../tema";
import {mil} from "../rodada/logica";
import {vv} from "./estado";

const FUNDO = "#0a0b0a", COR = "#ffb21e", BRILHO = "rgba(255,165,0,.5)";
// os nomes mais longos da liga, medidos uma vez na fonte do painel (20 px): o tamanho dos nomes sai da largura da coluna
const LONGOS = Object.values(CLUBES).map(c => c.n.toUpperCase()).sort((a, b) => b.length - a.length).slice(0, 8);
const medida = {w: 0, col: 0, f: 20};
const tamanho = (col: number) => Math.max(12, Math.min(28, Math.floor(20 * (col - 2) / medida.w * 2) / 2));

/** os pontos do painel: por baixo, os pontos apagados do fundo; por cima, a grade que recorta as letras em pontos */
const Pontos = memo(function Pontos({w, h, cima, apagado}: {w: number; h: number; cima?: boolean; apagado?: boolean}) {
  if (!w || !h) return null;
  const id = cima ? "ledm" : "ledf";
  return (
    <Svg width={w} height={h} style={estilos.cobre} pointerEvents="none" accessible={false}>
      <Defs>
        <Pattern id={id} width={2} height={2} patternUnits="userSpaceOnUse">
          {cima ? <Path d="M0 0H2V2H0ZM1 .1A.9 .9 0 1 0 1 1.9A.9 .9 0 1 0 1 .1Z" fill={FUNDO} fillRule="evenodd" />
            : <Circle cx={1} cy={1} r={0.55} fill={apagado ? "rgba(0,0,0,.22)" : "#262011"} />}
        </Pattern>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id})`} />
    </Svg>
  );
});

/** letras do painel */
function L({children, tam, esp = 0.05, style}: {children: string; tam: number; esp?: number; style?: StyleProp<TextStyle>}) {
  // o painel tem a geometria fixa do placar eletrônico (e é lido inteiro pelo rótulo): as letras não crescem com a fonte do sistema
  return <Text numberOfLines={1} ellipsizeMode="clip" maxFontSizeMultiplier={1} style={[estilos.ltx, {fontSize: tam, letterSpacing: esp * tam}, style]}>{children}</Text>;
}
/** o GOOOL! piscando (0,6 s: metade aceso, metade quase apagado), no mesmo ritmo mesmo se o painel redesenhar */
function Pisca({children}: {children: string}) {
  const v = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    let laco: Animated.CompositeAnimation | null = null, vivo = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduz => {
      if (!vivo || reduz) return;
      // passo(x, d): o brilho vai a x depois de d ms; o ciclo começa aceso. fase: onde o relógio da página está no ciclo
      const nativo = Platform.OS !== "web", passo = (x: number, d: number) => Animated.timing(v, {toValue: x, duration: 0, delay: d, useNativeDriver: nativo});
      const fase = performance.now() % 600, ciclo = Animated.sequence([passo(1, 0), passo(0.12, 300), passo(0.12, 300)]);
      const entrada = fase < 300 ? Animated.sequence([passo(1, 0), passo(0.12, 300 - fase), passo(0.12, 300)]) : Animated.sequence([passo(0.12, 0), passo(0.12, 600 - fase)]);
      laco = Animated.sequence([entrada, Animated.loop(ciclo)]);
      laco.start();
    });
    return () => { vivo = false; laco?.stop(); };
  }, [v]);
  return <Animated.View style={{opacity: v}}><L tam={46} esp={0.16} style={{lineHeight: 51}}>{children}</L></Animated.View>;
}

/** rot: competição, agregado, série e clássico; disp: na disputa de pênaltis; m: o minuto */
export function Led({P, rot, disp, m}: {P: Partida; rot: string; disp: boolean; m: number}) {
  const t = useTinta(), g = festa(vv, performance.now()), [, refazer] = useState(0), [caixa, setCaixa] = useState({w: 0, h: 0});
  let st: string, rl: string;
  if (disp) { const n = placarDisputa(P); st = "PÊNALTIS"; rl = `${n.h}-${n.a}`; }
  else { st = m === 0 ? "VAI COMEÇAR" : vv.pausa === "intervalo" ? "INTERVALO" : vv.pausa ? "PAUSADO" : m <= 45 ? "1º TEMPO" : "2º TEMPO"; rl = `${m}'`; }
  // na comemoração, o time que marcou vai para o alto, junto do minuto
  const rotulo = `${nomeC(P.h)} ${P.gh}, ${nomeC(P.a)} ${P.ga} · ${st.toLowerCase()}${disp ? " " + rl : ", " + m + " minutos"}`;
  if (g) st = nomeC(P[g.l]).toUpperCase();
  // a largura da coluna dos nomes dá o tamanho deles (o nome mais longo da liga tem de caber)
  const coluna = (e: LayoutChangeEvent) => { const w = Math.round(e.nativeEvent.layout.width); if (w !== medida.col) { medida.col = w; if (medida.w) medida.f = tamanho(w); refazer(x => x + 1); } };
  const linha = (l: Lado) => (
    <View style={estilos.lrow}>
      <View style={estilos.lnm} onLayout={l === "h" ? coluna : undefined}><L tam={medida.f} esp={0.03} style={{lineHeight: Math.round(medida.f * 1.25)}}>{nomeC(P[l]).toUpperCase()}</L></View>
      <L tam={34} style={estilos.lgl}>{String(l === "h" ? P.gh : P.ga)}</L>
    </View>
  );
  return (
    <View>
      <Text style={[estilos.lbl, {color: t.ink}]}>{rot}</Text>
      {P.pub ? (
        <View style={estilos.estd}>
          <Text numberOfLines={1} style={[estilos.estdTxt, {color: t.muted, flexShrink: 1}]}>{P.neutro ? FINAL_COPA[0] : ESTADIOS[P.h]?.[0] || ""}</Text>
          <Text style={[estilos.estdTxt, {color: t.muted}]}><Text style={{fontFamily: texto(700), color: t.ink, fontVariant: ["tabular-nums"]}}>{mil(P.pub)}</Text> torcedores</Text>
        </View>
      ) : null}
      <View style={estilos.ledbx}>
        <View testID="vivoLed" accessible accessibilityRole="image" accessibilityLabel={rotulo} style={estilos.led}
          onLayout={e => { const {width: w, height: h} = e.nativeEvent.layout; if (w !== caixa.w || h !== caixa.h) setCaixa({w, h}); }}>
          <Pontos w={caixa.w} h={caixa.h} apagado={!!g} />
          <View style={estilos.dentro}>
            <View style={estilos.ltop}><L tam={16} style={{lineHeight: 21, flexShrink: 1}}>{st}</L><L tam={16} style={{lineHeight: 21}}>{rl}</L></View>
            {g ? <View style={estilos.lgol}><Pisca>GOOOL!</Pisca></View> : <>{linha("h")}{linha("a")}</>}
          </View>
          <Pontos w={caixa.w} h={caixa.h} cima />
        </View>
      </View>
      {medida.w ? null : <Medir aoMedir={() => refazer(x => x + 1)} />}
    </View>
  );
}

/** mede (uma vez) a largura dos nomes mais longos da liga na fonte do painel, a 20 px */
function Medir({aoMedir}: {aoMedir: () => void}) {
  const ws = useRef<number[]>([]);
  return (
    <View style={estilos.medir} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" aria-hidden>
      {LONGOS.map((n, i) => (
        <Text key={n} maxFontSizeMultiplier={1} style={[estilos.ltx, {fontSize: 20, letterSpacing: 0.6, alignSelf: "flex-start"}]}
          onLayout={e => { ws.current[i] = e.nativeEvent.layout.width; if (ws.current.filter(x => x > 0).length === LONGOS.length && !medida.w) { medida.w = Math.max(1, ...ws.current); if (medida.col) medida.f = tamanho(medida.col); aoMedir(); } }}>{n}</Text>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  lbl: {fontFamily: texto(400), fontSize: 14, lineHeight: 20, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 2},
  estd: {flexDirection: "row", justifyContent: "space-between", gap: 10, paddingHorizontal: 14, paddingBottom: 8},
  estdTxt: {fontFamily: texto(400), fontSize: 12.5, lineHeight: 16},
  ledbx: {paddingHorizontal: 10},
  led: {backgroundColor: FUNDO, borderWidth: 3, borderColor: "#29302c", borderRadius: 7, overflow: "hidden"},
  dentro: {paddingTop: 6, paddingHorizontal: 11, paddingBottom: 8},
  ltx: {fontFamily: titulo(800), color: COR, textShadowColor: BRILHO, textShadowRadius: 5, textShadowOffset: {width: 0, height: 0}},
  ltop: {flexDirection: "row", justifyContent: "space-between", gap: 10, marginBottom: 3},
  lrow: {flexDirection: "row", alignItems: "center", gap: 12, height: 38},
  lnm: {flex: 1, minWidth: 0, overflow: "hidden"},
  lgl: {lineHeight: 37, textAlign: "right", minWidth: 24, fontVariant: ["tabular-nums"]},
  lgol: {height: 76, alignItems: "center", justifyContent: "center"},
  cobre: {position: "absolute", top: 0, left: 0, right: 0, bottom: 0},
  medir: {position: "absolute", top: 0, left: 0, width: 4000, opacity: 0}
});
