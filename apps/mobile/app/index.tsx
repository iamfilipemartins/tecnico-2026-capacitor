// Começo: escolha do clube (com um jogo aberto, vai direto para ele). Versão web: inicio() em diretoria.js.
// Depois da escolha vêm as regras (app/regras.tsx) e o primeiro jogo.
import {useState} from "react";
import {Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {Redirect, router} from "expo-router";
import {CLUBES} from "@jogo/motor/data/base";
import {BASE} from "@jogo/motor/estado";
import {forcaXI} from "@jogo/motor/painel";
import {nomeC} from "@jogo/motor/texto";
import type {Sigla} from "@jogo/motor/tipos";
import {useJogo} from "../src/jogo";
import {JOGO} from "../src/marca";
import {Barra, Botao, Cabecalho, Camisa, Grama, Secao, Selo, T, Tela} from "../src/componentes";
import {FIXAS, SOMBRA, texto, useCores} from "../src/tema";

export default function Inicio() {
  const G = useJogo(), c = useCores(), [escolha, setEscolha] = useState<Sigla | null>(null);
  if (G) return <Redirect href="/jogo" />;
  const lista = (d: string) => Object.values(CLUBES).filter(x => x.d === d).map(x => ({...x, f: forcaXI(BASE, x.s)})).sort((a, b) => b.f - a.f);
  return (
    <Tela>
      <ScrollView contentContainerStyle={{flexGrow: 1}}>
        <Cabecalho clube={null} nome={JOGO.nome} linhas={[JOGO.chamada, "Escolha um clube das Séries A ou B de 2026 para começar."]} />
        <Grama>
          <View style={estilos.conteudo}>
            <Secao titulo="Escolha seu clube">
              {JOGO.intro ? <T style={{marginTop: -4}}>{JOGO.intro}</T> : null}
              <T muted style={{marginTop: 6}}>O selo mostra a força do time titular.</T>
            </Secao>
            {(["A", "B"] as const).map(d => (
              <View key={d}>
                <T v="h3" style={estilos.serie}>Série {d}</T>
                <View style={estilos.clubes}>
                  {lista(d).map(x => {
                    const sel = escolha === x.s;
                    return (
                      <Pressable key={x.s} testID={`clube-${x.s}`} accessibilityRole="button" accessibilityState={{selected: sel}} accessibilityLabel={`${x.n}, força ${x.f}`}
                        onPress={() => setEscolha(x.s)} style={[estilos.clube, SOMBRA, {backgroundColor: c.bg}, sel && estilos.sel]}>
                        <Camisa s={x.s} tam={28} />
                        <Text style={[estilos.nomeClube, {color: c.ink}, !/[ -]/.test(x.n) && x.n.length > 10 && {fontSize: 13.5}]} numberOfLines={2}>{x.n}</Text>
                        <Selo f={x.f} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        </Grama>
      </ScrollView>
      <Barra>
        <Botao pri flex={1} testID="comecar" disabled={!escolha} onPress={() => { if (escolha) router.push({pathname: "/regras", params: {c: escolha}}); }}>
          {escolha ? `Começar com ${nomeC(escolha)}` : "Toque em um clube"}
        </Botao>
      </Barra>
    </Tela>
  );
}
const estilos = StyleSheet.create({
  conteudo: {paddingHorizontal: 16, paddingBottom: 32, maxWidth: 960, width: "100%", alignSelf: "center"},
  serie: {marginTop: 22, marginBottom: 8},
  clubes: {flexDirection: "row", flexWrap: "wrap", gap: 6},
  clube: {flexGrow: 1, flexBasis: 156, height: 54, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 10, paddingRight: 8, borderRadius: 10},
  sel: {borderWidth: 3, borderColor: FIXAS.acc, paddingLeft: 7, paddingRight: 5},
  nomeClube: {flex: 1, fontFamily: texto(600), fontSize: 15, lineHeight: 18}
});
