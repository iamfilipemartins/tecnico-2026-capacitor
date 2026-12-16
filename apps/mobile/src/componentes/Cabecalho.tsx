// Cabeçalho: gramado cortado em faixas, a camisa do clube e uma faixa listrada nas cores dele, como um cachecol
// (versão web: apps/web/src/ui/estilos/02-cabecalho.css). A faixa da barra de status fica com a Tela.
import {memo} from "react";
import {StyleSheet, Text, useWindowDimensions, View} from "react-native";
import Svg, {Circle, Path, Polygon, SvgXml} from "react-native-svg";
import {CLUBES} from "@jogo/motor/data/base";
import type {Sigla} from "@jogo/motor/tipos";
import {Camisa} from "./Camisa";
import {JOGO} from "../marca";
import {FIXAS, texto, titulo, useCores} from "../tema";
import {useLado} from "./largura";

const FAIXAS = 24, LARG = 56;

// antes da escolha do clube: o símbolo da marca (NOMES.jogo.simbolo) ou a bola
const SIMBOLO = JOGO.simbolo ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${JOGO.simbolo.vb}">${JOGO.simbolo.svg}</svg>` : null;
function Bola({tam}: {tam: number}) {
  if (SIMBOLO) return <SvgXml xml={SIMBOLO} width={tam} height={tam} accessible={false} />;
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24" accessible={false}>
      <Circle cx={12} cy={12} r={10} fill="#fff" stroke="#16301f" strokeWidth={1.2} />
      <Path d="M12 7.2l4.57 3.32-1.75 5.36H9.18l-1.75-5.36Z" fill="#16301f" />
    </Svg>
  );
}

function Desenho({clube, nome, linhas}: {clube: Sigla | null; nome: string; linhas: string[]}) {
  // em tela larga, como .top .wrap da versão web: a coluna de 960 no meio, margem de max(16px, 3vw), o nome até 46
  // (clamp(30px, 7vw, 46px)) e a camisa de 60 a partir de 560 de largura
  const c = useCores(), cl = clube ? CLUBES[clube] : null, larg = useWindowDimensions().width;
  const lado = useLado(), camisa = larg >= 560 ? 60 : 56, letra = Math.min(46, Math.max(34, Math.round(larg * 0.07)));
  return (
    <View role="banner">
      <View style={[estilos.campo, {paddingTop: 18}]}>
        <View style={StyleSheet.absoluteFill} accessible={false}>
          <View style={estilos.faixas}>{Array.from({length: FAIXAS}, (_, i) => <View key={i} style={{width: LARG, backgroundColor: i % 2 ? c.g2 : c.g1}} />)}</View>
        </View>
        <View style={[estilos.linha, {paddingHorizontal: lado}]}>
          {clube ? <Camisa s={clube} tam={camisa} /> : <Bola tam={camisa} />}
          <View style={{flex: 1}}>
            <Text style={[estilos.nome, letra > 34 && {fontSize: letra, lineHeight: letra + 2}]} numberOfLines={2} accessibilityRole="header" aria-level={1} maxFontSizeMultiplier={1.3}>{nome}</Text>
            <View testID="topo-sub">{linhas.filter(Boolean).map((l, i) => <Text key={i} style={estilos.sub}>{l}</Text>)}</View>
          </View>
        </View>
      </View>
      <Svg height={8} width="100%" accessible={false}>
        {Array.from({length: 120}, (_, i) => <Polygon key={i} points={`${i * 12},8 ${i * 12 + 8},0 ${i * 12 + 20},0 ${i * 12 + 12},8`} fill={i % 2 ? cl?.c2 ?? "#0f3b25" : cl?.c1 ?? FIXAS.acc} />)}
      </Svg>
    </View>
  );
}
/** o cabeçalho só redesenha quando o clube, o nome ou as linhas mudam (não a cada toque nas abas) */
export const Cabecalho = memo(Desenho, (a, b) => a.clube === b.clube && a.nome === b.nome && a.linhas.join("\n") === b.linhas.join("\n"));
const estilos = StyleSheet.create({
  campo: {paddingBottom: 16, overflow: "hidden"},
  faixas: {flex: 1, flexDirection: "row"},
  linha: {flexDirection: "row", alignItems: "center", gap: 14, width: "100%", maxWidth: 960, alignSelf: "center"},
  nome: {fontFamily: titulo(800), fontSize: 34, lineHeight: 36, color: "#fff"},
  sub: {fontFamily: texto(400), fontSize: 14.5, lineHeight: 20, color: "#e3f2e8"}
});
