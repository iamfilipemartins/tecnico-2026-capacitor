// Prancheta: os titulares no campo, na formação escalada (ataque em cima, goleiro embaixo), com a camisa, o número, a
// força e o nome curto (o capitão com o C). Versão web: campinhoHTML em painel.js e .campinho/.tk em 07-jogo.css
import {useState} from "react";
import {StyleSheet, Text, View} from "react-native";
import Svg, {Defs, Ellipse, LinearGradient, Path, Rect, Stop} from "react-native-svg";
import {disp} from "@jogo/motor/engine/nucleo";
import {capEsc, corGoleiro, corPeito, desenhoCamisa, formacaoDe, nomeCurto} from "@jogo/motor/consultas";
import {txt} from "@jogo/motor/texto";
import type {Id, Jogador, Jogo, Setor} from "@jogo/motor/tipos";
import {Camisa, CamisaGoleiro, Selo} from "../../componentes";
import {FIXAS, texto, titulo, useEscuro} from "../../tema";

// grama do campinho em 12 faixas (claro, escuro)
const FAIXAS = {claro: ["#30955a", "#2b8a50"], escuro: ["#1d5c35", "#1a5531"]};

/** as linhas de giz (o mesmo desenho da versão web, em 100 × 118); w: largura em pontos, para o traço ficar com 1,4 */
function Linhas({w}: {w: number}) {
  const k = w ? 100 / w : 0.3, tr = {fill: "none", stroke: "rgba(255,255,255,.5)", strokeWidth: 1.4 * k};
  return (
    <Svg style={estilos.cheio} width="100%" height="100%" viewBox="0 0 100 118" preserveAspectRatio="none" accessible={false}>
      <Defs>
        <LinearGradient id="escFundo" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000" stopOpacity={0.2} />
        </LinearGradient>
      </Defs>
      {/* sombra de baixo (o inset da versão web) */}
      <Rect x={0} y={118 - 60 * k} width={100} height={60 * k} fill="url(#escFundo)" />
      <Rect x={3} y={2.5} width={94} height={113} {...tr} />
      <Path d="M3 59H97" {...tr} />
      <Ellipse cx={50} cy={59} rx={11} ry={9.3} {...tr} />
      <Path d="M24 2.5V19H76V2.5M37 2.5V8H63V2.5M41 19Q50 26 59 19M24 115.5V99H76V115.5M37 115.5V110H63V115.5M41 99Q50 92 59 99" {...tr} />
    </Svg>
  );
}

/** um titular no campo: camisa com o número e o selo de força, e o nome curto embaixo */
function Titular({G, p, cap}: {G: Jogo; p: Jogador; cap: boolean}) {
  // o número na cor que se lê no centro do peito; nas camisas com desenho (listras, faixas), com um contorno na cor oposta
  const gk = p.s === "G", cor = txt(gk ? corGoleiro(G.clube) : corPeito(G.clube)), contorno = !gk && !!desenhoCamisa(G.clube);
  return (
    <View style={[estilos.tk, !disp(p) && {opacity: 0.45}]}>
      <View style={estilos.cm}>
        {gk ? <CamisaGoleiro s={G.clube} tam={44} contorno="rgba(0,0,0,.35)" /> : <Camisa s={G.clube} tam={44} contorno="rgba(0,0,0,.35)" />}
        {p.cam ? <Text style={[estilos.num, {color: cor}, contorno && {textShadowColor: cor === "#fff" ? "#111" : "#fff", textShadowOffset: {width: 0, height: 0}, textShadowRadius: 2}]} maxFontSizeMultiplier={1.3}>{p.cam}</Text> : null}
        <View style={estilos.selo}><Selo f={p.f} tam={21} /></View>
      </View>
      <View style={estilos.tn}>
        {cap ? <Text style={estilos.cap} maxFontSizeMultiplier={1.3}>C</Text> : null}
        <Text style={estilos.tnTxt} numberOfLines={1} maxFontSizeMultiplier={1.3}>{nomeCurto(p.n)}</Text>
      </View>
    </View>
  );
}

export function Campinho({G, ids}: {G: Jogo; ids: Id[]}) {
  const [w, setW] = useState(0), faixas = FAIXAS[useEscuro() ? "escuro" : "claro"], cap = capEsc(G);
  const por: Record<Setor, Jogador[]> = {G: [], D: [], M: [], A: []};
  for (const id of ids) por[G.P[id].s]?.push(G.P[id]);
  const leitura = ids.length ? `Em campo, ${formacaoDe(G, ids)}: ${ids.map(id => G.P[id].n).join(", ")}` : "Ninguém escalado";
  return (
    <View testID="esc-campinho" style={estilos.campinho} onLayout={e => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={leitura}>
      <View style={estilos.cheio}>{faixas.concat(faixas, faixas, faixas, faixas, faixas).map((f, i) => <View key={i} style={{flex: 1, backgroundColor: f}} />)}</View>
      <Linhas w={w} />
      {ids.length ? (["A", "M", "D", "G"] as const).map(s => (
        <View key={s} style={estilos.fila}>{por[s].map(p => <Titular key={p.id} G={G} p={p} cap={cap === p.id} />)}</View>
      )) : <View style={[estilos.cheio, estilos.vazio]}><Text style={estilos.vazioTxt}>Escolha os titulares na lista abaixo.</Text></View>}
    </View>
  );
}
const estilos = StyleSheet.create({
  cheio: {position: "absolute", top: 0, left: 0, right: 0, bottom: 0},
  campinho: {width: "100%", maxWidth: 460, alignSelf: "center", aspectRatio: 100 / 118, borderRadius: 12, overflow: "hidden",
    paddingTop: "3%", paddingHorizontal: "1%", paddingBottom: "2%", borderWidth: 1, borderColor: "rgba(0,0,0,.1)"},
  fila: {flex: 1, flexDirection: "row", justifyContent: "space-evenly", alignItems: "center"},
  tk: {flexGrow: 0, flexShrink: 1, flexBasis: 96, minWidth: 0, alignItems: "center", gap: 4},
  cm: {width: 44, height: 44},
  num: {position: "absolute", left: 0, right: 0, top: 18, textAlign: "center", fontFamily: titulo(800), fontSize: 14, lineHeight: 14},
  // selo menor que o das listas (21 de altura): o mesmo, reduzido a partir do canto de cima à direita
  selo: {position: "absolute", top: -7, right: -15},
  tn: {maxWidth: "100%", flexDirection: "row", alignItems: "center", paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5, backgroundColor: "rgba(0,0,0,.34)"},
  tnTxt: {flexShrink: 1, color: "#fff", fontFamily: titulo(700), fontSize: 13.5, lineHeight: 17},
  cap: {width: 15, height: 15, lineHeight: 15, marginRight: 3, borderRadius: 4, overflow: "hidden", backgroundColor: FIXAS.acc, color: "#1d1600",
    textAlign: "center", fontFamily: texto(800), fontSize: 10.5},
  vazio: {alignItems: "center", justifyContent: "center", padding: 24},
  vazioTxt: {color: "#fff", fontFamily: texto(600), fontSize: 16, textAlign: "center"}
});
