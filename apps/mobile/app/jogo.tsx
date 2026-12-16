// O jogo: cabeçalho do clube, as abas (presas no alto ao rolar), o aviso do jogo, a tela da aba e a barra de baixo com
// Salvar, o botão principal e o segundo botão (Ver a Copa ou Começar já). Versão web: render.js e acoes.js.
// Na partida (do Jogar até "Siga para a próxima rodada") não há cabeçalho nem abas, só a tela do jogo: ao vivo enquanto
// G.partida existe (com a barra de controles do jogo no lugar da barra de baixo) e o resumo da rodada depois.
import {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {ActivityIndicator, ScrollView, StyleSheet, View, type LayoutChangeEvent, type ScrollViewInstance, type ViewInstance} from "react-native";
import {Redirect, useFocusEffect} from "expo-router";
import Svg, {Path, Rect} from "react-native-svg";
import {CLUBES} from "@jogo/motor/data/base";
import {numerarClube} from "@jogo/motor/engine/mercado";
import {assistirCopa, podeAssistirCopa, podePularPreTemporada, proximoPasso, pularPreTemporada} from "@jogo/motor/comandos";
import {voltarAoVivo} from "@jogo/motor/aovivo";
import {G as aberto} from "@jogo/motor/estado";
import {minhaPartida} from "@jogo/motor/engine/rodada";
import {linhasPainel, textoBotao, textoSegundoBotao} from "@jogo/motor/painel";
import type {Jogo} from "@jogo/motor/tipos";
import {agir, avisar, depoisDeDesenhar, useJogo} from "../src/jogo";
import {UI, abaAtual, abaPadrao, abasVisiveis, irPara, limpar, mudarUi, naPartida, temNovidadeMercado, type Aba} from "../src/ui";
import {RolagemCtx, type Rolagem} from "../src/rolagem";
import {salvarNaLista} from "../src/salvos";
import {plataforma} from "../src/plataforma";
import {Abas, Aviso, Barra, Botao, Cabecalho, Grama, Tela, mostrarToast, useLado} from "../src/componentes";
import {BarraVivo, TelaAoVivo, TelaCalendario, TelaCarreira, TelaDemissao, TelaEscalacao, TelaMercado, TelaRodada, TelaTabela, aoVoltarAoTopo, iniciarRelogio, vv} from "../src/telas";
import {useCores} from "../src/tema";

const TELAS: Record<Aba, () => React.JSX.Element> = {jogo: TelaRodada, esc: TelaEscalacao, cal: TelaCalendario, merc: TelaMercado, tab: TelaTabela, car: TelaCarreira};

export default function TelaJogo() {
  const G = useJogo(), c = useCores(), [ocupado, setOcupado] = useState(false);
  const lado = useLado();  // margem lateral do conteúdo: max(16, 3vw), como .wrap da versão web
  const rolagem = useRef<ScrollViewInstance>(null), conteudo = useRef<ViewInstance>(null), altura = useRef(0);
  // onde o conteúdo começa dentro da rolagem (abaixo do cabeçalho e das abas) e a altura das abas presas no alto
  const inicio = useRef(0), abasAlt = useRef(0);
  const rol = useMemo<Rolagem>(() => ({
    topo: () => rolagem.current?.scrollTo({y: 0, animated: false}),
    rolarAte: (ref, onde = "meio") => {
      const alvo = ref.current, base = conteudo.current;
      if (!alvo || !base) return;
      alvo.measureLayout(base, (_x: number, ty: number, _w: number, h: number) => {
        // a área visível começa embaixo das abas presas no alto
        const y = inicio.current + ty, vis = altura.current - abasAlt.current;
        const destino = onde === "topo" ? y - abasAlt.current - 12 : y - abasAlt.current - (vis - h) / 2;
        rolagem.current?.scrollTo({y: Math.max(0, destino), animated: true});
      }, () => {});
    }
  }), []);
  // o relógio do jogo ao vivo leva a tela de volta ao placar (continuar, apito final)
  useEffect(() => aoVoltarAoTopo(rol.topo), [rol]);
  // botão voltar do Android: fecha a ficha do jogador; no jogo ao vivo, fecha o painel de trocas ou pausa o jogo (assistindo,
  // não há o que fazer); senão volta para a aba principal
  useFocusEffect(useCallback(() => {
    plataforma.aoVoltar(() => {
      if (UI.ficha != null) { mudarUi(u => { u.ficha = null; u.fichaCmp = null; }); return true; }
      if (aberto?.partida) { if (!minhaPartida(aberto) || !voltarAoVivo(vv)) return false; avisar(); return true; }
      const padrao = abaPadrao();
      if (UI.aba !== padrao && abasVisiveis().includes(padrao)) { irPara(padrao); rol.topo(); return true; }
      return false;
    });
    return () => plataforma.aoVoltar(() => false);
  }, [rol]));
  if (!G) return <Redirect href="/" />;
  if (CLUBES[G.clube]) numerarClube(G, G.clube, false);  // quem chegou ou subiu da base ganha número

  const demitido = !!G.dem && !G.partida && G.modo !== "jogo", partida = naPartida(), aba = abaAtual();
  const Atual = demitido ? TelaDemissao : aba === "jogo" && G.partida ? TelaAoVivo : TELAS[aba];
  if (partida || demitido) abasAlt.current = 0;
  const acao = async (f: (G: Jogo) => void) => { if (ocupado) return; setOcupado(true); await depoisDeDesenhar(() => agir(f)); setOcupado(false); rol.topo(); };
  // botão principal: começa os jogos ao vivo (todos os da rodada andam juntos, minuto a minuto), volta à preparação ou
  // avança o calendário
  const jogar = () => acao(G => {
    const passo = proximoPasso(G);
    if (passo === "jogo") { UI.aba = "jogo"; iniciarRelogio(); return; }
    if (passo !== "preparacao") limpar("passo");
    UI.aba = abaPadrao();
  });
  const segundo = textoSegundoBotao(G);
  const outra = () => acao(G => {
    // assistir à fase da Copa: os jogos ao vivo, depois os resultados e as manchetes
    if (podeAssistirCopa(G)) { assistirCopa(G); UI.aba = "jogo"; iniciarRelogio(); }
    else if (podePularPreTemporada(G)) { limpar("passo"); pularPreTemporada(G); UI.aba = "esc"; }
  });
  const salvarRapido = async () => { mostrarToast(await salvarNaLista()); };
  const filhos = [
    partida ? null : <Cabecalho key="cab" clube={G.clube} nome={CLUBES[G.clube]?.n ?? G.clube} linhas={linhasPainel(G)} />,
    partida || demitido ? null : (
      <View key="abas" onLayout={e => { abasAlt.current = e.nativeEvent.layout.height; }}>
        <Abas abas={abasVisiveis()} atual={aba} aoMudar={a => { irPara(a); rol.topo(); }} ponto={{merc: temNovidadeMercado()}} />
      </View>
    ),
    <View key="grama" style={{flexGrow: 1}} onLayout={e => { inicio.current = e.nativeEvent.layout.y; }}>
      <Grama>
        <View ref={conteudo} role="main" style={[estilos.conteudo, {paddingHorizontal: lado}]} collapsable={false}>
          {G.aviso && !partida ? <Aviso testID="aviso" style={{marginBottom: 2}}>{G.aviso}</Aviso> : null}
          <Atual />
        </View>
      </Grama>
    </View>
  ].filter(Boolean);
  return (
    <Tela>
      <RolagemCtx.Provider value={rol}>
        <ScrollView ref={rolagem} stickyHeaderIndices={partida || demitido ? undefined : [1]} contentContainerStyle={{flexGrow: 1}}
          onLayout={(e: LayoutChangeEvent) => { altura.current = e.nativeEvent.layout.height; }} keyboardShouldPersistTaps="handled">
          {filhos}
        </ScrollView>
      </RolagemCtx.Provider>
      {demitido ? null : G.partida ? <BarraVivo /> : (
        <Barra>
          <Botao testID="salvarRap" rotulo="Salvar jogo" disabled={ocupado} onPress={salvarRapido}>
            <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={c.ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
              <Path d="M5 3h11l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 1-2z" /><Path d="M8 3v5h7V3" /><Rect x={7.5} y={13} width={9} height={6} rx={1} />
            </Svg>
          </Botao>
          <Botao pri flex={1} testID="jogar" disabled={ocupado} onPress={jogar}>{ocupado ? "Jogando…" : textoBotao(G)}</Botao>
          {segundo ? <Botao testID="segundo" disabled={ocupado} onPress={outra}>{segundo}</Botao> : null}
        </Barra>
      )}
      {ocupado ? <View style={estilos.ocupado}><ActivityIndicator size="large" color="#fff" accessibilityLabel="Processando" /></View> : null}
    </Tela>
  );
}
const estilos = StyleSheet.create({
  conteudo: {paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 0, maxWidth: 960, width: "100%", alignSelf: "center"},
  ocupado: {position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(0,0,0,.18)"}
});
