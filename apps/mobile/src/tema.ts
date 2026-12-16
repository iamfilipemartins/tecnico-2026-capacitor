// Cores e fontes da versão web (apps/web/src/ui/estilos/01-base.css), nos dois modos (claro e escuro)
import {useColorScheme} from "react-native";

const claro = {bg: "#ffffff", ink: "#13201a", muted: "#5f7067", line: "#e2e9e5", panel: "#f2f6f3", pitch: "#1d7a42", g1: "#2e8b4c", g2: "#287f45",
  win: "#0b7a43", draw: "#9aa6a0", loss: "#c2331f", sel: "#ecf6ef", aviso: "#fff6c7"};
const escuro: typeof claro = {bg: "#0c1410", ink: "#e9f1ec", muted: "#9bb0a4", line: "#213129", panel: "#131e18", pitch: "#3fae6a", g1: "#1b5a33", g2: "#17502d",
  win: "#3fbf7a", draw: "#6d7a73", loss: "#ff7a63", sel: "#11251a", aviso: "#2f2b0e"};
/** cores que não mudam com o modo: giz das linhas do campo, amarelo da ação principal e a borda dele */
export const FIXAS = {chalk: "#f4f8f2", acc: "#ffd400", accb: "#b38f00", accTxt: "#1a1a00", verde: "#165630"};
export type Cores = typeof claro;

export function useCores(): Cores { return useColorScheme() === "dark" ? escuro : claro; }

/** famílias (cada peso é um arquivo, gerado por scripts/fontes.py): Archivo para o texto, Big Shoulders para nomes,
 * placares e títulos */
export const FONTES = {
  "Archivo-400": require("../assets/fontes/Archivo-400.ttf"),
  "Archivo-500": require("../assets/fontes/Archivo-500.ttf"),
  "Archivo-600": require("../assets/fontes/Archivo-600.ttf"),
  "Archivo-700": require("../assets/fontes/Archivo-700.ttf"),
  "Archivo-800": require("../assets/fontes/Archivo-800.ttf"),
  "BigShoulders-700": require("../assets/fontes/BigShoulders-700.ttf"),
  "BigShoulders-800": require("../assets/fontes/BigShoulders-800.ttf")
};
export const texto = (peso: 400 | 500 | 600 | 700 | 800 = 400) => `Archivo-${peso}`;
export const titulo = (peso: 700 | 800 = 800) => `BigShoulders-${peso}`;
