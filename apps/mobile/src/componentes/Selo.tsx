// Selo de força: cor por faixa (até 54, 55–64, 65–74, 75–84 e 85 ou mais), como na versão web (.nv .n1 a .n5)
import {memo} from "react";
import {StyleSheet, Text} from "react-native";
import {titulo, useEscuro} from "../tema";

// [mínimo, fundo claro, texto claro, fundo escuro, texto escuro]
const FAIXAS: [number, string, string, string, string][] = [
  [85, "#f2b705", "#1d1600", "#f2b705", "#1d1600"],
  [75, "#1f8a4c", "#fff", "#1f8a4c", "#fff"],
  [65, "#9ed6b2", "#0f2a19", "#2d6a44", "#fff"],
  [55, "#d3e8da", "#173322", "#22412d", "#d6eedf"],
  [0, "#e7ece9", "#13201a", "#25302a", "#e9f1ec"]
];
/** tam: altura (26 padrão; 24 nas listas da escolha de clube, 21 no campinho, 30 nas linhas de jogador grandes) */
export const Selo = memo(function Selo({f, tam}: {f: number; tam?: number}) {
  const escuro = useEscuro(), x = FAIXAS.find(([m]) => f >= m)!;
  const t = tam && tam !== 26 ? {minHeight: tam, lineHeight: tam, minWidth: Math.round(tam * 1.3), fontSize: Math.round(tam * 0.65 * 2) / 2, borderRadius: Math.round(tam * 0.27)} : null;
  return <Text style={[estilos.selo, t, {backgroundColor: escuro ? x[3] : x[1], color: escuro ? x[4] : x[2]}]} accessibilityLabel={`força ${f}`} maxFontSizeMultiplier={1.3}>{f}</Text>;
});
const estilos = StyleSheet.create({selo: {minWidth: 34, minHeight: 26, lineHeight: 26, paddingHorizontal: 5, borderRadius: 7, overflow: "hidden", textAlign: "center", fontFamily: titulo(800), fontSize: 17}});
