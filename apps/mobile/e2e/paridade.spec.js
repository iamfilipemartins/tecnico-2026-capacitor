// Paridade com a versão web: o mesmo jogo salvo (gerado direto no motor por e2e/estado-ref.mjs, no meio da temporada)
// é aberto na build web (apps/web) e no app, e os números-chave têm de ser os mesmos: o topo, as chances do próximo
// jogo (força das escalações), a classificação, o caixa e a folha salarial.
import {expect, test} from "@playwright/test";
import {execFileSync} from "node:child_process";
import path from "node:path";

const WEB = "http://localhost:4173/";
const so = t => t.replace(/[\s:]+/g, "");
let salvo;

test.beforeAll(() => {
  const script = path.join(__dirname, "estado-ref.mjs");
  salvo = JSON.parse(execFileSync(process.execPath, ["--no-warnings", script, "TEM", "6"], {encoding: "utf8", maxBuffer: 64 << 20}));
});

/** abre uma versão com o jogo salvo já no localStorage */
async function abrir(page, url) {
  await page.addInitScript(s => { if (!sessionStorage.getItem("ref")) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.setItem("ref", "1"); } }, salvo);
  const erros = [];
  page.on("pageerror", e => erros.push(e.message));
  await page.goto(url);
  return erros;
}

async function lerWeb(page) {
  const erros = await abrir(page, WEB);
  await expect(page.locator("#tNome")).toHaveText("Tempestade");
  const topo = await page.locator("#tSub span").allInnerTexts();
  await page.locator('#tabs [data-t="esc"]').click();
  const chances = await page.locator('[aria-label^="Chances do"]').first().getAttribute("aria-label");
  await page.locator('#tabs [data-t="tab"]').click();
  const tabela = await page.locator(".tb tbody tr").evaluateAll(trs => trs.map(tr => [...tr.querySelectorAll("td")].slice(0, 7).map(td => td.innerText.trim()).join(" ")));
  await page.locator('#tabs [data-t="merc"]').click();
  const caixa = await page.locator(".mcx-n > div").allInnerTexts();
  return {erros, topo, chances, tabela, caixa: caixa.map(so)};
}

const LINHA = /^(\d+)º, (.+?), (\d+) pontos, (\d+) vitórias, (\d+) empates, (\d+) derrotas, saldo ([+-]?\d+)/;
async function lerApp(page) {
  const erros = await abrir(page, "./");
  await expect(page.getByTestId("jogar")).toContainText("rodada 7");
  const topo = await page.getByTestId("topo-sub").locator("> *").allInnerTexts();
  await page.getByTestId("aba-esc").click();
  const chances = await page.locator('[aria-label^="Chances do"]').first().getAttribute("aria-label");
  await page.getByTestId("aba-tab").click();
  const rotulos = await page.getByTestId("tabela").locator('[aria-label*=" pontos, "]').evaluateAll(xs => xs.map(x => x.getAttribute("aria-label")));
  const tabela = rotulos.map(r => { const m = LINHA.exec(r); return m ? m.slice(1).join(" ") : r; });
  await page.getByTestId("aba-merc").click();
  const caixa = await page.getByTestId("merc-caixa").locator('[aria-label^="Caixa"], [aria-label^="Folha salarial"], [aria-label^="Elenco"]').evaluateAll(xs => xs.map(x => x.getAttribute("aria-label")));
  return {erros, topo, chances, tabela, caixa: caixa.map(so)};
}

test("o mesmo jogo salvo mostra os mesmos números na versão web e no app", async ({browser}) => {
  const ctxW = await browser.newContext(), ctxA = await browser.newContext({baseURL: test.info().project.use.baseURL});
  const web = await lerWeb(await ctxW.newPage()), app = await lerApp(await ctxA.newPage());
  if (process.env.MOSTRAR) console.log(JSON.stringify({web, app}, null, 1));   // MOSTRAR=1: imprime o que foi comparado
  expect(web.tabela).toHaveLength(20);
  expect(web.caixa).toHaveLength(3);
  expect(app.topo).toEqual(web.topo);
  expect(app.chances).toEqual(web.chances);
  expect(app.tabela).toEqual(web.tabela);
  expect(app.caixa).toEqual(web.caixa);
  expect([...web.erros, ...app.erros]).toEqual([]);
});
