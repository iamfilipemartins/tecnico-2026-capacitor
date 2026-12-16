// O elenco por setor (goleiros, defensores, meio-campo, atacantes), os titulares primeiro: cada linha é uma súmula com a
// marca de titular, posição e número, nome com detalhes, fôlego, força (com a faixa da forma) e, embaixo, os números da
// temporada. Tocar põe ou tira do time. Versão web: pEsc em painel.js e .gr/.pr.pe em 04-escalacao.css e 07-jogo.css
import {Pressable, StyleSheet, View} from "react-native";
import Svg, {Path} from "react-native-svg";
import {disp} from "@jogo/motor/engine/nucleo";
import {SETORES, conta} from "@jogo/motor/consultas";
import type {Id, Jogador, Jogo, Setor} from "@jogo/motor/tipos";
import {Cartao, Pos, Selo, T, corSetor} from "../../componentes";
import {useCores, useEscuro} from "../../tema";
import {useAosPoucos} from "../../aosPoucos";
import {faixaForma, folego, infoJogador, numerosTemp} from "./logica";

// cores que a versão web escolhe com light-dark(): [claro, escuro]
const CK = ["#c9d4ce", "#3a4b42"], ESTRELA = "#c99a00";
// fôlego abaixo de 100: barra e número (90 a 99 em amarelo, menos em laranja)
const FOL = {md: {barra: ["#e0b000", "#e0b000"], num: ["#8a6a00", "#f0c419"]}, bx: {barra: ["#b8560d", "#f08a3c"], num: ["#b8560d", "#f08a3c"]}};
const AMARELO = "#f5c400", VERMELHO = "#d32f2f";

const Cartaozinho = ({cor}: {cor: string}) => <View style={[estilos.cartao, {backgroundColor: cor}]} />;

/** fôlego: o número e a barrinha (vazio no goleiro, que não cansa) */
function Folego({p}: {p: Jogador}) {
  const c = useCores(), escuro = useEscuro(), x = folego(p);
  if (!x) return <View style={estilos.fo} />;
  const k = escuro ? 1 : 0, barra = x.nv === "ok" ? c.win : FOL[x.nv].barra[k], num = x.nv === "ok" ? c.muted : FOL[x.nv].num[k];
  const nota = `fôlego ${x.f} de 100${x.f < 100 ? ": jogou há pouco e tem outro jogo nesta semana" : ""}`;
  return (
    <View style={estilos.fo} accessibilityLabel={nota}>
      <T tam={13} peso={x.nv === "ok" ? 600 : 700} cor={num} num style={estilos.foNum} maxFontSizeMultiplier={1.3}>{x.f}</T>
      <View style={[estilos.foBar, {backgroundColor: c.line}]}><View style={{width: `${x.f}%` as const, height: "100%", borderRadius: 3, backgroundColor: barra}} /></View>
    </View>
  );
}

/** números da temporada numa linha: jogos, gols, assistências e cartões (quando tem) */
function Numeros({p}: {p: Jogador}) {
  const n = numerosTemp(p), item = (v: number, rot: string) => <T tam={12} muted numberOfLines={1} style={estilos.lstTxt}><T tam={12} peso={700} num style={estilos.lstTxt}>{v}</T> {rot}</T>;
  return (
    <View style={estilos.lst}>
      {item(n.j, n.j === 1 ? "jogo" : "jogos")}{item(n.g, n.g === 1 ? "gol" : "gols")}{item(n.as, "assist.")}
      {n.ca || n.cv ? (
        <View style={estilos.cartoes} accessibilityLabel={`${conta(n.ca, "amarelo", "amarelos")} e ${conta(n.cv, "vermelho", "vermelhos")}`}>
          {n.ca ? <><T tam={12} peso={700} num style={estilos.lstTxt}>{n.ca}</T><Cartaozinho cor={AMARELO} /></> : null}
          {n.cv ? <><T tam={12} peso={700} num style={estilos.lstTxt}>{n.cv}</T><Cartaozinho cor={VERMELHO} /></> : null}
        </View>
      ) : null}
    </View>
  );
}

function Linha({G, p, on, aoTocar}: {G: Jogo; p: Jogador; on: boolean; aoTocar: (id: Id) => void}) {
  const c = useCores(), escuro = useEscuro(), livre = disp(p), info = infoJogador(G, p), fx = faixaForma(G, p), fo = folego(p), n = numerosTemp(p);
  const leitura = [`${p.n}, ${p.pos}${p.cam ? `, camisa ${p.cam}` : ""}`, `força ${p.f}, forma de ${fx.lo} a ${fx.hi}${fx.seta === "up" ? ", em alta" : fx.seta === "dn" ? ", em baixa" : ""}`,
    info, fo ? `fôlego ${fo.f}` : "", `${conta(n.j, "jogo", "jogos")}, ${conta(n.g, "gol", "gols")}, ${n.as} assist.`].filter(Boolean).join("; ");
  return (
    <Pressable testID={`esc-jog-${p.id}`} accessibilityRole="checkbox" accessibilityLabel={leitura} aria-checked={on} aria-disabled={!livre}
      disabled={!livre} onPress={() => aoTocar(p.id)}
      style={({pressed}) => [estilos.pr, {borderBottomColor: c.line}, on && {backgroundColor: c.sel}, pressed && !on && {backgroundColor: c.panel}, !livre && {opacity: 0.5}]}>
      <View style={[estilos.ck, {borderColor: on ? c.pitch : CK[escuro ? 1 : 0]}, on && {backgroundColor: c.pitch}]}>
        {on ? <Svg width={12} height={12} viewBox="0 0 12 12"><Path d="M2.2 6.3l2.5 2.5 5-5.3" stroke="#fff" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg> : null}
      </View>
      <View style={estilos.psn}>
        <Pos p={p} peq />
        {p.cam ? <T tam={14} peso={700} muted num style={estilos.numCam} maxFontSizeMultiplier={1.3}>{p.cam}</T> : null}
      </View>
      <View style={estilos.meio}>
        <View style={estilos.l1}>
          <View style={estilos.nm}>
            <T tam={14.5} peso={600} numberOfLines={1} style={estilos.nome}>{p.n}{p.f >= 88 ? <T tam={14.5} cor={ESTRELA} style={estilos.nome}> ★</T> : null}</T>
            <T tam={12} muted numberOfLines={1} style={estilos.info}>{info}</T>
          </View>
          <Folego p={p} />
          <View style={estilos.f}>
            <View style={estilos.selo}><Selo f={p.f} tam={24} /></View>
            <T tam={10.5} peso={500} muted num style={estilos.faixa} maxFontSizeMultiplier={1.3}>
              {fx.seta ? <T tam={9} cor={fx.seta === "up" ? c.win : c.loss} style={estilos.faixa}>{fx.seta === "up" ? "▲" : "▼"} </T> : null}{fx.lo}–{fx.hi}
            </T>
          </View>
        </View>
        <Numeros p={p} />
      </View>
    </Pressable>
  );
}

/** um setor do elenco numa súmula, com o título (marca na cor do setor) e os nomes das colunas; ate: quantas linhas desenhar */
function GrupoSetor({G, s, nome, ps, sel, aoTocar, ate}: {G: Jogo; s: Setor; nome: string; ps: Jogador[]; sel: Set<Id>; aoTocar: (id: Id) => void; ate: number}) {
  const c = useCores();
  return (
    <Cartao justo style={estilos.gr} testID={`esc-setor-${s}`}>
      <View style={estilos.cab}>
        <View style={[estilos.marca, {backgroundColor: corSetor(c, s)}]} />
        <T v="h3" tam={18} aria-level={2} style={{flex: 1}}>{nome}</T>
        <View style={estilos.cols} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
          <T tam={11.5} peso={600} muted centro style={estilos.cFo} maxFontSizeMultiplier={1}>{s === "G" ? "" : "fôlego"}</T>
          <T tam={11.5} peso={600} muted centro style={estilos.cF} maxFontSizeMultiplier={1}>força</T>
        </View>
      </View>
      {ps.slice(0, Math.max(0, ate)).map(p => <Linha key={p.id} G={G} p={p} on={sel.has(p.id)} aoTocar={aoTocar} />)}
    </Cartao>
  );
}

export function Elenco({G, el, aoTocar}: {G: Jogo; el: Jogador[]; aoTocar: (id: Id) => void}) {
  // ao abrir a aba, só as linhas que cabem numa tela (o elenco fica embaixo da prancheta); as outras logo depois
  const sel = new Set(G.esc), lim = useAosPoucos(el.length, 56);
  let antes = 0;
  return SETORES.map(([s, nome]) => {
    const ps = el.filter(p => p.s === s).sort((a, b) => Number(sel.has(b.id)) - Number(sel.has(a.id)) || b.f - a.f), ate = lim - antes;
    antes += ps.length;
    return <GrupoSetor key={s} G={G} s={s} nome={nome} sel={sel} aoTocar={aoTocar} ps={ps} ate={ate} />;
  });
}
const estilos = StyleSheet.create({
  gr: {marginTop: 14, paddingTop: 2, paddingBottom: 6, overflow: "hidden"},
  cab: {flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 12, paddingHorizontal: 14, paddingBottom: 4},
  marca: {width: 10, height: 10, borderRadius: 3},
  cols: {flexDirection: "row", gap: 8, marginRight: -8},
  cFo: {width: 40}, cF: {width: 60},
  pr: {flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 7, paddingBottom: 8, paddingHorizontal: 6, borderBottomWidth: 1, minHeight: 44},
  ck: {width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center"},
  psn: {width: 42, alignItems: "center", gap: 4},
  numCam: {lineHeight: 15},
  meio: {flex: 1, minWidth: 0, gap: 4},
  l1: {flexDirection: "row", alignItems: "center", gap: 8},
  nm: {flex: 1, minWidth: 0},
  nome: {lineHeight: 18},
  info: {lineHeight: 15.6, minHeight: 15.6},
  fo: {width: 40, alignItems: "center", gap: 3},
  foNum: {lineHeight: 13},
  foBar: {width: 28, height: 5, borderRadius: 3, overflow: "hidden"},
  f: {width: 60, alignItems: "center", gap: 1},
  // selo das linhas (24 de altura na versão web): o comum, um pouco reduzido
  selo: {marginVertical: -1},
  faixa: {lineHeight: 11},
  lst: {flexDirection: "row", alignItems: "center", gap: 11, overflow: "hidden"},
  lstTxt: {lineHeight: 15},
  cartoes: {flexDirection: "row", alignItems: "center"},
  cartao: {width: 8, height: 11, borderRadius: 2, marginLeft: 2, marginRight: 3}
});
