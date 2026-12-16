// Texto do jogo: pega a cor da superfície (giz sobre a grama, tinta na súmula) e tem as variantes da versão web
import type {ReactNode} from "react";
import {StyleSheet, Text, type TextProps, type TextStyle} from "react-native";
import {type Peso, SOMBRA_TXT, texto, titulo, useTinta} from "../tema";

/** corpo 16, peq 14.5, mini 12.5, h2 (título de seção, 26), h3 (subtítulo, 19), nome (Big Shoulders 20), rot (rótulo 13) */
export type Variante = "corpo" | "peq" | "mini" | "h2" | "h3" | "nome" | "rot";
const VAR: Record<Variante, TextStyle> = {
  corpo: {fontFamily: texto(400), fontSize: 16, lineHeight: 23},
  peq: {fontFamily: texto(400), fontSize: 14.5, lineHeight: 20},
  mini: {fontFamily: texto(400), fontSize: 12.5, lineHeight: 16},
  h2: {fontFamily: titulo(800), fontSize: 26, lineHeight: 30},
  h3: {fontFamily: titulo(800), fontSize: 19, lineHeight: 23},
  nome: {fontFamily: titulo(800), fontSize: 20, lineHeight: 22},
  rot: {fontFamily: texto(600), fontSize: 13, lineHeight: 17}
};
export interface PropsT extends TextProps {
  children?: ReactNode;
  v?: Variante;
  /** peso da Archivo (só nas variantes de texto) */
  peso?: Peso;
  /** texto secundário (cinza na súmula, giz2 na grama) */
  muted?: boolean;
  /** cor fixa (vence muted) */
  cor?: string;
  centro?: boolean;
  direita?: boolean;
  /** algarismos de largura fixa (placares, tabelas) */
  num?: boolean;
  tam?: number;
}
export function T({children, v = "corpo", peso, muted, cor, centro, direita, num, tam, style, ...resto}: PropsT) {
  const t = useTinta(), tituloVar = v === "h2" || v === "h3" || v === "nome";
  const st: TextStyle[] = [VAR[v], {color: cor ?? (muted ? t.muted : t.ink)}];
  if (peso && !tituloVar) st.push({fontFamily: texto(peso)});
  if (tituloVar && t.superficie === "grama" && v === "h2") st.push(SOMBRA_TXT);
  if (centro) st.push(estilos.centro);
  if (direita) st.push(estilos.direita);
  if (num) st.push(estilos.num);
  if (tam) st.push({fontSize: tam, lineHeight: Math.round(tam * (tituloVar ? 1.12 : 1.38))});
  // título de seção (h2) e subtítulo (h3): o nível vai para a web (aria-level), o celular só conhece "título"
  const papel = (v === "h2" || v === "h3") && !resto.accessibilityRole ? {accessibilityRole: "header" as const, "aria-level": v === "h2" ? 2 : 3} : null;
  return <Text {...papel} {...resto} style={[st, style]}>{children}</Text>;
}
const estilos = StyleSheet.create({centro: {textAlign: "center"}, direita: {textAlign: "right"}, num: {fontVariant: ["tabular-nums"]}});
