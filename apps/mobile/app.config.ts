// Configuração do app Expo. As pastas android/ e ios/ não são versionadas: o `expo prebuild` gera as duas daqui
// (nome, identificador, ícones, splash). Enquanto o app Capacitor (apps/web) continua sendo o app oficial, este usa um
// identificador próprio (sufixo .novo), para os dois poderem ficar instalados juntos; na troca (fase 6) ele passa a
// usar o identificador de sempre e substitui o antigo.
import type {ExpoConfig} from "expo/config";

const VERDE = "#165630";
const ID = "io.github.iamfilipemartins.tecnico2026.novo";

const config: ExpoConfig = {
  name: "Técnico 2026",
  slug: "tecnico-2026",
  scheme: "tecnico2026",
  version: "0.1.0",
  orientation: "default",
  userInterfaceStyle: "automatic",
  icon: "./assets/icone.png",
  backgroundColor: VERDE,
  ios: {bundleIdentifier: ID, supportsTablet: true},
  android: {package: ID, adaptiveIcon: {foregroundImage: "./assets/icone-frente.png", backgroundColor: VERDE}},
  web: {output: "single", bundler: "metro"},
  plugins: [
    "expo-router",
    ["expo-splash-screen", {backgroundColor: VERDE, image: "./assets/icone-frente.png", imageWidth: 220}],
    ["expo-system-ui", {}]
  ],
  experiments: {typedRoutes: true}
};

export default config;
