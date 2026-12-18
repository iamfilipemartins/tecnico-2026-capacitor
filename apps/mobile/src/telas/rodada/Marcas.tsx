// Marcas pequenas do fim do jogo: o cartão (amarelo ou vermelho), a nota na cor da faixa e a camisa pequena ao lado do
// nome do clube. Versão web: .cartao em 03-partida.css, notaHTML em resumos.js e .nt em 07-jogo.css, sw() em base.js
import {StyleSheet, Text, View, type StyleProp, type ViewStyle} from "react-native";
import {faixaNota, virg} from "@jogo/motor/consultas";
import type {Sigla} from "@jogo/motor/tipos";
import {Camisa} from "../../componentes";
import {texto} from "../../tema";

/** cartão amarelo ou vermelho (9×12 na súmula; menor nas estatísticas e nas escalações) */
export function Cartaozinho({cor, larg = 9, alt = 12, style}: {cor: "am" | "vm"; larg?: number; alt?: number; style?: StyleProp<ViewStyle>}) {
  return <View accessibilityRole="image" accessibilityLabel={cor === "am" ? "amarelo" : "vermelho"} style={[{width: larg, height: alt, borderRadius: 2, backgroundColor: cor === "am" ? "#f5c400" : "#d32f2f"}, style]} />;
}

/** cores de cada faixa de nota: verde-escuro 8+, verde 7, lima 6,5, amarelo 6, laranja 5, vermelho abaixo de 5 */
const FAIXAS: Record<number, [fundo: string, tinta: string]> = {1: ["#0b6b43", "#fff"], 2: ["#22803a", "#fff"], 3: ["#a3c63c", "#1d2a08"], 4: ["#f0b90f", "#2a2000"], 5: ["#ee7d22", "#2a1200"], 6: ["#c62828", "#fff"]};
export const corNota = (n: number) => FAIXAS[faixaNota(n)];
export const notaTxt = (n: number) => virg(n.toFixed(1));

/** nota do jogo (0 a 10) com a cor da faixa; a do craque do jogo ganha o contorno amarelo e a estrela */
export function Nota({n, craque, larg = 36, alt = 22, tam = 12.5}: {n: number; craque?: boolean; larg?: number; alt?: number; tam?: number}) {
  const [fundo, tinta] = corNota(n), rotulo = `${craque ? "craque do jogo · " : ""}nota ${notaTxt(n)}`;
  const selo = (
    <View accessible={!craque} accessibilityLabel={rotulo} style={[estilos.nt, {minWidth: larg, height: alt, backgroundColor: fundo}]}>
      <Text style={[estilos.ntTxt, {color: tinta, fontSize: tam}]} maxFontSizeMultiplier={1.3}>{notaTxt(n)}</Text>
    </View>
  );
  if (!craque) return selo;
  return (
    <View accessible accessibilityLabel={rotulo} style={estilos.cq}>
      {selo}
      <Text style={estilos.estrela} maxFontSizeMultiplier={1.3}>★</Text>
    </View>
  );
}

/** camisa pequena ao lado do nome do clube (17, com 5 de cada lado) */
export function Sw({s, tam = 17, h, a}: {s: Sigla; tam?: number; h?: Sigla; a?: Sigla}) {
  return <View style={{marginHorizontal: 5}}><Camisa s={s} tam={tam} h={h} a={a} /></View>;
}

const estilos = StyleSheet.create({
  nt: {alignItems: "center", justifyContent: "center", paddingHorizontal: 6, borderRadius: 7},
  ntTxt: {fontFamily: texto(700), fontVariant: ["tabular-nums"], lineHeight: 15},
  cq: {padding: 2, margin: -2, borderRadius: 9, backgroundColor: "#f5c400"},
  estrela: {position: "absolute", top: -8, right: -7, fontSize: 12, lineHeight: 13, color: "#f5c400", textShadowColor: "rgba(0,0,0,.55)", textShadowRadius: 2, textShadowOffset: {width: 0, height: 0}}
});
