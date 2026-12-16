// Notícias do mercado: as suas negociações e as maiores da janela; a lista completa (até 60) fica recolhida. Versão web:
// transfHTML em negociacoes.js; .mtrf, .nmerc e .trf em 07-jogo.css.
import {StyleSheet, View} from "react-native";
import {LIVRE, anoBase} from "@jogo/motor/engine/mercado";
import {noticiaMov} from "@jogo/motor/engine/manchetes";
import {mi} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import type {Jogo} from "@jogo/motor/tipos";
import {Detalhes, T} from "../../componentes";
import {titulo, useCores} from "../../tema";
import {Gr} from "./comuns";

export function Transferencias({G}: {G: Jogo}) {
  const c = useCores(), t = anoBase(G), eu = G.clube, xs = (G.transf || []).filter(x => x[0] === t).slice().reverse();
  if (!xs.length) return null;
  const top = xs.filter(x => x[3] === eu || x[4] === eu).concat(xs.filter(x => x[3] !== eu && x[4] !== eu && x[4] !== LIVRE).sort((a, b) => b[5] - a[5])).slice(0, 6);
  return (
    <Gr titulo="Notícias do mercado" testID="merc-transf">
      <View style={estilos.nmerc}>
        {top.map((x, i) => {
          const n = noticiaMov(G, x), meu = x[3] === eu || x[4] === eu;
          return (
            <View key={i} style={[estilos.li, i > 0 && {borderTopWidth: 1, borderTopColor: c.line}]} accessible accessibilityLabel={n.t}>
              <T v="peq" tam={15} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>{n.ic}</T>
              <T v="peq" tam={15} peso={meu ? 700 : 400} style={{flex: 1}}>{n.t}</T>
            </View>
          );
        })}
      </View>
      <View style={estilos.det}>
        <Detalhes mini resumo={`Todas as movimentações (${xs.length})`} testID="merc-transf-todas">
          <View style={estilos.trf}>
            {xs.slice(0, 60).map(([, r, id, de, para, v, emp], i) => {
              const p = G.P[id], meu = de === eu || para === eu;
              const txt = `${de === LIVRE ? "sem clube" : nomeC(de)} → ${para === LIVRE ? "dispensado" : nomeC(para)} · ${r ? `depois da rodada ${r}` : "pré-temporada"}`;
              return (
                <View key={i} style={[estilos.trfL, i > 0 && {borderTopWidth: 1, borderTopColor: c.line}]} accessible accessibilityLabel={`${p.n}: ${txt}, ${v ? mi(v) : emp ? "empréstimo" : "livre"}`}>
                  <View style={{flex: 1, minWidth: 0}}>
                    <T peso={meu ? 800 : 600} numberOfLines={1}>{p.n}</T>
                    <T v="mini" muted numberOfLines={1}>{txt}</T>
                  </View>
                  <T style={estilos.v} num>{v ? mi(v) : emp ? "empréstimo" : "livre"}</T>
                </View>
              );
            })}
          </View>
        </Detalhes>
      </View>
    </Gr>
  );
}

const estilos = StyleSheet.create({
  nmerc: {paddingHorizontal: 12, paddingTop: 4, paddingBottom: 6},
  li: {flexDirection: "row", alignItems: "baseline", gap: 10, paddingVertical: 9},
  det: {paddingHorizontal: 12, paddingBottom: 4},
  trf: {paddingHorizontal: 12, paddingBottom: 4},
  trfL: {flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8},
  v: {fontFamily: titulo(800), fontSize: 17}
});
