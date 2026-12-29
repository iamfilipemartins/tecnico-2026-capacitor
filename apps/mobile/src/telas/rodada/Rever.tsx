// Rever os lances do seu jogo depois do apito final: o botão embaixo do placar e a janela com a cena (a mesma do jogo ao vivo, Replay.tsx),
// o placar daquele momento e os botões para voltar, repetir e seguir. Que lances são e a cena de cada um vêm do motor
// (@jogo/motor/rever). Versão web: rever.js
import {useMemo, useState} from "react";
import {Modal, ScrollView, StyleSheet, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {RITMO_CAMPO, type CenaNaTela} from "@jogo/motor/aovivo";
import {cenaParaRever, comoPartida, nomeDoRever, type LanceRever} from "@jogo/motor/rever";
import type {Jogo, JogoFeito} from "@jogo/motor/tipos";
import {Botao, Placar, T} from "../../componentes";
import {SuperficieCtx, useCores} from "../../tema";
import {Cena} from "../aovivo/Replay";

/** "Rever os gols (3)", embaixo do placar */
export function BotaoRever({l, aoAbrir}: {l: LanceRever[]; aoAbrir: (k: number) => void}) {
  const c = useCores(); if (!l.length) return null;
  return <View style={[estilos.botao, {borderTopColor: c.line}]}><Botao peq testID="rever" onPress={() => aoAbrir(0)}>{`▶  ${nomeDoRever(l)}`}</Botao></View>;
}
/** o que houve, por extenso */
function legenda(G: Jogo, j: JogoFeito, x: LanceRever): string {
  const nome = G.P[x.autor].n; if (x.tipo === "pen") return `${nome} ${x.ok ? "converteu" : "perdeu"} a cobrança`; if (x.tipo === "pp") return `${nome} perdeu o pênalti`;
  const [, , , , passe, como] = j.ev[x.i]; return `Gol de ${nome}${como === "pen" ? ", de pênalti" : como === "fal" ? ", de falta" : passe != null && G.P[passe] ? `, com assistência de ${G.P[passe].n}` : ""}`;
}
/** a janela, no lance k (null: fechada) */
export function Rever({G, j, l, k, rot, mudar}: {G: Jogo; j: JogoFeito; l: LanceRever[]; k: number | null; rot: string; mudar: (k: number | null) => void}) {
  const aberta = k != null && !!l[k], fechar = () => mudar(null);
  return (
    <Modal visible={aberta} animationType="slide" onRequestClose={fechar} statusBarTranslucent navigationBarTranslucent aria-label={aberta ? nomeDoRever(l).replace(/ \(.*/, "") : undefined}>
      {aberta ? <Corpo G={G} j={j} l={l} k={k} rot={rot} mudar={mudar} /> : null}
    </Modal>
  );
}
function Corpo({G, j, l, k, rot, mudar}: {G: Jogo; j: JogoFeito; l: LanceRever[]; k: number; rot: string; mudar: (k: number | null) => void}) {
  const c = useCores(), ins = useSafeAreaInsets(), [vez, setVez] = useState(0), x = l[k], disputa = x.tipo === "pen", P = comoPartida(j);
  // a cena começa quando aparece, e de novo a cada De novo
  const rep = useMemo((): CenaNaTela | null => { void vez; const r = cenaParaRever(G, j, x); return r && {rot: r, t0: performance.now(), dur: Math.round(r.dur / RITMO_CAMPO[1])}; }, [G, j, x, vez]);
  return (
    <SuperficieCtx.Provider value="sumula">
      <View style={{flex: 1, backgroundColor: c.bg, paddingBottom: ins.bottom}} accessibilityViewIsModal>
        <View style={[estilos.topo, {paddingTop: 10 + ins.top, paddingLeft: 14 + ins.left, paddingRight: 14 + ins.right, borderBottomColor: c.line}]}>
          <Botao peq testID="rever-fechar" rotulo="Fechar" onPress={() => mudar(null)}>✕ Fechar</Botao>
          <T v="peq" tam={14} muted testID="rever-qual">{`${k + 1} de ${l.length}`}</T>
        </View>
        <ScrollView contentContainerStyle={estilos.corpo}>
          <Placar testID="rever-placar" h={j.h} a={j.a} rot={rot} gh={disputa ? j.gh : x.gh} ga={disputa ? j.ga : x.ga} estado={disputa ? `pênaltis ${x.gh} × ${x.ga}` : `${x.min}'`} />
          <View style={{height: 16}} />
          {rep ? <Cena key={`${k}|${vez}`} G={G} P={P} rep={rep} suspense={false} rever={`Cena do lance: ${legenda(G, j, x)}`} /> : null}
          <T centro tam={16} testID="rever-legenda">{legenda(G, j, x)}</T>
          <View style={estilos.botoes}>
            <Botao flex={1} testID="rever-antes" disabled={!k} onPress={() => mudar(k - 1)}>Anterior</Botao>
            <Botao pri flex={1.2} testID="rever-denovo" onPress={() => setVez(v => v + 1)}>De novo</Botao>
            <Botao flex={1} testID="rever-depois" disabled={k === l.length - 1} onPress={() => mudar(k + 1)}>Próximo</Botao>
          </View>
        </ScrollView>
      </View>
    </SuperficieCtx.Provider>
  );
}
const estilos = StyleSheet.create({
  botao: {alignItems: "center", paddingVertical: 12, paddingHorizontal: 14, borderTopWidth: 1},
  topo: {flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingBottom: 10, borderBottomWidth: 1},
  corpo: {width: "100%", maxWidth: 640, alignSelf: "center", paddingTop: 14, paddingHorizontal: 16, paddingBottom: 40},
  botoes: {flexDirection: "row", gap: 8, marginTop: 14}
});
