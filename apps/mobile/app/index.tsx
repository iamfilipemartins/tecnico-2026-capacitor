// Começo: escolha do clube (com um jogo aberto, vai direto para ele)
import {useState} from "react";
import {Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {Redirect, router} from "expo-router";
import {CLUBES} from "@jogo/motor/data/base";
import {BASE} from "@jogo/motor/estado";
import {forcaXI} from "@jogo/motor/painel";
import {nomeC} from "@jogo/motor/texto";
import type {Sigla} from "@jogo/motor/tipos";
import {comecar, useJogo} from "../src/jogo";
import {JOGO} from "../src/marca";
import {Cabecalho} from "../src/componentes/Cabecalho";
import {Camisa} from "../src/componentes/Camisa";
import {Botao} from "../src/componentes/Botao";
import {Barra} from "../src/componentes/Barra";
import {Selo} from "../src/componentes/Selo";
import {texto, titulo, useCores} from "../src/tema";

export default function Inicio() {
  const G = useJogo(), c = useCores(), [escolha, setEscolha] = useState<Sigla | null>(null);
  if (G) return <Redirect href="/jogo" />;
  const lista = (d: string) => Object.values(CLUBES).filter(x => x.d === d).map(x => ({...x, f: forcaXI(BASE, x.s)})).sort((a, b) => b.f - a.f);
  return (
    <View style={{flex: 1, backgroundColor: c.bg}}>
      <ScrollView contentContainerStyle={{paddingBottom: 24}}>
        <Cabecalho clube={null} nome={JOGO.nome} linhas={[JOGO.chamada, "Escolha um clube das Séries A ou B de 2026 para começar."]} />
        <View style={estilos.sec}>
          <Text style={[estilos.titulo, {color: c.ink}]} accessibilityRole="header">Escolha seu clube</Text>
          {JOGO.intro ? <Text style={[estilos.p, {color: c.ink}]}>{JOGO.intro}</Text> : null}
          {(["A", "B"] as const).map(d => (
            <View key={d}>
              <Text style={[estilos.serie, {color: c.muted}]} accessibilityRole="header">Série {d}</Text>
              <View style={estilos.clubes}>
                {lista(d).map(x => {
                  const sel = escolha === x.s;
                  return (
                    <Pressable key={x.s} testID={`clube-${x.s}`} accessibilityRole="button" accessibilityState={{selected: sel}} accessibilityLabel={`${x.n}, força ${x.f}`}
                      onPress={() => setEscolha(x.s)} style={[estilos.clube, {borderColor: sel ? c.pitch : c.line, backgroundColor: sel ? c.sel : c.bg}]}>
                      <Camisa s={x.s} tam={30} />
                      <Text style={[estilos.nomeClube, {color: c.ink}]} numberOfLines={2}>{x.n}</Text>
                      <Selo f={x.f} />
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      <Barra>
        <Botao pri flex={1} testID="comecar" disabled={!escolha} onPress={() => { if (!escolha) return; comecar(escolha); router.replace("/jogo"); }}>
          {escolha ? `Começar com ${nomeC(escolha)}` : "Toque em um clube"}
        </Botao>
      </Barra>
    </View>
  );
}
const estilos = StyleSheet.create({
  sec: {paddingHorizontal: 16, marginTop: 22},
  titulo: {fontFamily: titulo(800), fontSize: 30},
  p: {fontFamily: texto(400), fontSize: 16, lineHeight: 24, marginTop: 6},
  serie: {fontFamily: titulo(800), fontSize: 20, marginTop: 20, marginBottom: 8},
  clubes: {flexDirection: "row", flexWrap: "wrap", gap: 8},
  clube: {flexGrow: 1, flexBasis: 150, minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1.5, borderRadius: 12},
  nomeClube: {flex: 1, fontFamily: texto(600), fontSize: 15}
});
