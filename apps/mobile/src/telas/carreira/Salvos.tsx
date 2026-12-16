// A lista de jogos salvos (abrir, apagar com confirmação, abrir um arquivo do aparelho) e o campo para colar um código,
// na aba Carreira (Opções) e no começo do app. Versão web: listaHTML e confApagarHTML em jogos-salvos.js, colarCodigo
// em painel.js. Depois de abrir um jogo, aoAbrir leva para a tela do jogo.
import {useState} from "react";
import {Platform, StyleSheet, TextInput, View} from "react-native";
import {G} from "@jogo/motor/estado";
import {nomeC} from "@jogo/motor/texto";
import {SV, abrirDaLista, apagarDaLista, carregarCodigo, escolherArquivo, listaJogos, momentoJogo, mudarSv, type ItemLista} from "../../salvos";
import {depoisDeDesenhar} from "../../jogo";
import {Botao, Camisa, T, comAlfa} from "../../componentes";
import {useCores} from "../../tema";

const dois = (n: number) => String(n).padStart(2, "0");
/** "16/12, 06:11" */
const hora = (t: number) => { const d = new Date(t); return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}, ${dois(d.getHours())}:${dois(d.getMinutes())}`; };
/** toques logo depois de abrir a confirmação de apagar são ignorados: um toque duplo não cai em outro botão */
const cedo = () => Date.now() - SV.desde < 450;
const recado = (m: string) => mudarSv(s => { s.msg = m; });

/** abre um jogo (da lista, de um arquivo ou de um código): "Abrindo…" na tela antes da conta, o erro no recado */
function abrir(f: () => string | null, aoAbrir: () => void) {
  recado("Abrindo…");
  void depoisDeDesenhar(() => { const e = f(); if (e) recado(e); else aoAbrir(); });
}

/** o recado da última ação (abrir, salvar, gerar código) */
export function Recado() {
  return SV.msg ? <T muted accessibilityLiveRegion="polite" style={{marginTop: 6}}>{SV.msg}</T> : <View accessibilityLiveRegion="polite" />;
}

export function ListaJogos({aoAbrir}: {aoAbrir: () => void}) {
  const xs = listaJogos();
  const arquivo = async () => {
    try { const t = await escolherArquivo(); if (t != null) abrir(() => carregarCodigo(t), aoAbrir); }
    catch (e) { recado(e instanceof Error ? e.message : "Não consegui ler esse arquivo. Tente abri-lo de novo."); }
  };
  return (
    <View style={{marginTop: 10}} testID="listaJogos">
      <T v="h3" tam={17} style={{marginBottom: 4}}>Jogos salvos</T>
      {xs.length ? xs.map((x, i) => <Slot key={x.cid} x={x} i={i} aoAbrir={aoAbrir} />)
        : <T muted>Nenhum jogo salvo ainda.{G ? " Toque em “Salvar jogo” para guardar esta carreira aqui." : ""}</T>}
      <T muted style={{marginTop: 12, marginBottom: 6}}>De um arquivo do aparelho (salvo em outra versão ou em outro aparelho):</T>
      <View style={[estilos.tools, {marginTop: 8}]}><Botao testID="abrirArquivo" onPress={() => void arquivo()}>Abrir arquivo do jogo</Botao></View>
    </View>
  );
}

// uma carreira: o clube, o momento, o código e quando foi salva; Abrir e Apagar (o primeiro toque em Apagar só abre a
// confirmação: apaga com "Apagar" dentro dela, "Cancelar" fecha)
function Slot({x, i, aoAbrir}: {x: ItemLista; i: number; aoAbrir: () => void}) {
  const c = useCores(), aberta = !!G && x.cid === G.cid, conf = SV.apagar === x.cid;
  const momento = momentoJogo(x);
  return (
    <View style={[estilos.slot, {borderTopColor: c.line}]} accessibilityLabel={`${nomeC(x.clube)}, ${momento}, carreira ${x.cid}, salvo em ${hora(x.t)}${aberta ? ", é a carreira aberta" : ""}`}>
      <View style={estilos.slotI}>
        <View style={{paddingTop: 3}}><Camisa s={x.clube} tam={17} /></View>
        <View style={{flex: 1}}>
          <T peso={700}>{nomeC(x.clube)}</T>
          <T v="peq">{momento}</T>
          <T v="mini" muted>Carreira {x.cid} · salvo em {hora(x.t)}{aberta ? " · é a carreira aberta" : ""}</T>
        </View>
      </View>
      {conf ? (
        <View accessibilityRole="alert" accessibilityLabel="Confirmar: apagar jogo salvo" style={[estilos.conf, {borderColor: c.loss, backgroundColor: comAlfa(c.loss, 0.12)}]}>
          <T v="peq" tam={14.5} style={{marginBottom: 10}}>
            <T v="peq" tam={14.5} peso={700}>Apagar este jogo salvo?</T> {nomeC(x.clube)}, {momento.replace(/^./, l => l.toLowerCase())} (carreira {x.cid}) sai da lista deste aparelho e não dá para recuperar.
            {aberta ? " É a carreira aberta: ela continua aberta e volta à lista quando você salvar de novo." : ""} Arquivos .json guardados no aparelho não são apagados.
          </T>
          <View style={[estilos.tools, {justifyContent: "flex-end"}]}>
            <Botao peq testID={`slot-nao-${i}`} onPress={() => mudarSv(s => { s.apagar = null; })}>Cancelar</Botao>
            <Botao peq perigo testID={`slot-ok-${i}`} onPress={() => { if (cedo() || SV.apagar !== x.cid) return; apagarDaLista(x.cid); mudarSv(s => { s.apagar = null; }); }}>Apagar</Botao>
          </View>
        </View>
      ) : (
        <View style={estilos.slotB}>
          <Botao pri peq testID={`slot-${i}`} style={estilos.slotBt} onPress={() => { if (!cedo()) abrir(() => abrirDaLista(x.cid), aoAbrir); }}>Abrir</Botao>
          <Botao peq testID={`slot-apagar-${i}`} style={estilos.slotBt} onPress={() => { if (!cedo()) mudarSv(s => { s.apagar = x.cid; s.desde = Date.now(); }); }}>Apagar</Botao>
        </View>
      )}
    </View>
  );
}

/** o campo para colar o código do jogo e o botão que carrega */
export function ColarCodigo({aoAbrir}: {aoAbrir: () => void}) {
  const [txt, setTxt] = useState("");
  return (
    <View>
      <CampoTexto valor={txt} aoMudar={setTxt} dica="Cole aqui o código do jogo (começa com T26)." testID="impJogo" />
      <View style={estilos.tools}><Botao testID="impCarregar" onPress={() => abrir(() => carregarCodigo(txt), aoAbrir)}>Carregar código</Botao></View>
    </View>
  );
}

/** a caixa de texto grande da versão web (textarea): código do jogo e CSV de elencos */
export function CampoTexto({valor, aoMudar, dica, testID, so, alto = 140}: {valor: string; aoMudar?: (t: string) => void; dica?: string; testID?: string; so?: boolean; alto?: number}) {
  const c = useCores();
  return (
    <TextInput testID={testID} value={valor} onChangeText={aoMudar} placeholder={dica} placeholderTextColor={c.muted} multiline editable={!so}
      autoCapitalize="none" autoCorrect={false} spellCheck={false} textAlignVertical="top" accessibilityLabel={dica}
      style={[estilos.campo, {height: alto, borderColor: c.line, backgroundColor: c.bg, color: c.ink}]} />
  );
}

const estilos = StyleSheet.create({
  tools: {flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "center", marginTop: 14},
  slot: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10, paddingVertical: 10, borderTopWidth: 1},
  slotI: {flex: 1, flexDirection: "row", gap: 10, alignItems: "flex-start", minWidth: 180},
  slotB: {gap: 6},
  slotBt: {minWidth: 92},
  conf: {flexBasis: "100%", marginTop: 4, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1},
  campo: {width: "100%", marginTop: 10, padding: 10, borderRadius: 8, borderWidth: 1, fontSize: 13, lineHeight: 19,
    fontFamily: Platform.select({ios: "Menlo", android: "monospace", default: "ui-monospace, Menlo, monospace"})}
});
