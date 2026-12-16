// Barra de ações no pé da tela (o botão principal e, às vezes, um segundo)
import {StyleSheet, View} from "react-native";
import type {ReactNode} from "react";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useCores} from "../tema";

export function Barra({children}: {children: ReactNode}) {
  const c = useCores(), baixo = useSafeAreaInsets().bottom;
  return <View style={[estilos.barra, {backgroundColor: c.bg, borderTopColor: c.line, paddingBottom: 12 + baixo}]}>{children}</View>;
}
const estilos = StyleSheet.create({barra: {flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1}});
