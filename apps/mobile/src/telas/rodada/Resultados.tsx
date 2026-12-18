// Lista de resultados (rodada da A e da B, fase da Copa): mandante | placar | visitante, com o agregado e os pênaltis
// embaixo do placar; o jogo do seu clube em destaque. Ao vivo (fase 4), agora = minuto: o placar de quem acabou de
// marcar fica verde. Versão web: listaRes e notasRes em resumos.js, .res em 03-partida.css e 07-jogo.css
import {StyleSheet, Text, View} from "react-native";
import {nomeC} from "@jogo/motor/texto";
import type {Sigla} from "@jogo/motor/tipos";
import {SOMBRA, SuperficieCtx, texto, titulo, useCores} from "../../tema";
import {useLinhasGuardadas} from "../../linhas";
import {Sw} from "./Marcas";
import {notasRes, type LinhaRes} from "./logica";

// as colunas (mandante, placar, visitante) têm largura fixa: as letras crescem até 1,3x com a fonte do sistema
export function Resultados({jogos, clube, agora, testID}: {jogos: LinhaRes[]; clube: Sigla; agora?: number; testID?: string}) {
  const c = useCores(), guarda = useLinhasGuardadas();  // ao vivo, só redesenha o jogo que mudou
  return (
    <SuperficieCtx.Provider value="sumula">
      <View testID={testID} style={[estilos.res, SOMBRA, {backgroundColor: c.bg}]}>
        {jogos.map((j, i) => {
          const ns = notasRes(j), eu = j.h === clube || j.a === clube, gol = agora != null && !!j.ev?.some(e => e[1] === "gol" && e[0] >= agora - 2);
          const nome = [estilos.nome, {color: c.ink}, eu && estilos.eu];
          return guarda(`${j.h}-${j.a}`, [j.gh, j.ga, ns.join("|"), gol, eu, i > 0, c], (
            <View key={`${j.h}-${j.a}`} accessible accessibilityLabel={`${nomeC(j.h)} ${j.gh} × ${j.ga} ${nomeC(j.a)}${ns.length ? `, ${ns.join(", ")}` : ""}`}
              style={[estilos.li, ns.length ? estilos.lpen : null, i > 0 && {borderTopWidth: 1, borderTopColor: c.line}, eu && {backgroundColor: c.panel}]}>
              <View style={[estilos.lado, {justifyContent: "flex-end"}]}><Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[nome, {flexShrink: 1}]}>{nomeC(j.h)}</Text><Sw s={j.h} h={j.h} a={j.a} /></View>
              <View style={estilos.r}>
                <Text maxFontSizeMultiplier={1.3} style={[estilos.placar, {color: gol ? c.win : c.ink}, ns.length ? {lineHeight: 20} : null]}>{j.gh} × {j.ga}</Text>
                {ns.map(t => <Text maxFontSizeMultiplier={1.3} key={t} style={[estilos.nota, {color: c.muted}]}>{t}</Text>)}
              </View>
              <View style={estilos.lado}><Sw s={j.a} h={j.h} a={j.a} /><Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={[nome, {flexShrink: 1}]}>{nomeC(j.a)}</Text></View>
            </View>
          ));
        })}
      </View>
    </SuperficieCtx.Provider>
  );
}
const estilos = StyleSheet.create({
  res: {borderRadius: 18, paddingVertical: 2, paddingHorizontal: 12},
  li: {flexDirection: "row", alignItems: "center", gap: 8, height: 34},
  lpen: {height: "auto", minHeight: 34, paddingVertical: 4},
  lado: {flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center"},
  nome: {fontFamily: texto(400), fontSize: 15},
  eu: {fontFamily: texto(700)},
  r: {width: 51, alignItems: "center"},
  placar: {fontFamily: titulo(800), fontSize: 18, fontVariant: ["tabular-nums"]},
  nota: {fontFamily: texto(600), fontSize: 10.5, lineHeight: 12}
});
