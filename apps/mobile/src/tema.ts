// Cores e fontes da versão web (apps/web/src/ui/estilos: 01-base.css e a camada de jogo, 07-jogo.css), nos dois modos.
// A tela é o gramado (faixas campo1/campo2, texto em giz) e o conteúdo fica em súmulas (cartões) com a tinta escura
// (ou clara, no modo escuro). Cada texto pega a cor da superfície em que está: useTinta().
import {createContext, useContext, useSyncExternalStore} from "react";
import {Appearance} from "react-native";

const claro = {
  // súmula: fundo, tinta, texto secundário, fios, painel (fundo de destaque dentro da súmula), linha escolhida, aviso
  bg: "#ffffff", ink: "#13201a", muted: "#5b6c63", line: "#e3eae5", panel: "#f1f5f2", sel: "#ecf6ef", aviso: "#fff6c7",
  // gramado: faixas, o verde escuro das abas e a aresta (borda de baixo) dos botões
  campo1: "#237b42", campo2: "#1f7140", campoEsc: "#165630", aresta: "#c4d1c9",
  // verde do jogo, faixas do cabeçalho
  pitch: "#1d7a42", g1: "#2e8b4c", g2: "#287f45",
  // vitória, empate, derrota; linhas sobre o desenho do campo; Copa
  win: "#0b7a43", draw: "#9aa6a0", loss: "#c2331f", jline: "rgba(0,0,0,.42)", copa: "#b8560d",
  // cores das posições: goleiro, defesa, meio, ataque
  gG: "#b06a00", gD: "#2459c4", gM: "#157a44", gA: "#c23636"
};
const escuro: typeof claro = {
  bg: "#15241c", ink: "#e9f1ec", muted: "#9bb0a4", line: "#24372d", panel: "#1c2e24", sel: "#11251a", aviso: "#2f2b0e",
  campo1: "#123620", campo2: "#10311d", campoEsc: "#0a2214", aresta: "#050c08",
  pitch: "#3fae6a", g1: "#1b5a33", g2: "#17502d",
  win: "#3fbf7a", draw: "#6d7a73", loss: "#ff7a63", jline: "rgba(255,255,255,.5)", copa: "#f08a3c",
  gG: "#f2a93b", gD: "#82acff", gM: "#55d08d", gA: "#ff8484"
};
/** cores que não mudam com o modo: giz (texto sobre a grama), amarelo da ação principal e a borda dele, placar */
export const FIXAS = {
  giz: "#f3f8f1", giz2: "rgba(243,248,241,.82)", linhaGiz: "rgba(255,255,255,.22)", chalk: "#f4f8f2",
  acc: "#ffd400", accb: "#b38f00", accTxt: "#1a1a00", verde: "#165630",
  /** faixa de cima do placar (rótulo) e o miolo com os gols */
  placarRot: "#0f3b25", placarRotTxt: "#cfe7d7", placarGols: "#0e1311"
};
export type Cores = typeof claro;

// o modo do sistema (claro ou escuro), com um ouvinte só para o app todo; cada componente lê o valor guardado. (No
// export web, o useColorScheme lê a media query a cada desenho e põe um ouvinte nela em cada componente que o usa:
// centenas por aba, ligados e desligados a cada troca de aba.)
let modo = Appearance.getColorScheme();
const ouvintesModo = new Set<() => void>();
Appearance.addChangeListener(({colorScheme}) => { modo = colorScheme; for (const f of ouvintesModo) f(); });
const assinarModo = (f: () => void) => { ouvintesModo.add(f); return () => { ouvintesModo.delete(f); }; };
/** true no modo escuro do sistema (o mesmo que useColorScheme() === "dark") */
export const useEscuro = () => useSyncExternalStore(assinarModo, () => modo) === "dark";
export function useCores(): Cores { return useEscuro() ? escuro : claro; }

/** onde o conteúdo está: sobre a grama (texto em giz) ou numa súmula (tinta) */
export type Superficie = "grama" | "sumula";
export const SuperficieCtx = createContext<Superficie>("grama");
export interface Tinta { ink: string; muted: string; line: string; superficie: Superficie }
/** cores do texto e dos fios na superfície atual */
export function useTinta(): Tinta {
  const c = useCores(), s = useContext(SuperficieCtx);
  return s === "grama" ? {ink: FIXAS.giz, muted: FIXAS.giz2, line: FIXAS.linhaGiz, superficie: s} : {ink: c.ink, muted: c.muted, line: c.line, superficie: s};
}

/** sombra curta das súmulas e placares (0 2px 0 rgba(0,0,0,.14) na versão web) */
export const SOMBRA = {shadowColor: "#000", shadowOffset: {width: 0, height: 2}, shadowOpacity: 0.14, shadowRadius: 0, elevation: 2} as const;
/** sombra dos títulos sobre a grama */
export const SOMBRA_TXT = {textShadowColor: "rgba(0,0,0,.18)", textShadowOffset: {width: 0, height: 2}, textShadowRadius: 0} as const;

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
export type Peso = 400 | 500 | 600 | 700 | 800;
export const texto = (peso: Peso = 400) => `Archivo-${peso}`;
export const titulo = (peso: 700 | 800 = 800) => `BigShoulders-${peso}`;
