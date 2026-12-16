// Barra de ações no pé da tela, no verde escuro das abas (o botão principal e, às vezes, outros)
import {StyleSheet, View} from "react-native";
import type {ReactNode} from "react";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useCores} from "../tema";

export function Barra({children}: {children: ReactNode}) {
  const c = useCores(), baixo = useSafeAreaInsets().bottom;
  return <View style={[estilos.barra, {backgroundColor: c.campoEsc, paddingBottom: 12 + baixo}]}>{children}</View>;
}
const estilos = StyleSheet.create({
  barra: {flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12,
    shadowColor: "#000", shadowOffset: {width: 0, height: -2}, shadowOpacity: 0.16, shadowRadius: 0, elevation: 8}
});
