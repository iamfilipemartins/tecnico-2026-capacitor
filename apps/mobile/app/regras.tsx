// Entre a escolha do clube e o primeiro jogo: todas as regras, uma a uma (versão web: telaRegras em diretoria.js).
// Começar guarda antes a carreira que estava aberta (trocando de clube) na lista de jogos salvos.
import {ScrollView, View} from "react-native";
import {Redirect, router, useLocalSearchParams} from "expo-router";
import {ANO0, CLUBES} from "@jogo/motor/data/base";
import {BASE, G} from "@jogo/motor/estado";
import {forcaXI} from "@jogo/motor/painel";
import {nomeC} from "@jogo/motor/texto";
import {comecar} from "../src/jogo";
import {UI, abaPadrao, limpar} from "../src/ui";
import {SV, guardarNaLista} from "../src/salvos";
import {Barra, Botao, Cabecalho, Grama, Secao, T, Tela, useLado} from "../src/componentes";
import {Regras} from "../src/telas/regras/Regras";

export default function TelaRegras() {
  const {c: s} = useLocalSearchParams<{c: string}>(), lado = useLado();
  if (!s || !CLUBES[s]) return <Redirect href="/" />;
  const cl = CLUBES[s];
  const comecarJa = () => {
    if (G) { guardarNaLista(G); limpar("passo"); }  // a carreira que estava aberta fica na lista de jogos salvos
    Object.assign(SV, {msg: "", lista: false, apagar: null, baseAntes: null});
    UI.ficha = null; UI.fichaCmp = null;
    comecar(s);
    UI.aba = abaPadrao();  // a escalação, ou o mercado quando a carreira começa na pré-temporada
    router.dismissTo("/jogo");  // trocando de clube, volta à tela do jogo que estava embaixo; senão, abre ela
  };
  return (
    <Tela>
      <ScrollView contentContainerStyle={{flexGrow: 1}}>
        <Cabecalho clube={s} nome={cl.n} linhas={[`Série ${cl.d} de ${ANO0}`, `Força ${forcaXI(BASE, s)}`, "Antes do primeiro apito"]} />
        <Grama>
          <View role="main" style={{paddingHorizontal: lado, paddingBottom: 32, maxWidth: 960, width: "100%", alignSelf: "center"}}>
            <Secao titulo="Como funciona">
              <T muted>Antes do primeiro apito, veja as regras do jogo. Elas também ficam na aba Carreira.</T>
              <Regras />
            </Secao>
          </View>
        </Grama>
      </ScrollView>
      <Barra>
        <Botao pri flex={1} testID="regrasOk" onPress={comecarJa}>{`Começar com ${nomeC(s)}`}</Botao>
        <Botao testID="regrasVolta" onPress={() => router.back()}>Trocar de clube</Botao>
      </Barra>
    </Tela>
  );
}
