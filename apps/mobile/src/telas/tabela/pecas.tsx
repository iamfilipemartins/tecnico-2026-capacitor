// Peças pequenas da Tabela: a camisa no meio do texto, frases com camisas, cartões, a nota colorida, as bolinhas dos
// últimos jogos e a tabela de nomes (artilharia, assistências...). Versão web: sw, .cartao, notaHTML, i.f-V e .tw
import type {ReactNode} from "react";
import {StyleSheet, View, type StyleProp, type ViewStyle} from "react-native";
import type {Jogador, Sigla} from "@jogo/motor/tipos";
import {faixaNota, virg} from "@jogo/motor/consultas";
import {nomeC} from "@jogo/motor/texto";
import {useJogo} from "../../jogo";
import {Camisa, Cartao, T} from "../../componentes";
import {SOMBRA_TXT, useCores, useTinta} from "../../tema";
import type {Resultado} from "./logica";

/** a camisa pequena do clube ao lado do nome (17 de lado) */
export const Sw = ({s, tam = 17, style}: {s: Sigla; tam?: number; style?: StyleProp<ViewStyle>}) => <View style={[{marginHorizontal: 5}, style]}><Camisa s={s} tam={tam} /></View>;

/** pedaço de frase: texto, negrito ou a camisa de um clube (que fica grudada na palavra seguinte) */
export type Parte = string | {b: string} | {sw: Sigla};
/** frase que quebra linha palavra por palavra, com camisas no meio do texto; o leitor de tela lê a frase inteira */
export function Frase({partes, tam = 16, style}: {partes: Parte[]; tam?: number; style?: StyleProp<ViewStyle>}) {
  // cada palavra (com as camisas grudadas nela) é um bloco; o espaço entre palavras é a margem do bloco
  const blocos: ReactNode[][] = [[]], alto = Math.round(tam * 1.5);
  const novo = () => { if (blocos[blocos.length - 1].length) blocos.push([]); };
  let k = 0, fala = "";
  for (const p of partes) {
    if (typeof p === "object" && "sw" in p) { blocos[blocos.length - 1].push(<Sw key={k++} s={p.sw} />); continue; }
    const t = typeof p === "string" ? p : p.b, b = typeof p !== "string";
    fala += t;
    t.split(/(\s+)/).forEach(w => {
      if (/^\s+$/.test(w)) { novo(); return; }
      if (w) blocos[blocos.length - 1].push(<T key={k++} tam={tam} peso={b ? 700 : undefined} style={{lineHeight: alto}}>{w}</T>);
    });
  }
  const espaco = Math.round(tam * 0.27);
  return (
    <View accessible accessibilityLabel={fala.replace(/\s+/g, " ").trim()} style={[estilos.frase, style]}>
      {blocos.filter(x => x.length).map((x, i) => <View key={i} style={[estilos.bloco, {marginRight: espaco}]}>{x}</View>)}
    </View>
  );
}

/** cartão amarelo ou vermelho (9 x 12) */
export const CartaoCor = ({vm}: {vm?: boolean}) => <View style={[estilos.cartao, {backgroundColor: vm ? "#d32f2f" : "#f5c400"}]} />;
/** os números de cartões: amarelos e vermelhos */
export function Cartoes({ca, cv}: {ca: number; cv: number}) {
  return (
    <View style={estilos.linha} accessible accessibilityLabel={`${ca} amarelo${ca === 1 ? "" : "s"} e ${cv} vermelho${cv === 1 ? "" : "s"}`}>
      <T tam={13.5} peso={700} num>{ca}</T><CartaoCor />
      <T tam={13.5} peso={700} num style={{marginLeft: 4}}>{cv}</T><CartaoCor vm />
    </View>
  );
}

// cores das notas (faixas 1 a 6: 8 ou mais, 7, 6,5, 6, 5, abaixo de 5), as de .nt.n-1 a .nt.n-6
const NOTA: Record<number, [string, string]> = {1: ["#0b6b43", "#fff"], 2: ["#22803a", "#fff"], 3: ["#a3c63c", "#1d2a08"], 4: ["#f0b90f", "#2a2000"], 5: ["#ee7d22", "#2a1200"], 6: ["#c62828", "#fff"]};
/** a nota (0 a 10) na cor da faixa */
export function Nota({n}: {n: number}) {
  const [fundo, cor] = NOTA[faixaNota(n)];
  return <View style={[estilos.nota, {backgroundColor: fundo}]} accessibilityLabel={`nota ${virg(n.toFixed(1))}`}><T tam={12.5} peso={700} num cor={cor}>{virg(n.toFixed(1))}</T></View>;
}

/** bolinha de um resultado: vitória (verde), empate (vazada) e derrota (vermelha) */
export function Bolinha({r, style}: {r: Resultado; style?: StyleProp<ViewStyle>}) {
  const c = useCores(), t = useTinta();
  return <View style={[estilos.bola, r === "V" ? {backgroundColor: c.win} : r === "D" ? {backgroundColor: c.loss} : {borderWidth: 2, borderColor: t.muted}, style]} />;
}

/** uma linha das listas de nomes: o jogador, o que conta (gols, assistências, cartões ou nota) e os jogos */
export interface LinhaNome { p: Jogador; valor: ReactNode; fala: string }
/** tabela de nomes da série ou da Copa: posição, jogador com o clube embaixo, o número e os jogos (J) */
export function TabelaNomes({linhas, jogos = true, testID}: {linhas: LinhaNome[]; jogos?: boolean; testID?: string}) {
  const G = useJogo()!, c = useCores();
  return (
    <Cartao style={estilos.tw} testID={testID}>
      {linhas.map(({p, valor, fala}, i) => {
        const eu = p.c === G.clube;
        return (
          <View key={p.id} style={[estilos.lin, {borderBottomColor: c.line}, eu && {backgroundColor: c.sel}]} accessible
            accessibilityLabel={`${i + 1}º, ${p.n}, ${nomeC(p.c)}, ${fala}${jogos ? `, ${p.j} jogos` : ""}${eu ? ", seu time" : ""}`}>
            <T tam={13.5} peso={700} num direita style={estilos.pos} maxFontSizeMultiplier={1.3}>{i + 1}</T>
            <View style={estilos.nm}>
              <T tam={13.5} peso={eu ? 700 : undefined} numberOfLines={1}>{p.n}</T>
              <View style={estilos.linha}><Sw s={p.c} style={{marginLeft: 0, marginRight: 4}} /><T tam={13} muted peso={eu ? 700 : undefined} numberOfLines={1} style={{flexShrink: 1}}>{nomeC(p.c)}</T></View>
            </View>
            <View style={estilos.val}>{valor}</View>
            {jogos ? <T tam={13.5} muted num direita peso={eu ? 700 : undefined} style={estilos.j} maxFontSizeMultiplier={1.3}>{p.j} J</T> : null}
          </View>
        );
      })}
    </Cartao>
  );
}
/** "4 gols", com o número em negrito */
export const Conta = ({n, rot, eu}: {n: number; rot: string; eu?: boolean}) => <T tam={13.5} num peso={eu ? 700 : undefined}><T tam={13.5} peso={700} num>{n}</T> {rot}</T>;

/** título de seção (h3.sec da versão web): sobre a grama, com a sombra dos títulos; nivel 2 quando não há título acima (Copa) */
export function Titulo({children, style, nivel = 3}: {children: ReactNode; style?: StyleProp<ViewStyle>; nivel?: 2 | 3}) {
  const grama = useTinta().superficie === "grama";
  return <View style={[{marginTop: 26}, style]}><T v="h3" tam={20} aria-level={nivel} style={grama ? SOMBRA_TXT : null}>{children}</T></View>;
}

const estilos = StyleSheet.create({
  frase: {flexDirection: "row", flexWrap: "wrap", alignItems: "center"},
  bloco: {flexDirection: "row", alignItems: "center"},
  linha: {flexDirection: "row", alignItems: "center"},
  cartao: {width: 9, height: 12, borderRadius: 2, marginLeft: 3},
  nota: {minWidth: 36, height: 22, paddingHorizontal: 6, borderRadius: 7, alignItems: "center", justifyContent: "center"},
  bola: {width: 8, height: 8, borderRadius: 4},
  tw: {marginTop: 12, paddingTop: 2, paddingBottom: 6, paddingHorizontal: 10},
  lin: {flexDirection: "row", alignItems: "center", minHeight: 58, paddingVertical: 8, borderBottomWidth: 1},
  pos: {width: 30, paddingRight: 3, marginLeft: 5},
  nm: {flex: 1, minWidth: 0, paddingHorizontal: 5, gap: 2},
  val: {paddingHorizontal: 3, alignItems: "flex-end"},
  j: {width: 40, paddingRight: 3}
});
