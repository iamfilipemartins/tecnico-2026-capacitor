// Metro no monorepo: o Expo já enxerga os pacotes do workspace (packages/motor e packages/dados).
// @dados é o conjunto de dados: a base fictícia, ou outra com as mesmas exportações apontada por DADOS=caminho
// (relativo à pasta onde o comando foi chamado), como na versão web (docs/DADOS.md).
const path = require("node:path");
const fs = require("node:fs");
const {getDefaultConfig} = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const ficticio = path.resolve(__dirname, "../../packages/dados/src/ficticio.ts");
const dados = process.env.DADOS ? path.resolve(process.env.INIT_CWD || process.cwd(), process.env.DADOS) : ficticio;
if (!fs.existsSync(dados)) throw new Error(`Conjunto de dados não encontrado: ${dados}`);
config.watchFolders = [...(config.watchFolders || []), path.dirname(dados)];
const resolver = config.resolver.resolveRequest;
config.resolver.resolveRequest = (ctx, nome, plataforma) =>
  nome === "@dados" ? {type: "sourceFile", filePath: dados} : (resolver || ctx.resolveRequest)(ctx, nome, plataforma);
module.exports = config;
