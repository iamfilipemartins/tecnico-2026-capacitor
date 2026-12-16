// Selo de força: cor por faixa (até 54, 55–64, 65–74, 75–84 e 85 ou mais), como na versão web (.nv .n1 a .n5)
import {StyleSheet, Text, useColorScheme} from "react-native";
import {titulo} from "../tema";

// [mínimo, fundo claro, texto claro, fundo escuro, texto escuro]
const FAIXAS: [number, string, string, string, string][] = [
  [85, "#f2b705", "#1d1600", "#f2b705", "#1d1600"],
  [75, "#1f8a4c", "#fff", "#1f8a4c", "#fff"],
  [65, "#9ed6b2", "#0f2a19", "#2d6a44", "#fff"],
  [55, "#d3e8da", "#173322", "#22412d", "#d6eedf"],
  [0, "#e7ece9", "#13201a", "#25302a", "#e9f1ec"]
];
export function Selo({f}: {f: number}) {
  const escuro = useColorScheme() === "dark", x = FAIXAS.find(([m]) => f >= m)!;
  return <Text style={[estilos.selo, {backgroundColor: escuro ? x[3] : x[1], color: escuro ? x[4] : x[2]}]} accessibilityLabel={`força ${f}`}>{f}</Text>;
}
const estilos = StyleSheet.create({selo: {minWidth: 34, height: 26, lineHeight: 26, paddingHorizontal: 5, borderRadius: 7, overflow: "hidden", textAlign: "center", fontFamily: titulo(800), fontSize: 17}});
