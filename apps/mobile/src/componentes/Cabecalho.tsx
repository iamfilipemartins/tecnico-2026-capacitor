// Cabeçalho: gramado cortado em faixas, a camisa do clube e uma faixa listrada nas cores dele, como um cachecol
// (versão web: apps/web/src/ui/estilos/02-cabecalho.css)
import {StyleSheet, Text, View} from "react-native";
import Svg, {Circle, Path, Polygon} from "react-native-svg";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {CLUBES} from "@jogo/motor/data/base";
import type {Sigla} from "@jogo/motor/tipos";
import {Camisa} from "./Camisa";
import {FIXAS, texto, titulo, useCores} from "../tema";

const FAIXAS = 24, LARG = 56;

function Bola({tam}: {tam: number}) {
  return (
    <Svg width={tam} height={tam} viewBox="0 0 24 24" accessible={false}>
      <Circle cx={12} cy={12} r={10} fill="#fff" stroke="#16301f" strokeWidth={1.2} />
      <Path d="M12 7.2l4.57 3.32-1.75 5.36H9.18l-1.75-5.36Z" fill="#16301f" />
    </Svg>
  );
}

export function Cabecalho({clube, nome, linhas}: {clube: Sigla | null; nome: string; linhas: string[]}) {
  const c = useCores(), topo = useSafeAreaInsets().top, cl = clube ? CLUBES[clube] : null;
  return (
    <View accessibilityRole="header">
      <View style={[estilos.campo, {paddingTop: topo + 18}]}>
        <View style={StyleSheet.absoluteFill} accessible={false}>
          <View style={estilos.faixas}>{Array.from({length: FAIXAS}, (_, i) => <View key={i} style={{width: LARG, backgroundColor: i % 2 ? c.g2 : c.g1}} />)}</View>
        </View>
        <View style={estilos.linha}>
          {clube ? <Camisa s={clube} tam={56} /> : <Bola tam={56} />}
          <View style={{flex: 1}}>
            <Text style={estilos.nome} numberOfLines={2}>{nome}</Text>
            {linhas.filter(Boolean).map((l, i) => <Text key={i} style={estilos.sub}>{l}</Text>)}
          </View>
        </View>
      </View>
      <Svg height={8} width="100%" accessible={false}>
        {Array.from({length: 120}, (_, i) => <Polygon key={i} points={`${i * 12},8 ${i * 12 + 8},0 ${i * 12 + 20},0 ${i * 12 + 12},8`} fill={i % 2 ? cl?.c2 ?? "#0f3b25" : cl?.c1 ?? FIXAS.acc} />)}
      </Svg>
    </View>
  );
}
const estilos = StyleSheet.create({
  campo: {paddingHorizontal: 16, paddingBottom: 16, overflow: "hidden"},
  faixas: {flex: 1, flexDirection: "row"},
  linha: {flexDirection: "row", alignItems: "center", gap: 14},
  nome: {fontFamily: titulo(800), fontSize: 34, lineHeight: 36, color: "#fff"},
  sub: {fontFamily: texto(400), fontSize: 14.5, lineHeight: 20, color: "#e3f2e8"}
});
