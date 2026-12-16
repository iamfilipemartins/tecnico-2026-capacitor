// Seção sobre a grama com o título do caderno de esportes: o texto e um fio até a margem (.bloco > h2 em 03-partida.css)
import type {ReactNode} from "react";
import {StyleSheet, View} from "react-native";
import {T} from "../../componentes";
import {FIXAS} from "../../tema";

export function Bloco({titulo, children}: {titulo?: string; children: ReactNode}) {
  return (
    <View style={estilos.sec}>
      {titulo ? (
        <View style={estilos.cab}>
          <T v="h2" tam={24} style={{flexShrink: 1}}>{titulo}</T>
          <View style={estilos.fio} />
        </View>
      ) : null}
      {children}
    </View>
  );
}
const estilos = StyleSheet.create({
  sec: {marginTop: 26},
  cab: {flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10},
  fio: {flex: 1, minWidth: 24, height: 2, borderRadius: 2, backgroundColor: FIXAS.linhaGiz}
});
