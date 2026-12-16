// Seção da tela: título sobre a grama (h2) e o conteúdo, com o espaço entre seções da versão web (.sec)
import type {ReactNode} from "react";
import {StyleSheet, View, type StyleProp, type ViewStyle} from "react-native";
import {T} from "./T";

export function Secao({titulo, extra, children, style, testID}: {titulo?: string; extra?: ReactNode; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string}) {
  return (
    <View style={[estilos.sec, style]} testID={testID}>
      {titulo || extra ? (
        <View style={estilos.cab}>
          {titulo ? <T v="h2" style={{flex: 1}}>{titulo}</T> : <View style={{flex: 1}} />}
          {extra}
        </View>
      ) : null}
      {children}
    </View>
  );
}
const estilos = StyleSheet.create({
  sec: {marginTop: 26},
  cab: {flexDirection: "row", alignItems: "baseline", gap: 10, marginBottom: 10}
});
