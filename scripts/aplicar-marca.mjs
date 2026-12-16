// Aplica outra marca aos projetos nativos (para uma versão com outro nome, montada fora deste repositório).
// Uso: node scripts/aplicar-marca.mjs caminho/da/marca   (a pasta tem marca.json e, se quiser, nativo/)
//  - marca.json: {"nome": "Nome do app", "appId": "com.exemplo.app"};
//  - nativo/: arquivos copiados por cima do projeto, nos mesmos caminhos (ícones e telas de abertura já gerados,
//    por exemplo android/app/src/main/res/... e ios/App/App/Assets.xcassets/...).
// O nome dentro do jogo (título, cabeçalho, arquivo salvo) vem da base: NOMES.jogo (src/marca.js).
import fs from "node:fs";
import path from "node:path";

const pasta = process.argv[2];
if (!pasta) throw new Error("uso: node scripts/aplicar-marca.mjs caminho/da/marca");
const {nome, appId} = JSON.parse(fs.readFileSync(path.join(pasta, "marca.json"), "utf8"));
if (!nome || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(appId || "")) throw new Error("marca.json precisa de nome e appId (ex.: com.exemplo.app)");
const xml = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function trocar(arquivo, regras) {
  let s = fs.readFileSync(arquivo, "utf8");
  for (const [de, para] of regras) {
    if (!de.test(s)) throw new Error(`${arquivo}: não achei ${de}`);
    s = s.replace(de, para);
  }
  fs.writeFileSync(arquivo, s);
  console.log("marca aplicada:", arquivo);
}

const cap = JSON.parse(fs.readFileSync("capacitor.config.json", "utf8"));
fs.writeFileSync("capacitor.config.json", JSON.stringify({...cap, appId, appName: nome}, null, 2) + "\n");
console.log("marca aplicada: capacitor.config.json");
trocar("android/app/build.gradle", [[/applicationId "[^"]+"/, `applicationId "${appId}"`]]);
trocar("android/app/src/main/res/values/strings.xml", [
  [/(<string name="app_name">)[^<]*/, `$1${xml(nome)}`], [/(<string name="title_activity_main">)[^<]*/, `$1${xml(nome)}`],
  [/(<string name="package_name">)[^<]*/, `$1${appId}`], [/(<string name="custom_url_scheme">)[^<]*/, `$1${appId}`]
]);
trocar("ios/App/App.xcodeproj/project.pbxproj", [[/PRODUCT_BUNDLE_IDENTIFIER = [^;]+;/g, `PRODUCT_BUNDLE_IDENTIFIER = ${appId};`]]);
trocar("ios/App/App/Info.plist", [[/(<key>CFBundleDisplayName<\/key>\s*<string>)[^<]*/, `$1${xml(nome)}`]]);

const nativo = path.join(pasta, "nativo");
if (fs.existsSync(nativo)) {
  fs.cpSync(nativo, ".", {recursive: true});
  console.log("arquivos nativos copiados de", nativo);
}
