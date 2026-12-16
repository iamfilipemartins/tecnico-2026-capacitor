// Começo: escolha do clube (com um jogo aberto, vai direto para ele) e "Já tem um jogo?", com a lista de jogos salvos,
// o arquivo e o código do jogo. Com ?trocar=1 (Novo jogo / trocar de clube, na aba Carreira) a escolha aparece mesmo com
// um jogo aberto, com "Voltar ao jogo atual". Versão web: inicio() em diretoria.js.
// Depois da escolha vêm as regras (app/regras.tsx) e o primeiro jogo.
import {useState} from "react";
import {Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {Redirect, router, useLocalSearchParams} from "expo-router";
import {ANO0, CLUBES} from "@jogo/motor/data/base";
import {BASE, EM, setBASE} from "@jogo/motor/estado";
import {forcaXI} from "@jogo/motor/painel";
import {nomeC} from "@jogo/motor/texto";
import {textoSerieCInicio} from "@jogo/motor/consultas";
import type {Sigla} from "@jogo/motor/tipos";
import {useJogo} from "../src/jogo";
import {JOGO} from "../src/marca";
import {SV, listaJogos} from "../src/salvos";
import {Aviso, Barra, Botao, Cabecalho, Camisa, Cartao, Detalhes, Grama, Secao, Selo, T, Tela, useLado} from "../src/componentes";
import {ColarCodigo, ListaJogos, Recado} from "../src/telas/carreira/Salvos";
import {FIXAS, SOMBRA, texto, useCores} from "../src/tema";

export default function Inicio() {
  const lado = useLado();
  const G = useJogo(), c = useCores(), [escolha, setEscolha] = useState<Sigla | null>(null), {trocar} = useLocalSearchParams<{trocar?: string}>();
  const [aberto, setAberto] = useState(() => listaJogos().length > 0), trocando = !!G && trocar === "1";
  if (G && !trocando) return <Redirect href="/jogo" />;
  const lista = (d: string) => Object.values(CLUBES).filter(x => x.d === d).map(x => ({...x, f: forcaXI(BASE, x.s)})).sort((a, b) => b.f - a.f);
  // abriu um jogo: sem jogo antes, o Redirect leva para ele; trocando, volta para a tela do jogo (que já está embaixo)
  const aoAbrir = () => { if (trocando) router.dismissTo("/jogo"); };
  const voltar = () => {
    if (SV.baseAntes) { setBASE(SV.baseAntes); SV.baseAntes = null; }  // elencos importados e não usados
    if (router.canGoBack()) router.back(); else router.replace("/jogo");
  };
  return (
    <Tela>
      <ScrollView contentContainerStyle={{flexGrow: 1}} keyboardShouldPersistTaps="handled">
        <Cabecalho clube={null} nome={JOGO.nome} linhas={[JOGO.chamada, `Escolha um clube das Séries A ou B de ${ANO0} para começar.`]} />
        <Grama>
          <View role="main" style={[estilos.conteudo, {paddingHorizontal: lado}]}>
            <Secao titulo="Escolha seu clube">
              {JOGO.intro ? <T style={{marginTop: -4}}>{JOGO.intro}</T> : null}
              {EM.salvoIncompat && !trocando ? <Aviso style={{marginTop: 6}}>Os elencos foram atualizados e o jogo salvo anterior, de uma versão mais antiga, não pode continuar: escolha um clube para começar de novo.</Aviso> : null}
              <T muted style={{marginTop: 6}}>O selo mostra a força média do time titular.{trocando ? " Começar um novo jogo substitui o progresso atual." : ""}</T>
            </Secao>
            <Cartao style={[estilos.carregar, aberto && {paddingBottom: 12}]}>
              <Detalhes resumo="Já tem um jogo? Abra um jogo salvo" aberto={aberto} aoMudar={setAberto} testID="inicio-abrir">
                {trocando ? <T muted>O jogo atual fica guardado na lista antes de abrir outro.</T> : null}
                <Recado />
                <ListaJogos aoAbrir={aoAbrir} />
                <View style={{marginTop: 10}}>
                  <Detalhes resumo="Tenho um código em vez do arquivo" testID="inicio-codigo"><ColarCodigo aoAbrir={aoAbrir} /></Detalhes>
                </View>
              </Detalhes>
            </Cartao>
            {(["A", "B"] as const).map(d => (
              <View key={d}>
                <T v="h3" style={estilos.serie}>Série {d}</T>
                <View style={estilos.clubes} role="radiogroup" aria-label={`Clubes da Série ${d}`}>
                  {lista(d).map(x => {
                    const sel = escolha === x.s;
                    return (
                      <Pressable key={x.s} testID={`clube-${x.s}`} accessibilityRole="radio" aria-checked={sel} accessibilityLabel={`${x.n}, ${x.f} de força`}
                        onPress={() => setEscolha(x.s)} style={[estilos.clube, SOMBRA, {backgroundColor: c.bg}, sel && estilos.sel]}>
                        <Camisa s={x.s} tam={28} />
                        <Text style={[estilos.nomeClube, {color: c.ink}, !/[ -]/.test(x.n) && x.n.length > 10 && {fontSize: 13.5}]} numberOfLines={2} maxFontSizeMultiplier={1.3}>{x.n}</Text>
                        <Selo f={x.f} />
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
            {textoSerieCInicio() ? <T muted style={{marginTop: 14}} testID="inicio-serie-c">{textoSerieCInicio()}</T> : null}
          </View>
        </Grama>
      </ScrollView>
      <Barra>
        <Botao pri flex={1} testID="comecar" disabled={!escolha} onPress={() => { if (escolha) router.push({pathname: "/regras", params: {c: escolha}}); }}>
          {escolha ? `Começar com ${nomeC(escolha)}` : "Toque em um clube"}
        </Botao>
        {trocando ? <Botao testID="voltar" onPress={voltar}>Voltar ao jogo atual</Botao> : null}
      </Barra>
    </Tela>
  );
}
const estilos = StyleSheet.create({
  conteudo: {paddingHorizontal: 16, paddingBottom: 32, maxWidth: 960, width: "100%", alignSelf: "center"},
  carregar: {marginTop: 16, borderRadius: 16, paddingVertical: 0, paddingHorizontal: 14},
  serie: {marginTop: 22, marginBottom: 8},
  clubes: {flexDirection: "row", flexWrap: "wrap", gap: 6},
  clube: {flexGrow: 1, flexBasis: 156, minHeight: 54, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 10, paddingRight: 8, borderRadius: 10},
  sel: {borderWidth: 3, borderColor: FIXAS.acc, paddingLeft: 7, paddingRight: 5},
  nomeClube: {flex: 1, fontFamily: texto(600), fontSize: 15, lineHeight: 18}
});
