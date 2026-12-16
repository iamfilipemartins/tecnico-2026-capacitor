// Aba Tabela: o resumo da temporada (no fim dela), o seletor Série A / Série B / Copa e a série ou a Copa escolhida.
// A casca abre a aba na competição do próximo jogo (UI.divTab). Versão web: pTab em painel.js
import {View} from "react-native";
import {useJogo} from "../../jogo";
import {UI, mudarUi} from "../../ui";
import {Segmento} from "../../componentes";
import {ResumoTemporada} from "./Resumo";
import {Serie} from "./Serie";
import {Copa} from "./Copa";
import type {Serie as Div} from "./logica";

const OPCOES: {v: Div; rot: string; testID: string}[] = [{v: "A", rot: "Série A", testID: "tab-div-A"}, {v: "B", rot: "Série B", testID: "tab-div-B"}, {v: "C", rot: "Copa", testID: "tab-div-C"}];

export function TelaTabela() {
  const G = useJogo(); if (!G) return <View />;
  const d = UI.divTab;
  return (
    <View>
      {G.fase === "fim" && G.resumo ? <ResumoTemporada /> : null}
      <View style={{marginTop: (G.fase === "fim" && G.resumo) || G.aviso ? 14 : 4}}>
        <Segmento rotulo="Competição" opcoes={OPCOES} valor={d} aoMudar={v => mudarUi(u => { u.divTab = v; })} />
      </View>
      {/* outra série é outra tabela (as listas de baixo chegam logo depois da classificação) */}
      {d === "C" ? <Copa /> : <Serie key={d} d={d} />}
    </View>
  );
}
