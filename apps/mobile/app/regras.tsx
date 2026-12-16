// Entre a escolha do clube e o primeiro jogo: todas as regras, uma a uma (versão web: telaRegras em diretoria.js)
import {ScrollView, View} from "react-native";
import {Redirect, router, useLocalSearchParams} from "expo-router";
import {CLUBES} from "@jogo/motor/data/base";
import {BASE} from "@jogo/motor/estado";
import {forcaXI} from "@jogo/motor/painel";
import {nomeC} from "@jogo/motor/texto";
import {comecar} from "../src/jogo";
import {UI} from "../src/ui";
import {Barra, Botao, Cabecalho, Grama, Secao, T, Tela} from "../src/componentes";
import {Regras} from "../src/telas/regras/Regras";

export default function TelaRegras() {
  const {c: s} = useLocalSearchParams<{c: string}>();
  if (!s || !CLUBES[s]) return <Redirect href="/" />;
  const cl = CLUBES[s];
  return (
    <Tela>
      <ScrollView contentContainerStyle={{flexGrow: 1}}>
        <Cabecalho clube={s} nome={cl.n} linhas={[`Série ${cl.d} de 2026`, `Força ${forcaXI(BASE, s)}`, "Antes do primeiro apito"]} />
        <Grama>
          <View style={{padding: 16, paddingTop: 0, paddingBottom: 32}}>
            <Secao titulo="Como funciona">
              <T muted>Antes do primeiro apito, veja as regras do jogo. Elas também ficam na aba Carreira.</T>
              <Regras />
            </Secao>
          </View>
        </Grama>
      </ScrollView>
      <Barra>
        <Botao pri flex={1} testID="regrasOk" onPress={() => { UI.aba = "esc"; comecar(s); router.replace("/jogo"); }}>{`Começar com ${nomeC(s)}`}</Botao>
        <Botao testID="regrasVolta" onPress={() => router.back()}>Trocar de clube</Botao>
      </Barra>
    </Tela>
  );
}
