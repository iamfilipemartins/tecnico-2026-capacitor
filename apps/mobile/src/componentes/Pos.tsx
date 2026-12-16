// Posição do jogador (ZAG, VOL, ATA...) na cor do setor; o jogador de linha improvisado no gol aparece como G com a
// posição de origem embaixo. Versão web: psHTML em render.js e .ps em 04-escalacao.css
import {StyleSheet, Text, View} from "react-native";
import type {Jogador, Setor} from "@jogo/motor/tipos";
import {texto, useCores, useTinta} from "../tema";

export const corSetor = (c: ReturnType<typeof useCores>, s: Setor) => ({G: c.gG, D: c.gD, M: c.gM, A: c.gA})[s];
/** cor com transparência (hex #rrggbb + alfa) */
export const comAlfa = (hex: string, a: number) => hex + Math.round(a * 255).toString(16).padStart(2, "0");

export function Pos({p, noGol, peq}: {p: Pick<Jogador, "pos" | "s">; noGol?: boolean; peq?: boolean}) {
  const c = useCores(), t = useTinta(), cor = corSetor(c, noGol ? "G" : p.s);
  if (noGol) return (
    <View style={[estilos.ps, estilos.imp, {backgroundColor: comAlfa(cor, 0.15)}]} accessibilityLabel={`${p.pos} improvisado no gol`}>
      <Text style={[estilos.txt, {color: cor}]} maxFontSizeMultiplier={1.3}>G</Text>
      <Text style={[estilos.orig, {color: t.muted}]} maxFontSizeMultiplier={1.3}>{p.pos}</Text>
    </View>
  );
  return <View style={[estilos.ps, peq && estilos.peq, {backgroundColor: comAlfa(cor, 0.15)}]}><Text style={[estilos.txt, peq && {fontSize: 11}, {color: cor}]} maxFontSizeMultiplier={1.3}>{p.pos}</Text></View>;
}
const estilos = StyleSheet.create({
  ps: {minWidth: 38, minHeight: 22, paddingHorizontal: 5, borderRadius: 6, alignItems: "center", justifyContent: "center"},
  peq: {minWidth: 34, minHeight: 20},
  imp: {paddingVertical: 2},
  txt: {fontFamily: texto(700), fontSize: 12, lineHeight: 14},
  orig: {fontFamily: texto(600), fontSize: 8.5, lineHeight: 10}
});
