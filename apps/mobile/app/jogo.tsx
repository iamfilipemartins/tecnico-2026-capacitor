// O jogo: cabeçalho do clube, aviso, resultados da última rodada e a tabela da série, com o botão principal.
// Por enquanto (fase 2) os jogos são simulados de uma vez, sem o jogo ao vivo.
import {useState} from "react";
import {ActivityIndicator, ScrollView, StyleSheet, Text, View} from "react-native";
import {Redirect} from "expo-router";
import {CLUBES} from "@jogo/motor/data/base";
import {classificacao} from "@jogo/motor/engine/tabela";
import {divDe} from "@jogo/motor/engine/temporada";
import {assistirCopa, decidirPenaltis, fecharJogos, podeAssistirCopa, podePularPreTemporada, proximoPasso, pularPreTemporada, simularAteOFim} from "@jogo/motor/comandos";
import {linhasPainel, textoBotao, textoSegundoBotao} from "@jogo/motor/painel";
import {nomeC} from "@jogo/motor/texto";
import type {JogoFeito, Jogo} from "@jogo/motor/tipos";
import {agir, depoisDeDesenhar, useJogo} from "../src/jogo";
import {Cabecalho} from "../src/componentes/Cabecalho";
import {Camisa} from "../src/componentes/Camisa";
import {Botao} from "../src/componentes/Botao";
import {Barra} from "../src/componentes/Barra";
import {type Cores, texto, titulo, useCores} from "../src/tema";

/** os jogos do dia até o fim e fechados, como o "pular para o fim" da versão web */
function jogarTudo(G: Jogo) { simularAteOFim(G); decidirPenaltis(G); fecharJogos(G); }

export default function TelaJogo() {
  const G = useJogo(), c = useCores(), [ocupado, setOcupado] = useState(false);
  if (!G) return <Redirect href="/" />;
  const acao = async (f: (G: Jogo) => void) => { if (ocupado) return; setOcupado(true); await depoisDeDesenhar(() => agir(f)); setOcupado(false); };
  // botão principal: começa os jogos (e joga até o fim), volta à preparação ou avança o calendário
  const jogar = () => acao(G => { if (proximoPasso(G) === "jogo") jogarTudo(G); });
  const segundo = textoSegundoBotao(G);
  const outra = () => acao(G => { if (podeAssistirCopa(G)) { assistirCopa(G); jogarTudo(G); } else if (podePularPreTemporada(G)) pularPreTemporada(G); });
  return (
    <View style={{flex: 1, backgroundColor: c.bg}}>
      <ScrollView contentContainerStyle={{paddingBottom: 24}}>
        <Cabecalho clube={G.clube} nome={CLUBES[G.clube]?.n ?? G.clube} linhas={linhasPainel(G)} />
        {G.aviso ? <Text style={[estilos.aviso, {backgroundColor: c.aviso, color: c.ink}]} accessibilityRole="alert">{G.aviso}</Text> : null}
        {G.modo === "jogo" && G.ult ? <Resultados G={G} c={c} /> : null}
        {G.fase !== "mercado" ? <Tabela G={G} c={c} /> : null}
      </ScrollView>
      <Barra>
        {segundo ? <Botao testID="segundo" disabled={ocupado} onPress={outra}>{segundo}</Botao> : null}
        <Botao pri flex={1} testID="jogar" disabled={ocupado} onPress={jogar}>{ocupado ? "Jogando…" : textoBotao(G)}</Botao>
      </Barra>
      {ocupado ? <View style={estilos.ocupado} accessibilityLabel="Processando"><ActivityIndicator size="large" color={c.pitch} /></View> : null}
    </View>
  );
}

function Resultados({G, c}: {G: Jogo; c: Cores}) {
  const d = divDe(G, G.clube) as "A" | "B", u = G.ult!, todos = u[d]?.length ? u[d] : [...u.A, ...u.B];
  // o seu jogo primeiro
  const jogos = [...todos].sort((x, y) => +(y.h === G.clube || y.a === G.clube) - +(x.h === G.clube || x.a === G.clube));
  return (
    <View style={estilos.sec} testID="resultados">
      <Text style={[estilos.h2, {color: c.ink}]} accessibilityRole="header">{u.rot}</Text>
      {jogos.map((j, i) => <Placar key={i} j={j} meu={j.h === G.clube || j.a === G.clube} c={c} />)}
    </View>
  );
}
function Placar({j, meu, c}: {j: JogoFeito; meu: boolean; c: Cores}) {
  return (
    <View style={[estilos.placar, {borderColor: c.line, backgroundColor: meu ? c.sel : "transparent"}]} accessibilityLabel={`${nomeC(j.h)} ${j.gh}, ${nomeC(j.a)} ${j.ga}`}>
      <View style={[estilos.lado, {justifyContent: "flex-end"}]}><Text style={[estilos.time, {color: c.ink, textAlign: "right"}]} numberOfLines={1}>{nomeC(j.h)}</Text><Camisa s={j.h} tam={22} /></View>
      <Text style={[estilos.gols, {color: c.ink}]}>{j.gh} × {j.ga}</Text>
      <View style={estilos.lado}><Camisa s={j.a} tam={22} /><Text style={[estilos.time, {color: c.ink}]} numberOfLines={1}>{nomeC(j.a)}</Text></View>
    </View>
  );
}
function Tabela({G, c}: {G: Jogo; c: Cores}) {
  const d = divDe(G, G.clube), t = classificacao(G, d);
  return (
    <View style={estilos.sec} testID="tabela">
      <Text style={[estilos.h2, {color: c.ink}]} accessibilityRole="header">Série {d}</Text>
      <View style={[estilos.linhaTab, {borderBottomColor: c.line}]}>
        <Text style={[estilos.cab, estilos.pos, {color: c.muted}]}>#</Text><Text style={[estilos.cab, {flex: 1, color: c.muted}]}>Clube</Text>
        {["P", "J", "SG"].map(x => <Text key={x} style={[estilos.cab, estilos.num, {color: c.muted}]}>{x}</Text>)}
      </View>
      {t.map((x, i) => {
        const eu = x.s === G.clube;
        return (
          <View key={x.s} style={[estilos.linhaTab, {borderBottomColor: c.line, backgroundColor: eu ? c.sel : "transparent"}]} accessibilityLabel={`${i + 1}º ${nomeC(x.s)}, ${x.p} pontos em ${x.j} jogos, saldo ${x.sg}`}>
            <Text style={[estilos.pos, estilos.cel, {color: c.muted}]}>{i + 1}</Text>
            <View style={estilos.clubeTab}><Camisa s={x.s} tam={20} /><Text style={[estilos.cel, {color: c.ink, fontFamily: texto(eu ? 700 : 500)}]} numberOfLines={1}>{nomeC(x.s)}</Text></View>
            <Text style={[estilos.cel, estilos.num, {color: c.ink, fontFamily: texto(700)}]}>{x.p}</Text>
            <Text style={[estilos.cel, estilos.num, {color: c.muted}]}>{x.j}</Text>
            <Text style={[estilos.cel, estilos.num, {color: c.muted}]}>{x.sg > 0 ? `+${x.sg}` : x.sg}</Text>
          </View>
        );
      })}
    </View>
  );
}
const estilos = StyleSheet.create({
  aviso: {marginHorizontal: 16, marginTop: 16, padding: 12, borderRadius: 12, overflow: "hidden", fontFamily: texto(400), fontSize: 15, lineHeight: 21},
  sec: {paddingHorizontal: 16, marginTop: 22},
  h2: {fontFamily: titulo(800), fontSize: 24, marginBottom: 8},
  placar: {flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, paddingHorizontal: 8, borderBottomWidth: 1, borderRadius: 8},
  lado: {flex: 1, flexDirection: "row", alignItems: "center", gap: 6},
  time: {flex: 1, fontFamily: texto(600), fontSize: 14.5},
  gols: {minWidth: 56, textAlign: "center", fontFamily: titulo(800), fontSize: 20, fontVariant: ["tabular-nums"]},
  linhaTab: {flexDirection: "row", alignItems: "center", minHeight: 36, borderBottomWidth: 1, paddingHorizontal: 4},
  cab: {fontFamily: texto(600), fontSize: 13},
  cel: {fontFamily: texto(400), fontSize: 14.5, fontVariant: ["tabular-nums"]},
  pos: {width: 26},
  num: {width: 38, textAlign: "right"},
  clubeTab: {flex: 1, flexDirection: "row", alignItems: "center", gap: 6},
  ocupado: {position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,.12)"}
});
