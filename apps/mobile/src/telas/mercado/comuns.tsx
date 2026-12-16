// Peças da aba Mercado: selo de força (cheio, ou só o contorno no potencial), overall com a faixa e o potencial, a linha de
// jogador com as três colunas, o cartão de grupo (.gr), a proposta (.prop), rótulo com seletor e a fileira de botões.
// Versão web: linhaMerc e ovPotHTML em mercado.js; .pr.mr, .f.op, .gr, .mprop e .macoes em 07-jogo.css.
import {memo, useEffect, useRef, type ComponentProps, type ReactNode} from "react";
import {Pressable, StyleSheet, Text, View, type StyleProp, type ViewInstance, type ViewStyle} from "react-native";
import {LIVRE} from "@jogo/motor/engine/mercado";
import type {Jogador, Jogo, Setor, Sigla} from "@jogo/motor/tipos";
import {Botao, Camisa, Cartao, Pos, T, corSetor} from "../../componentes";
import {FIXAS, texto, titulo, useCores, useEscuro} from "../../tema";
import {useRolagem} from "../../rolagem";
import {infoLinha, ovPot, type Cls, type Col, type ParaPot} from "./logica";
import {mv} from "./estado";
import {useLinhasGuardadas} from "../../linhas";

/** cores da aba que mudam com o modo: o laranja de alerta (insatisfeito, pouco espaço) e o fundo da janela aberta */
export function useCoresMerc() {
  const escuro = useEscuro();
  return {am: escuro ? "#f08a3c" : "#b8560d", janOn: escuro ? "#143222" : "#e6f4ec"};
}

/** negrito dentro de um texto */
export const B = ({children, cor}: {children: ReactNode; cor?: string}) => <Text style={[{fontFamily: texto(700)}, cor ? {color: cor} : null]}>{children}</Text>;

// ---------- selo de força ----------
// [mínimo, fundo claro, texto claro, fundo escuro, texto escuro], como o Selo dos componentes (.nv .n1 a .n5)
const FAIXAS: [number, string, string, string, string][] = [
  [85, "#f2b705", "#1d1600", "#f2b705", "#1d1600"],
  [75, "#1f8a4c", "#fff", "#1f8a4c", "#fff"],
  [65, "#9ed6b2", "#0f2a19", "#2d6a44", "#fff"],
  [55, "#d3e8da", "#173322", "#22412d", "#d6eedf"],
  [0, "#e7ece9", "#13201a", "#25302a", "#e9f1ec"]
];
// tamanhos: o da linha de jogador (.pr .nv), o comum (.nv) e o da ficha
const TAM = {linha: {h: 30, f: 19, r: 8, w: 43}, comum: {h: 26, f: 17, r: 7, w: 34}, ficha: {h: 38, f: 25, r: 9, w: 56}};
/** selo de força; o do potencial (pot) é só o contorno, verde quando ainda vai crescer */
export const Nv = memo(function Nv({f, tam = "linha", pot}: {f: number; tam?: keyof typeof TAM; pot?: "fixo" | "cresce"}) {
  const escuro = useEscuro(), c = useCores(), x = FAIXAS.find(([m]) => f >= m)!, t = TAM[tam];
  return (
    <Text accessibilityLabel={`${pot ? "potencial" : "força"} ${f}`} maxFontSizeMultiplier={1.3} style={[estilos.nv, {minHeight: t.h, lineHeight: pot ? t.h - 3 : t.h, minWidth: t.w, fontSize: t.f, borderRadius: t.r},
      pot ? {borderWidth: 1.5, borderColor: pot === "cresce" ? c.win : c.line, color: pot === "cresce" ? c.win : c.muted}
        : {backgroundColor: escuro ? x[3] : x[1], color: escuro ? x[4] : x[2]}]}>{f}</Text>
  );
});
/** overall (com a faixa que pode atingir na temporada, pela forma) e potencial da carreira */
export function OvPot({G, p}: {G: Jogo; p: ParaPot}) {
  const o = ovPot(G, p);
  return (
    <View style={estilos.op}>
      <View style={estilos.opc}><Nv f={o.ov} /><T muted style={estilos.opTxt} accessibilityLabel={`faixa da temporada ${o.lo} a ${o.hi}`}>{o.lo}–{o.hi}</T></View>
      <View style={estilos.opc} accessibilityLabel={o.cresce ? "o teto que pode alcançar crescendo" : "o maior overall da carreira"}>
        <Nv f={o.pt} pot={o.sobe ? "cresce" : "fixo"} /><T muted style={estilos.opTxt}>potencial</T>
      </View>
    </View>
  );
}

// ---------- linha de jogador ----------
/** fio tracejado (a borda de cima das colunas) */
export function Tracejado({style}: {style?: StyleProp<ViewStyle>}) {
  const c = useCores();
  return <View style={[estilos.tracoCx, style]}><View style={[estilos.traco, {borderColor: c.line}]} /></View>;
}
/** a cor de uma coluna marcada: vermelho (último ano, destaque), laranja (insatisfeito) ou verde (livre, negociável) */
export function useCorCol() {
  const c = useCores(), x = useCoresMerc();
  return (k?: Cls) => k === "x-dn" ? c.loss : k === "x-am" ? x.am : k === "x-up" ? c.win : undefined;
}
/** linha de jogador do mercado: posição, nome (com o clube e a situação), overall e potencial e, embaixo, três colunas
 * (contrato, salário e valor; ou valor, salário e situação). O toque abre as ações embaixo dela. */
export function LinhaMerc({G, p, cols, sel, aoTocar}: {G: Jogo; p: Jogador; cols: Col[]; sel: boolean; aoTocar: () => void}) {
  const c = useCores(), corCol = useCorCol(), ref = useRef<ViewInstance>(null), rol = useRolagem();
  const outro = p.c !== G.clube, info = infoLinha(G, p), o = ovPot(G, p);
  // aberta por outro caminho (quadro de contratos, nova proposta): vai para o meio da tela
  useEffect(() => { if (sel && mv.rolar) { mv.rolar = false; requestAnimationFrame(() => rol.rolarAte(ref, "meio")); } });
  const rotulo = `${p.pos} ${p.n}${info ? ", " + info : ""}. Overall ${o.ov} (${o.lo} a ${o.hi}), potencial ${o.pt}. ${cols.map(k => `${k.r}: ${k.v}`).join(", ")}`;
  return (
    <View ref={ref} collapsable={false}>
      <Pressable testID={`merc-jog-${p.id}`} accessibilityRole="button" aria-expanded={sel} accessibilityLabel={rotulo} onPress={aoTocar}
        style={({pressed}) => [estilos.pr, {borderBottomColor: sel ? "transparent" : c.line}, (sel || pressed) && {backgroundColor: sel ? c.sel : c.panel}]}>
        <View style={estilos.topo}>
          <View style={estilos.ps}><Pos p={p} /></View>
          <View style={estilos.nm}>
            <T numberOfLines={1} peso={600} style={estilos.nmB}>{p.n}</T>
            {info ? (
              <View style={estilos.info}>
                {outro && p.c !== LIVRE ? <Camisa s={p.c} tam={14} /> : null}
                <T v="mini" muted numberOfLines={1} style={{flexShrink: 1}}>{info}</T>
              </View>
            ) : null}
          </View>
          <OvPot G={G} p={p} />
        </View>
        <Tracejado style={{marginTop: 10}} />
        <View style={estilos.sts}>
          {cols.map((k, i) => (
            <View key={i} style={[estilos.col, i > 0 && {borderLeftWidth: 1, borderLeftColor: c.line}]}>
              <Text style={[estilos.colB, {color: corCol(k.cls) ?? c.ink}]} numberOfLines={1}>{k.v}</Text>
              <Text style={[estilos.colS, {color: k.cls === "x-dn" || k.cls === "x-am" ? corCol(k.cls) : c.muted}]} numberOfLines={1}>{k.r}</Text>
            </View>
          ))}
        </View>
      </Pressable>
    </View>
  );
}
/** as linhas guardadas (linhas.ts) de uma lista do mercado: ao abrir um jogador ou mostrar mais, só redesenham as linhas que
 * mudaram (as deps são tudo o que a linha mostra) */
export function useLinhasMerc() {
  const guarda = useLinhasGuardadas();
  return (G: Jogo, p: Jogador, cols: Col[], sel: boolean, aoTocar: () => void) => {
    const o = ovPot(G, p);
    return guarda(String(p.id), [sel, sel && mv.rolar, G.clube, p.c, p.s, p.pos, p.n, infoLinha(G, p), o.ov, o.lo, o.hi, o.pt, o.sobe, o.cresce, ...cols.flatMap(k => [k.v, k.r, k.cls])],
      <LinhaMerc G={G} p={p} cols={cols} sel={sel} aoTocar={aoTocar} />);
  };
}

// ---------- cartões e propostas ----------
/** cartão de grupo (.gr): título com o quadradinho do setor e a quantidade, e linhas de ponta a ponta */
export function Gr({titulo: tit, qt, setor, children, style, testID}: {titulo?: string; qt?: number; setor?: Setor; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string}) {
  const c = useCores();
  return (
    <Cartao justo style={[estilos.gr, style]} testID={testID}>
      {tit ? (
        <View style={estilos.grH}>
          {setor ? <View style={[estilos.quad, {backgroundColor: corSetor(c, setor)}]} /> : null}
          <T v="h3" tam={18}>{tit}</T>
          {qt != null ? <T muted style={estilos.qt}>{qt}</T> : null}
        </View>
      ) : null}
      {children}
    </Cartao>
  );
}
/** camisa pequena antes de um texto (o sw da versão web) */
export function ComCamisa({s, tam = 15, children}: {s?: Sigla | null; tam?: number; children: ReactNode}) {
  return (
    <View style={estilos.comCam}>
      {s ? <View style={{marginTop: 2}}><Camisa s={s} tam={tam} /></View> : null}
      <View style={{flex: 1}}>{children}</View>
    </View>
  );
}
/** uma proposta (.prop): posição, nome com o texto e, à direita, overall e potencial (com G); embaixo, os botões */
export function Prop({p, G, txt, fundo, primeiro, children, testID}: {p: ParaPot & Pick<Jogador, "n" | "pos" | "s">; G?: Jogo; txt: ReactNode; fundo?: string; primeiro?: boolean; children?: ReactNode; testID?: string}) {
  const c = useCores();
  return (
    <View testID={testID} style={[estilos.prop, !primeiro && {borderTopWidth: 1, borderTopColor: c.line}, fundo ? {backgroundColor: fundo} : null]}>
      <View style={estilos.propT}>
        <View style={estilos.ps}><Pos p={p} /></View>
        <View style={estilos.nm}>
          <T peso={700} style={estilos.nmB}>{p.n}</T>
          {txt}
        </View>
        {G ? <OvPot G={G} p={p} /> : null}
      </View>
      {children}
    </View>
  );
}
/** fileira de botões (.tools) */
export const Ferramentas = ({children, style}: {children: ReactNode; style?: StyleProp<ViewStyle>}) => <View style={[estilos.tools, style]}>{children}</View>;
/** botão das ações da aba: menor; o principal com a letra dos títulos no tamanho da fileira (15 na versão web) */
export function Bt({children, pri, tamPri = 16, ...resto}: Omit<ComponentProps<typeof Botao>, "children" | "peq"> & {children: string; tamPri?: number}) {
  return (
    <Botao peq pri={pri} {...resto}>
      {pri ? <Text style={[estilos.btPri, {fontSize: tamPri}]} numberOfLines={2}>{children}</Text> : children}
    </Botao>
  );
}
/** botão vermelho cheio (dispensar) */
export function BtPerigo({children, onPress, testID}: {children: string; onPress: () => void; testID?: string}) {
  const c = useCores();
  return (
    <Botao peq testID={testID} onPress={onPress} style={{backgroundColor: c.loss, borderColor: c.loss, shadowColor: c.loss}}>
      <Text style={[estilos.btTxt, {color: "#fff"}]}>{children}</Text>
    </Botao>
  );
}
/** rótulo em cima de um seletor ou campo (.tat-sel .par) */
export function Par({rot, children, style}: {rot: string; children: ReactNode; style?: StyleProp<ViewStyle>}) {
  return <View style={[estilos.par, style]}><T v="rot" tam={13.5} muted>{rot}</T>{children}</View>;
}

const estilos = StyleSheet.create({
  nv: {paddingHorizontal: 5, overflow: "hidden", textAlign: "center", fontFamily: titulo(800), fontVariant: ["tabular-nums"]},
  op: {flexDirection: "row", alignItems: "flex-start", gap: 6},
  opc: {alignItems: "center", gap: 2},
  opTxt: {fontFamily: texto(500), fontSize: 11, lineHeight: 13},
  tracoCx: {height: 1, overflow: "hidden"},
  traco: {height: 3, borderWidth: 1, borderStyle: "dashed"},
  pr: {paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8, borderBottomWidth: 1},
  topo: {flexDirection: "row", alignItems: "center", gap: 10},
  ps: {width: 48},
  nm: {flex: 1, minWidth: 0},
  nmB: {lineHeight: 21},
  info: {flexDirection: "row", alignItems: "center", gap: 4},
  sts: {flexDirection: "row", paddingTop: 7, paddingBottom: 1},
  col: {flex: 1, alignItems: "center", justifyContent: "center", gap: 1, minWidth: 0},
  colB: {fontFamily: texto(700), fontSize: 15, lineHeight: 17, fontVariant: ["tabular-nums"]},
  colS: {fontFamily: texto(400), fontSize: 10.5, lineHeight: 12},
  gr: {marginTop: 14, paddingTop: 2, paddingBottom: 6, overflow: "hidden"},
  grH: {flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4},
  quad: {width: 10, height: 10, borderRadius: 3},
  qt: {fontFamily: texto(600), fontSize: 14},
  comCam: {flexDirection: "row", alignItems: "flex-start", gap: 4},
  prop: {paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12},
  propT: {flexDirection: "row", alignItems: "center", gap: 10},
  tools: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 10},
  btPri: {fontFamily: titulo(800), color: FIXAS.accTxt, textAlign: "center", letterSpacing: 0.2},
  btTxt: {fontFamily: texto(600), fontSize: 15, textAlign: "center"},
  par: {flex: 1, gap: 4, minWidth: 0}
});
