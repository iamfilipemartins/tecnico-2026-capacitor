// Recado curto no pé da tela ("Jogo salvo."), que some sozinho. mostrarToast() de qualquer lugar; <Toasts /> na raiz.
import {useEffect, useState} from "react";
import {StyleSheet, Text, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {texto} from "../tema";

let atual: {msg: string; ate: number} | null = null;
const ouvintes = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;
export function mostrarToast(msg: string, ms = 2600) {
  atual = {msg, ate: Date.now() + ms};
  clearTimeout(timer); timer = setTimeout(() => { atual = null; for (const f of ouvintes) f(); }, ms);
  for (const f of ouvintes) f();
}
export function Toasts() {
  const [, setN] = useState(0), baixo = useSafeAreaInsets().bottom;
  useEffect(() => { const f = () => setN(n => n + 1); ouvintes.add(f); return () => { ouvintes.delete(f); }; }, []);
  if (!atual) return null;
  return (
    <View pointerEvents="none" style={[estilos.caixa, {bottom: 96 + baixo}]}>
      <Text style={estilos.txt} accessibilityLiveRegion="polite" accessibilityRole="alert">{atual.msg}</Text>
    </View>
  );
}
const estilos = StyleSheet.create({
  caixa: {position: "absolute", left: 16, right: 16, alignItems: "center"},
  txt: {backgroundColor: "rgba(14,19,17,.92)", color: "#fff", fontFamily: texto(500), fontSize: 15, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 12, overflow: "hidden", maxWidth: 560}
});
