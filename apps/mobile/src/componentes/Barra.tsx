// Barra de ações no pé da tela, no verde escuro das abas (o botão principal e, às vezes, outros). Em tela larga os
// botões ficam na coluna de 960 do conteúdo, com o fundo de ponta a ponta (.acoes .wrap da versão web)
import {Platform, StyleSheet, View} from "react-native";
import type {ReactNode} from "react";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useCores} from "../tema";
import {useLado} from "./largura";

// na web, uma região com nome (marco de navegação dos leitores de tela); no celular não muda nada
const REGIAO = Platform.OS === "web" ? {role: "region" as const, "aria-label": "Ações"} : null;
export function Barra({children}: {children: ReactNode}) {
  const c = useCores(), baixo = useSafeAreaInsets().bottom, lado = useLado();
  return (
    <View {...REGIAO} style={[estilos.barra, {backgroundColor: c.campoEsc, paddingBottom: 12 + baixo}]}>
      <View style={[estilos.dentro, {paddingHorizontal: lado}]}>{children}</View>
    </View>
  );
}
const estilos = StyleSheet.create({
  barra: {paddingTop: 12, shadowColor: "#000", shadowOffset: {width: 0, height: -2}, shadowOpacity: 0.16, shadowRadius: 0, elevation: 8},
  dentro: {flexDirection: "row", gap: 10, width: "100%", maxWidth: 960, alignSelf: "center"}
});
