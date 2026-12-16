import {defineConfig} from "vite";
import {viteSingleFile} from "vite-plugin-singlefile";
import fs from "node:fs";
import path from "node:path";
import {pathToFileURL} from "node:url";
import crypto from "node:crypto";

// Dois alvos a partir do mesmo código:
//  - versão web (padrão): pasta dist/, publicada no GitHub Pages; abre sem internet (sw.js) e leva as fontes;
//  - artefato (--mode artefato): um único index.html em dist-artefato/, para publicar como artefato do Claude;
//    plataforma web (window.claude) e fontes do Google Fonts, como no artefato.
// Conjunto de dados (alias @dados): a base fictícia (packages/dados). Com DADOS=caminho, usa outra base com as
// mesmas exportações (docs/DADOS.md), guardada fora do repositório: por exemplo, uma versão pessoal com nomes reais.
// manifesto da versão web; nome e nome curto vêm do nome do jogo
const MANIFESTO = {"description": "Jogo de gerenciamento de futebol: escale o time, jogue as 38 rodadas, a Copa e o playoff de acesso.", "lang": "pt-BR", "start_url": "./", "scope": "./", "display": "standalone", "orientation": "any", "background_color": "#165630", "theme_color": "#165630", "icons": [{"src": "icone-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"}, {"src": "icone-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"}, {"src": "icone-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]};

export default defineConfig(async ({mode}) => {
  const artefato = mode === "artefato";
  const r = p => path.resolve(import.meta.dirname, p);
  // DADOS é relativo à pasta onde o comando foi chamado (INIT_CWD: o npm roda o script dentro de apps/web)
  const ficticio = r("../../packages/dados/src/ficticio.ts");
  const dados = process.env.DADOS ? path.resolve(process.env.INIT_CWD || process.cwd(), process.env.DADOS) : ficticio;
  if (!fs.existsSync(dados)) throw new Error(`Conjunto de dados não encontrado: ${dados}`);
  const ficticia = dados === ficticio;
  const {NOMES} = await import(pathToFileURL(dados).href);
  // nome do jogo (src/marca.js): o padrão, ou o da base (NOMES.jogo.nome)
  const nomeJogo = NOMES.jogo?.nome || "Técnico 2026";
  const tituloArtefato = NOMES.titulo || (ficticia ? `${nomeJogo} · base fictícia` : nomeJogo);
  return {
    base: "./",
    // ícones e manifesto da versão web; o artefato é um HTML único e não leva arquivos ao lado
    publicDir: artefato ? false : "public",
    resolve: {
      alias: {
        "@dados": dados,
        "@plataforma": r(artefato ? "src/platform/web.js" : "src/platform/site.js"),
        "@fontes": r(artefato ? "src/ui/estilos/fontes-vazio.css" : "src/ui/estilos/fontes.css")
      }
    },
    plugins: [
      {
        name: "cabecalho",
        // nome do jogo no título e no cabeçalho; o artefato da base fictícia leva isso no título, para não ser confundido
        // com uma versão com outra base (que pode trazer o próprio título em NOMES.titulo)
        transformIndexHtml: html => html.replaceAll("Técnico 2026", nomeJogo).replace(/<title>[^<]*<\/title>/, `<title>${artefato ? tituloArtefato : nomeJogo}</title>`)
          .replace("<!--CABECALHO-->", artefato ? [
          `<meta name="claude:search" content="${NOMES.txt.sobre}">`,
          `<link rel="preconnect" href="https://fonts.googleapis.com">`,
          `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`,
          `<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap" rel="stylesheet">`,
          `<link href="https://fonts.googleapis.com/css2?family=Big+Shoulders+Display:wght@600..900&display=swap" rel="stylesheet">`
        ].join("\n") : [
          // versão web: instalável na Tela de Início (iPhone) e como app (Android, computador)
          `<link rel="manifest" href="manifest.webmanifest">`,
          `<link rel="icon" type="image/png" href="icone-192.png">`,
          `<link rel="apple-touch-icon" href="apple-touch-icon.png">`,
          `<meta name="apple-mobile-web-app-capable" content="yes">`,
          `<meta name="mobile-web-app-capable" content="yes">`,
          `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`,
          `<meta name="apple-mobile-web-app-title" content="${nomeJogo}">`
        ].join("\n"))
      },
      // versão web (GitHub Pages): sw.js com a lista de arquivos desta build, para abrir sem internet
      !artefato && {
        name: "service-worker",
        apply: "build",
        generateBundle(_, bundle) {
          // manifesto (instalar na Tela de Início) com o nome do jogo
          this.emitFile({type: "asset", fileName: "manifest.webmanifest", source: JSON.stringify({...MANIFESTO, name: nomeJogo, short_name: nomeJogo}, null, 2)});
          const arquivos = [...new Set([...Object.keys(bundle).filter(f => !f.endsWith(".map")), "manifest.webmanifest", ...fs.readdirSync(r("public"))])].sort();
          const versao = crypto.createHash("sha256").update(arquivos.join("\n")).digest("hex").slice(0, 12);
          const source = fs.readFileSync(r("src/platform/sw-modelo.js"), "utf8")
            .replaceAll("__VERSAO__", versao).replaceAll("__ARQUIVOS__", JSON.stringify(arquivos.map(f => "./" + f)));
          this.emitFile({type: "asset", fileName: "sw.js", source});
        }
      },
      artefato && viteSingleFile({removeViteModuleLoader: true})
    ].filter(Boolean),
    build: {
      // outra base: pasta própria, para não misturar com as builds da base fictícia
      outDir: (artefato ? "dist-artefato" : "dist") + (ficticia ? "" : "-outra-base"),
      emptyOutDir: true,
      target: "es2022",
      // CSS sem minificar: o minificador juntava "font" com "font-stretch: 92%" numa declaração inválida (o texto caía na
      // fonte padrão) e trocava as cores light-dark() por variáveis próprias. Assim o estilo fica igual ao do artefato.
      cssMinify: false,
      chunkSizeWarningLimit: 2000
    }
  };
});
