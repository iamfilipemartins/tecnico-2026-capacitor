// As regras do jogo em tópicos (texto no motor: packages/motor/src/regras.ts), numa súmula
import {StyleSheet, View} from "react-native";
import {REGRAS} from "@jogo/motor/regras";
import {JOGO} from "../../marca";
import {Cartao, T} from "../../componentes";

export function Regras() {
  return (
    <Cartao style={{marginTop: 14}} testID="regras">
      {JOGO.intro ? <T style={{marginBottom: 6}}>{JOGO.intro}</T> : null}
      {REGRAS.map(([t, itens]) => (
        <View key={t} style={estilos.regra}>
          <T v="h3">{t}</T>
          {itens.map((i, k) => (
            <View key={k} style={estilos.item}>
              <T v="peq" muted aria-hidden>•</T>
              <T v="peq" style={{flex: 1}}>{i}</T>
            </View>
          ))}
        </View>
      ))}
    </Cartao>
  );
}
const estilos = StyleSheet.create({
  regra: {marginTop: 12},
  item: {flexDirection: "row", gap: 8, marginTop: 6}
});
