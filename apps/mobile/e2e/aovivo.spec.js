// Uma partida ao vivo no app (export web), com o relógio da página nas mãos do teste (page.clock): começar o jogo, pausar
// (o relógio para), fazer uma substituição, mudar a velocidade, ir para segundo plano e voltar (o jogo fica pausado),
// chegar ao intervalo, começar o 2º tempo e ouvir o apito final. Lesões e goleiro expulso, se acontecerem, são resolvidos no painel de trocas. Nenhum erro no console.
import {expect, test} from "@playwright/test";

/** o minuto e a situação do painel de LED ("Tempestade 0, Minuano 1 · pausado, 12 minutos") */
async function painel(page) {
  const r = await page.getByTestId("vivoLed").getAttribute("aria-label");
  return {r, m: Number(/, (\d+) minutos$/.exec(r)?.[1] ?? NaN)};
}
/** o texto de um botão que pode não estar na tela ("" se não está) */
const texto = async (page, id) => (await page.getByTestId(id).count()) ? await page.getByTestId(id).textContent() : "";
/** troca obrigatória (lesão, goleiro expulso): escolhe no painel e segue */
async function resolverPendencia(page) {
  for (const sel of ['[data-testid^="troca-entra-"]', '[data-testid^="troca-entrag-"]', '[data-testid^="troca-gol-"]', '[data-testid="vivoSem"]', '[data-testid="vivoSemGol"]']) {
    const l = page.locator(sel).first();
    if (await l.count()) { await l.click(); await page.clock.runFor(50); return true; }
  }
  return false;
}
/** com uma troca obrigatória esperando, faz a troca e a bola volta a rolar */
async function semPendencia(page) {
  if (!(await page.getByText("Escolha quem entra no painel de trocas.").count())) return;
  await resolverPendencia(page);
  if ((await texto(page, "vivoSeguir")) === "Continuar") await page.getByTestId("vivoSeguir").click();
}
/** anda o relógio até a condição valer, resolvendo as trocas obrigatórias pelo caminho */
async function andarAte(page, cond, passo = 500) {
  for (let i = 0; i < 200; i++) {
    if (await cond()) return;
    await semPendencia(page);
    await page.clock.runFor(passo);
  }
  throw new Error("o relógio não chegou lá");
}

test("partida ao vivo: pausa, troca, velocidade, segundo plano, intervalo e apito final", async ({page}) => {
  const erros = [];
  page.on("pageerror", e => erros.push(e.message));
  page.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  await page.clock.install();
  await page.goto("./");
  await page.getByTestId("clube-TEM").click();
  await page.getByTestId("comecar").click();
  await page.getByTestId("regrasOk").click();
  await expect(page.getByTestId("jogar")).toContainText("rodada 1");

  // daqui em diante o tempo só anda quando o teste manda
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByTestId("jogar").click();
  await page.clock.runFor(100);                                      // o Jogar espera um quadro antes de começar
  await expect(page.getByTestId("vivoPausa")).toHaveText("Pausar");
  await expect(page.getByTestId("vivoVel")).toHaveText("1x");
  await expect(page.getByTestId("salvarRap")).toHaveCount(0);       // sem o Salvar na partida ao vivo

  // 1x: um minuto a cada 0,25 s
  await andarAte(page, async () => (await painel(page)).m >= 8, 250);
  await semPendencia(page);
  await page.getByTestId("vivoPausa").click();
  await expect(page.getByTestId("vivoSeguir")).toHaveText("Continuar");
  const parado = await painel(page);
  expect(parado.r).toContain("pausado");
  await page.clock.runFor(5000);
  expect((await painel(page)).m).toBe(parado.m);                     // pausado, o relógio não anda

  // substituição: o painel de trocas abre com quem sai já escolhido; entra o primeiro do banco, e a troca vai para os lances
  const feitas = Number(/(\d)\/5/.exec(await texto(page, "vivoTrocas"))[1]);   // uma lesão antes pode ter gastado uma
  await page.getByTestId("vivoTrocas").click();
  await expect(page.getByTestId("vivoTroca")).toBeVisible();
  await page.locator('[data-testid^="troca-entra-"]').first().click();
  await expect(page.getByTestId("vivoTrocas")).toHaveText(`Trocas ${feitas + 1}/5`);
  const lance = `[aria-label^="${parado.m}', substituição: entrou "]`;
  await expect(page.getByTestId("vivoBox").locator(lance)).toHaveCount(1);

  // velocidade: 2x e 4x
  await page.getByTestId("vivoVel").click();
  await expect(page.getByTestId("vivoVel")).toHaveText("2x");
  await page.getByTestId("vivoVel").click();
  await expect(page.getByTestId("vivoVel")).toHaveText("4x");

  // continua até o intervalo
  await page.getByTestId("vivoSeguir").click();
  await expect(page.getByTestId("vivoPausa")).toBeVisible();
  // 4x: um minuto a cada 62,5 ms (a festa de um gol segura o relógio por 2 s: vale uma janela sem gol)
  let quatro = false;
  for (let i = 0; i < 30 && !quatro; i++) { await semPendencia(page); const m0 = (await painel(page)).m; await page.clock.runFor(250); quatro = (await painel(page)).m - m0 === 4; }
  expect(quatro).toBe(true);

  // o app vai para segundo plano: o relógio para e o jogo fica pausado; de volta, ele espera o Continuar
  await semPendencia(page);
  const visivel = v => page.evaluate(v => { Object.defineProperty(document, "visibilityState", {configurable: true, get: () => v}); document.dispatchEvent(new Event("visibilitychange")); }, v);
  await visivel("hidden");
  await expect(page.getByTestId("vivoSeguir")).toHaveText("Continuar");
  const fundo = (await painel(page)).m;
  await visivel("visible");
  await page.clock.runFor(3000);
  expect((await painel(page)).m).toBe(fundo);
  await page.getByTestId("vivoSeguir").click();
  await andarAte(page, async () => (await texto(page, "vivoSeguir")) === "Começar 2º tempo");
  expect((await painel(page)).r).toContain("intervalo, 45 minutos");
  await page.clock.runFor(3000);
  expect((await painel(page)).m).toBe(45);                           // no intervalo, o relógio espera

  // 2º tempo até o apito final: o resumo da rodada, com a troca nos lances e nas escalações
  await page.getByTestId("vivoSeguir").click();
  await andarAte(page, async () => (await page.getByTestId("jogar").count()) > 0);
  await expect(page.getByTestId("jogar")).toHaveText("Siga para a próxima rodada");
  await expect(page.getByTestId("rodada-placar")).toBeVisible();
  await expect(page.getByTestId("rodada-placar").locator(lance)).toHaveCount(1);
  await expect(page.getByTestId("eventos-jogo")).toBeVisible();
  expect(erros).toEqual([]);
});
