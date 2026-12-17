// Barra de controles do jogo ao vivo, no pé da tela no lugar da barra da casca (sempre no mesmo lugar, mesmo com a lista de
// lances crescendo): Pausar / Continuar / Começar / Começar 2º tempo, Trocas n/5, Pular ao fim e a velocidade; na disputa
// de pênaltis, Pular disputa; na lesão, a dica do painel de trocas. Assistindo, só o botão de pular. Os botões só mudam
// quando a situação muda (a chave de cada um), e o dedo na barra segura o relógio, para o toque não cair em outro botão.
// Versão web: atualizarVivo em vivo.js e os toques em acoes.js
import {StyleSheet, Text, View} from "react-native";
import {festa} from "@jogo/motor/aovivo";
import {SUB} from "@jogo/motor/engine/partida";
import {ladoDe, minhaPartida} from "@jogo/motor/engine/rodada";
import {Barra, Botao} from "../../componentes";
import {useJogo} from "../../jogo";
import {FIXAS, texto, titulo, useCores} from "../../tema";
import {vv} from "./estado";
import {abrirPainel, continuar, mudarVel, pausarVivo, pularAoFim, pularDisp, segurar, soltar} from "./relogio";

/** o toque solta o relógio logo depois da ação */
const com = (f: () => void) => () => { f(); soltar(); };

export function BarraVivo() {
  const G = useJogo()!, c = useCores(), V = G.partida!, P = minhaPartida(G);
  const linha = (filhos: React.ReactNode) => (
    <View style={estilos.linha} onStartShouldSetResponderCapture={() => { segurar(); return false; }} onTouchEnd={soltar} onTouchCancel={soltar}>{filhos}</View>
  );
  if (!P) return <Barra>{linha(<Botao pri flex={1} testID="vivoPular" onPress={com(pularAoFim)}>{V.tipo === "copa" ? "Pular para o fim da fase" : "Pular para o fim do playoff"}</Botao>)}</Barra>;
  if (festa(vv, performance.now())?.rep) return null;  // no replay do gol, só o narrador e a cena
  const m = V.min, L = P.L[ladoDe(P, G.clube)], vel = G.vel || 1, disp = P.penK != null && !!P.pen;
  const bt = {peq: true, style: estilos.bt};
  const velB = (
    <Botao key="vel" testID="vivoVel" rotulo={`Velocidade do jogo: ${vel} vezes`} onPress={com(mudarVel)} {...bt} style={[estilos.bt, estilos.vel]}>
      <Text style={[estilos.velTxt, {color: c.ink}]}>{vel}x</Text>
    </Botao>
  );
  const trocas = <Botao key="trocas" testID="vivoTrocas" flex={1} onPress={com(abrirPainel)} {...bt}>{`Trocas ${L.sub}/${SUB.max}`}</Botao>;
  const pular = <Botao key="pular" testID="vivoPular" flex={1} onPress={com(pularAoFim)} {...bt}>Pular ao fim</Botao>;
  const seguir = (txt: string) => <Botao key={"seguir" + txt} pri testID="vivoSeguir" flex={1.2} onPress={com(continuar)} {...bt}>{txt}</Botao>;
  let filhos;
  if (disp) filhos = vv.pausa ? [seguir("Continuar"), velB] : [<Botao key="disp" pri testID="vivoDisp" flex={1} onPress={com(pularDisp)} {...bt}>Pular disputa</Botao>, velB];
  else if (vv.pausa === "lesao") filhos = [<Text key="dica" style={[estilos.dica, {color: FIXAS.giz2}]}>Escolha quem entra no painel de trocas.</Text>, <Botao key="pular" testID="vivoPular" onPress={com(pularAoFim)} {...bt}>Pular ao fim</Botao>, velB];
  else if (vv.pausa === "intervalo") filhos = [seguir("Começar 2º tempo"), trocas, pular, velB];
  else if (vv.pausa) filhos = [seguir(m === 0 ? "Começar" : "Continuar"), trocas, pular, velB];
  else filhos = [<Botao key="pausa" pri testID="vivoPausa" flex={1.2} onPress={com(pausarVivo)} {...bt}>Pausar</Botao>, trocas, pular, velB];
  return <Barra>{linha(filhos)}</Barra>;
}
const estilos = StyleSheet.create({
  linha: {flex: 1, flexDirection: "row", alignItems: "center", gap: 8},
  bt: {minHeight: 50, paddingHorizontal: 8, borderRadius: 12},
  vel: {width: 52, paddingHorizontal: 0},
  velTxt: {fontFamily: titulo(800), fontSize: 17},
  dica: {flex: 1, fontFamily: texto(400), fontSize: 14, lineHeight: 18}
});
