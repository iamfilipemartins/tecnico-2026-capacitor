// Configuração do app Expo. As pastas android/ e ios/ não são versionadas: o `expo prebuild` gera as duas daqui
// (nome, identificador, ícones, splash). Enquanto o app Capacitor (apps/web) continua sendo o app oficial, este usa o
// identificador dele com o sufixo .novo (SUFIXO), para os dois poderem ficar instalados juntos; na troca (fase 6) o
// sufixo sai e ele substitui o antigo.
//
// Outra marca (uma versão montada fora deste repositório, como a de apps/web/scripts/aplicar-marca.mjs): MARCA=pasta,
// relativo à pasta onde o comando foi chamado. A pasta tem marca.json ({"nome": "Nome do app", "appId":
// "com.exemplo.app"}) e, se quiser, expo/icone.png (1024×1024, sem transparência), expo/icone-frente.png (a frente do
// ícone adaptável do Android, com transparência) e expo/splash.png (o desenho da abertura, com transparência). O nome
// dentro do jogo vem do conjunto de dados (NOMES.jogo, com DADOS=caminho).
import fs from "node:fs";
import path from "node:path";
import type {ExpoConfig} from "expo/config";

const VERDE = "#165630", SUFIXO = ".novo";

interface Marca {nome: string; appId: string; esquema: string; icone: string; frente: string; splash: string; largura: number}
function marca(): Marca {
  const padrao = {nome: "Técnico 2026", appId: "io.github.iamfilipemartins.tecnico2026", esquema: "tecnico2026",
    icone: "./assets/icone.png", frente: "./assets/icone-frente.png", splash: "./assets/icone-frente.png", largura: 220};
  if (!process.env.MARCA) return padrao;
  const pasta = path.resolve(process.env.INIT_CWD || process.cwd(), process.env.MARCA);
  const {nome, appId} = JSON.parse(fs.readFileSync(path.join(pasta, "marca.json"), "utf8")) as {nome?: string; appId?: string};
  if (!nome || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(appId || "")) throw new Error("marca.json precisa de nome e appId (ex.: com.exemplo.app)");
  const arte = (arq: string, senao: string) => { const p = path.join(pasta, "expo", arq); return fs.existsSync(p) ? p : senao; };
  const splash = arte("splash.png", padrao.splash);
  // o esquema de links sai do fim do identificador (burroougenio://), para duas marcas instaladas não disputarem os links
  return {nome, appId: appId!, esquema: appId!.split(".").pop()!.replace(/_/g, ""), icone: arte("icone.png", padrao.icone),
    frente: arte("icone-frente.png", padrao.frente), splash, largura: splash === padrao.splash ? padrao.largura : 300};
}
const M = marca();

const config: ExpoConfig = {
  name: M.nome,
  slug: "tecnico-2026",
  scheme: M.esquema,
  version: "0.1.0",
  orientation: "default",
  userInterfaceStyle: "automatic",
  icon: M.icone,
  backgroundColor: VERDE,
  ios: {bundleIdentifier: M.appId + SUFIXO, supportsTablet: true},
  android: {package: M.appId + SUFIXO, adaptiveIcon: {foregroundImage: M.frente, backgroundColor: VERDE}},
  web: {output: "single", bundler: "metro", name: M.nome},
  plugins: [
    "expo-router",
    ["expo-splash-screen", {backgroundColor: VERDE, image: M.splash, imageWidth: M.largura}],
    ["expo-system-ui", {}]
  ],
  experiments: {typedRoutes: true}
};

export default config;
