// Aba Mercado: o recado da última ação, o caixa, os contratos que terminam, os investimentos, o patrocínio, as negociações,
// e a escolha entre o seu elenco e a busca de jogadores; no fim, as notícias do mercado. A ficha do jogador abre por cima.
// Versão web: pMerc em ficha.js e as ações da aba em acoes.js.
import {useEffect, useRef} from "react";
import {Dimensions, View, useWindowDimensions, type ViewInstance} from "react-native";
import {Aviso, Segmento, mostrarToast} from "../../componentes";
import {useJogo} from "../../jogo";
import {mudarMv, mv, type AbaMerc} from "./estado";
import {Caixa} from "./caixa";
import {Investir} from "./investir";
import {Contratos, Patrocinio} from "./patrocinio";
import {Negociacoes} from "./negociacoes";
import {ElencoMerc} from "./elenco";
import {Busca} from "./busca";
import {Transferencias} from "./transf";
import {Ficha} from "./ficha";

const ABAS: {v: AbaMerc; rot: string; testID: string}[] = [{v: "elenco", rot: "Seu elenco", testID: "merc-aba-elenco"}, {v: "buscar", rot: "Buscar jogadores", testID: "merc-aba-buscar"}];

export function TelaMercado() {
  const G = useJogo(), larg = Math.min(useWindowDimensions().width, 960) - 32, avisoRef = useRef<ViewInstance>(null);
  // o recado aparece uma vez: o próximo desenho já não o mostra; fora da tela (o jogador tocou lá embaixo), vira um toast
  const msg = mv.msg;
  useEffect(() => {
    if (!msg) return;
    mv.msg = "";
    avisoRef.current?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
      if (y + h < 80 || y > Dimensions.get("window").height - 100) mostrarToast(msg, 7000);
    });
  });
  // entrar na aba apaga o lembrete (o ponto na aba)
  useEffect(() => { if (G?.lembra) G.lembra = 0; });
  if (!G) return <View />;
  return (
    <View testID="merc">
      {msg ? <View ref={avisoRef} collapsable={false} style={{marginTop: G.aviso ? 14 : 0}}><Aviso testID="merc-msg">{msg}</Aviso></View> : null}
      <Caixa G={G} topo={msg || G.aviso ? 26 : 14} />
      <Contratos G={G} />
      <Investir G={G} />
      <Patrocinio G={G} />
      <Negociacoes G={G} />
      <View style={{marginTop: 16, marginBottom: 4}}>
        <Segmento rotulo="Mercado" opcoes={ABAS} valor={mv.aba} min={(larg - 8) / 2} aoMudar={a => mudarMv(m => { m.aba = a; m.sel = null; m.conf = null; })} />
      </View>
      {mv.aba === "elenco" ? <ElencoMerc G={G} /> : <Busca G={G} />}
      <Transferencias G={G} />
      <Ficha G={G} />
    </View>
  );
}
