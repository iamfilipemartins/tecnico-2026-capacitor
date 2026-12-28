// Ficha do jogador, por cima da tela (UI.ficha): overall, potencial e valor, características, contrato e salário, as
// temporadas no campeonato e a carreira; ou a comparação lado a lado com um jogador do seu elenco (UI.fichaCmp), com o
// melhor valor de cada linha destacado. Versão web: desenharFicha, fichaUm, fichaComp e opcoesComp em ficha.js; .ficha em
// 07-jogo.css.
import type {ReactNode} from "react";
import {Modal, ScrollView, StyleSheet, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {ANO0} from "@jogo/motor/data/base";
import {LIVRE, elencoDe} from "@jogo/motor/engine/mercado";
import {salTxt, virg1} from "@jogo/motor/engine/propostas";
import {conta, nomeCurto, salCurto, virg} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import type {Jogador, Jogo} from "@jogo/motor/tipos";
import {Botao, Camisa, CamisaGoleiro, Pos, Seletor, T, comAlfa, useEscalaLetra} from "../../componentes";
import {SuperficieCtx, useCores} from "../../tema";
import {UI, mudarUi} from "../../ui";
import {B, Nv} from "./comuns";
import {HAB_N, dadosFicha, temporadasDe} from "./logica";

const fechar = () => mudarUi(u => { u.ficha = null; u.fichaCmp = null; });
export function Ficha({G}: {G: Jogo}) {
  const id = UI.ficha, p = id != null ? G.P[id] : null, q = p && UI.fichaCmp != null ? G.P[UI.fichaCmp] : null;
  return (
    <Modal visible={!!p} animationType="slide" onRequestClose={fechar} statusBarTranslucent navigationBarTranslucent aria-label={p ? `Ficha de ${p.n}` : undefined}>
      {p ? <Corpo G={G} p={p} q={q} /> : null}
    </Modal>
  );
}
function Corpo({G, p, q}: {G: Jogo; p: Jogador; q: Jogador | null}) {
  const c = useCores(), ins = useSafeAreaInsets();
  return (
    <SuperficieCtx.Provider value="sumula">
      <View style={{flex: 1, backgroundColor: c.bg, paddingBottom: ins.bottom}} accessibilityViewIsModal>
        <View style={[estilos.fbar, {paddingTop: 10 + ins.top, paddingLeft: 14 + ins.left, paddingRight: 14 + ins.right, borderBottomColor: c.line}]}>
          <Botao peq testID="ficha-fechar" rotulo="Fechar" onPress={fechar}>✕ Fechar</Botao>
          {q ? <Botao peq testID="ficha-so" onPress={() => mudarUi(u => { u.fichaCmp = null; })}>{`Ver só ${nomeCurto(p.n)}`}</Botao> : null}
        </View>
        {/* a chave volta a rolagem ao topo a cada jogador ou comparação */}
        <ScrollView key={`${p.id}-${q?.id ?? ""}`} contentContainerStyle={estilos.corpo}>
          <View testID="ficha">
            {q ? <Comparacao G={G} p={p} q={q} /> : <Um G={G} p={p} />}
            <Opcoes G={G} p={p} />
          </View>
        </ScrollView>
      </View>
    </SuperficieCtx.Provider>
  );
}
/** a ficha de um jogador */
function Um({G, p}: {G: Jogo; p: Jogador}) {
  const c = useCores(), d = dadosFicha(G, p), xs = temporadasDe(G, p), clube = p.c === LIVRE ? "sem clube" : nomeC(p.c);
  const caixa = (rot: string, v: ReactNode, sub: string, fala: string | number) => (
    <View style={[estilos.fnI, {backgroundColor: c.panel}]} accessible accessibilityLabel={`${rot}: ${fala}${sub ? `, ${sub.replace("–", " a ")}` : ""}`}>
      <T v="mini" muted centro>{rot}</T>
      <View style={estilos.fnV}>{v}</View>
      <T v="mini" tam={12} muted centro>{sub}</T>
    </View>
  );
  return (
    <View>
      <View style={estilos.fh}>
        {p.c !== LIVRE ? (p.s === "G" ? <CamisaGoleiro s={p.c} tam={56} numero={p.cam} /> : <Camisa s={p.c} tam={56} numero={p.cam} />) : null}
        <View style={{flex: 1}}>
          <T v="h2" tam={24}>{p.n}</T>
          <View style={estilos.fhP}><Pos p={p} /><T v="peq" tam={14} muted style={{flexShrink: 1}}>{[clube, d.i != null ? d.i + " anos" : "", d.papel].filter(Boolean).join(" · ")}</T></View>
        </View>
      </View>
      <View style={estilos.fn}>
        {caixa("Overall", <Nv f={d.ov} tam="ficha" />, `${d.lo}–${d.hi} na temporada`, d.ov)}
        {caixa("Potencial", <Nv f={d.pot} tam="ficha" />, d.cresce ? "teto ao crescer" : "maior da carreira", d.pot)}
        {caixa("Valor", <T v="h2" tam={26} num accessibilityRole="text">{d.val != null ? virg1(d.val) : "–"}</T>, d.val != null ? "R$ milhões" : "", d.val != null ? virg1(d.val) : "sem valor de transferência")}
      </View>
      <View style={estilos.fd}>
        <Dl rot="Características">{p.hab.length ? p.hab.map(x => `${x} (${HAB_N[x] || x})`).join(", ") : "nenhuma"}</Dl>
        {d.ct ? <Dl rot="Contrato">até {d.ct}{p.ep ? ` (com ${nomeC(p.ep)})` : ""}</Dl> : null}
        {d.sal != null ? <Dl rot="Salário">{salTxt(d.sal)} (mercado: {salTxt(d.sm)})</Dl> : <Dl rot="Salário de mercado">{salTxt(d.sm)}</Dl>}
      </View>
      <T v="h3" tam={17} style={estilos.h3}>Campeonato, temporada a temporada</T>
      {xs.length ? <>
        <View style={[estilos.tr, {borderBottomWidth: 2, borderBottomColor: c.ink}]} aria-hidden>
          {["Ano", "Clube", "J", "G", "A", "Nota"].map((h, i) => <T key={h} v="mini" tam={12} peso={600} muted direita={i > 1} style={COLS[i]} maxFontSizeMultiplier={TMAX}>{h}</T>)}
        </View>
        {xs.map((x, k) => (
          <View key={k} style={[estilos.tr, estilos.td, k > 0 && {borderTopWidth: 1, borderTopColor: c.line}]} accessible
            accessibilityLabel={`${x.t}${x.atual ? " (em andamento)" : ""}, ${nomeC(x.c)}: ${conta(x.j, "jogo", "jogos")}, ${conta(x.g, "gol", "gols")}, ${conta(x.a, "assistência", "assistências")}${x.n != null ? `, nota ${virg(x.n.toFixed(1))}` : ""}`}>
            <T v="peq" num muted={x.atual} style={COLS[0]} maxFontSizeMultiplier={TMAX}>{x.t}{x.atual ? "*" : ""}</T>
            <View style={[COLS[1], estilos.clube]}><Camisa s={x.c} tam={17} /><T v="peq" muted={x.atual} numberOfLines={1} style={{flexShrink: 1}} maxFontSizeMultiplier={TMAX}>{nomeC(x.c)}</T></View>
            {[x.j, x.g, x.a].map((n, i) => <T key={i} v="peq" num direita muted={x.atual} style={COLS[i + 2]} maxFontSizeMultiplier={TMAX}>{n}</T>)}
            <T v="peq" num direita muted={x.atual} style={COLS[5]} maxFontSizeMultiplier={TMAX}>{x.n != null ? virg(x.n.toFixed(1)) : "–"}</T>
          </View>
        ))}
        {xs.some(x => x.atual) ? <T v="peq" muted style={{marginTop: 8}}>* temporada em andamento.</T> : null}
      </> : <T v="peq" muted>Ainda não jogou o campeonato desde o começo do seu jogo.</T>}
      <T v="peq" style={{marginVertical: 12}}>Desde {ANO0}: <B>{conta(d.cr[0], "temporada", "temporadas")}</B>, <B>{d.cr[1]}</B> jogos, <B>{d.cr[2]}</B> gols e <B>{d.cr[3]}</B> assistências no campeonato.</T>
    </View>
  );
}
// colunas da tabela de temporadas: ano, clube, J, G, A e nota (de largura fixa: as letras crescem até 1,15x)
const TMAX = 1.15;
const COLS = [{width: 52}, {flex: 1}, {width: 30}, {width: 30}, {width: 30}, {width: 46}];
/** linha de definição (rótulo e valor) */
function Dl({rot, children}: {rot: string; children: ReactNode}) {
  // a coluna do rótulo acompanha a fonte do sistema (até 1,3x), para o rótulo não quebrar no meio da palavra
  const k = useEscalaLetra();
  return <View style={estilos.dl}><T v="peq" muted style={[estilos.dt, k > 1 && {width: Math.round(118 * k)}]} maxFontSizeMultiplier={1.3}>{rot}</T><T v="peq" style={{flex: 1}}>{children}</T></View>;
}
/** os dois lado a lado: o melhor valor de cada linha fica destacado */
function Comparacao({G, p, q}: {G: Jogo; p: Jogador; q: Jogador}) {
  const c = useCores(), a = dadosFicha(G, p), b = dadosFicha(G, q), mel = comAlfa(c.win, 0.16);
  type N = number | null | undefined;
  const mais = (x: N, y: N) => (x ?? -1) - (y ?? -1), menos = (x: N, y: N) => (y ?? 1e9) - (x ?? 1e9);
  const cel = (v: ReactNode, m: boolean) => (
    <View style={[estilos.cc, m && {backgroundColor: mel}]}>{typeof v === "string" || typeof v === "number" ? <T v="peq" num centro peso={m ? 800 : 400}>{v}</T> : v}</View>
  );
  const lin = (rot: string, va: ReactNode, vb: ReactNode, ma?: N, mb?: N, cmp?: (x: N, y: N) => number) => {
    const k = cmp ? cmp(ma, mb) : 0;
    return (
      <View style={[estilos.cl, {borderTopColor: c.line}]} accessible accessibilityLabel={`${rot}: ${p.n} ${typeof va === "object" ? ma : va}, ${q.n} ${typeof vb === "object" ? mb : vb}`}>
        <T v="peq" tam={13.5} muted style={estilos.cth}>{rot}</T>{cel(va, k > 0)}{cel(vb, k < 0)}
      </View>
    );
  };
  const sep = (t: string) => <View style={[estilos.cl, estilos.sep, {borderTopColor: c.line}]}><T v="peq" tam={13} peso={700} accessibilityRole="header" aria-level={3}>{t}</T></View>;
  const cab = (x: Jogador) => (
    <View style={estilos.cab}>
      <Pos p={x} />
      <T peso={700} tam={15} centro>{x.n}</T>
      <T v="mini" tam={12} muted centro>{x.c === LIVRE ? "sem clube" : nomeC(x.c)}</T>
    </View>
  );
  const nota = (n: number | null) => n != null ? virg(n.toFixed(1)) : "–";
  return (
    <View>
      <View style={estilos.cl}><View style={estilos.cth} />{cab(p)}{cab(q)}</View>
      {lin("Overall", <Nv f={a.ov} tam="comum" />, <Nv f={b.ov} tam="comum" />, a.ov, b.ov, mais)}
      {lin("Faixa na temporada", `${a.lo}–${a.hi}`, `${b.lo}–${b.hi}`)}
      {lin("Potencial", <Nv f={a.pot} tam="comum" />, <Nv f={b.pot} tam="comum" />, a.pot, b.pot, mais)}
      {lin("Idade", a.i ?? "–", b.i ?? "–", a.i, b.i, menos)}
      {lin("Características", p.hab.join("/") || "–", q.hab.join("/") || "–")}
      {lin("Salário", a.sal != null ? salCurto(a.sal) : "–", b.sal != null ? salCurto(b.sal) : "–", a.sal, b.sal, menos)}
      {lin("Valor (mi)", a.val != null ? virg1(a.val) : "–", b.val != null ? virg1(b.val) : "–")}
      {lin("Contrato", a.ct ?? "–", b.ct ?? "–")}
      {sep("Nesta temporada (campeonato)")}
      {lin("Jogos", a.j, b.j, a.j, b.j, mais)}
      {lin("Gols", a.g, b.g, a.g, b.g, mais)}
      {lin("Assistências", a.a, b.a, a.a, b.a, mais)}
      {lin("Média de notas", nota(a.n), nota(b.n), a.n, b.n, mais)}
      {sep(`Desde ${ANO0} (campeonato)`)}
      {lin("Temporadas", a.cr[0], b.cr[0])}
      {lin("Jogos", a.cr[1], b.cr[1], a.cr[1], b.cr[1], mais)}
      {lin("Gols", a.cr[2], b.cr[2], a.cr[2], b.cr[2], mais)}
      {lin("Assistências", a.cr[3], b.cr[3], a.cr[3], b.cr[3], mais)}
    </View>
  );
}
/** candidatos à comparação: os do seu elenco no mesmo setor */
function Opcoes({G, p}: {G: Jogo; p: Jogador}) {
  const ps = elencoDe(G, G.clube).filter(x => x.id !== p.id && x.s === p.s).sort((a, b) => b.ce - a.ce);
  return (
    <View style={estilos.fsel}>
      <T v="peq" tam={14} muted>Comparar com</T>
      <Seletor rotulo="Comparar com" testID="ficha-cmp" valor={UI.fichaCmp} aoMudar={v => mudarUi(u => { u.fichaCmp = v; })}
        opcoes={[{v: null, rot: ps.length ? "escolha um jogador do seu elenco" : "ninguém no setor"}, ...ps.map(x => ({v: x.id, rot: `${x.n} (${Math.round(x.ce)})`}))]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  fbar: {flexDirection: "row", gap: 8, paddingHorizontal: 14, paddingBottom: 10, borderBottomWidth: 1},
  corpo: {paddingHorizontal: 16, paddingTop: 14, paddingBottom: 40, maxWidth: 640, width: "100%", alignSelf: "center"},
  fh: {flexDirection: "row", gap: 14, alignItems: "center"},
  fhP: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 4},
  fn: {flexDirection: "row", gap: 8, marginTop: 16, marginBottom: 10},
  fnI: {flex: 1, borderRadius: 10, padding: 10, alignItems: "center"},
  fnV: {marginVertical: 4, minHeight: 38, justifyContent: "center"},
  fd: {marginVertical: 10, gap: 6},
  dl: {flexDirection: "row", gap: 12},
  dt: {width: 118},
  h3: {marginTop: 18, marginBottom: 6},
  tr: {flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 4, paddingVertical: 4},
  td: {paddingVertical: 7},
  clube: {flexDirection: "row", alignItems: "center", gap: 5, minWidth: 0},
  cl: {flexDirection: "row", alignItems: "stretch", borderTopWidth: 1, borderTopColor: "transparent"},
  cth: {width: "34%", paddingVertical: 8, paddingHorizontal: 6, alignSelf: "center"},
  cc: {flex: 1, paddingVertical: 8, paddingHorizontal: 6, alignItems: "center", justifyContent: "center"},
  cab: {flex: 1, alignItems: "center", gap: 3, paddingHorizontal: 6, paddingVertical: 8, justifyContent: "flex-end"},
  sep: {paddingTop: 14, paddingBottom: 8, paddingHorizontal: 6},
  fsel: {marginTop: 18, gap: 4}
});
