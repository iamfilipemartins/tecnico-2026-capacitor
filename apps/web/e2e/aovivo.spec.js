// Uma partida ao vivo do começo ao fim, com o relógio da página controlado (page.clock): pausa, troca, velocidade, o
// intervalo e o apito final; no jogo seguinte, pular para o fim. Sem erros no console.
import {expect, test} from "@playwright/test";

test("partida ao vivo: pausa, troca, velocidade, intervalo, apito e pular", async ({page}) => {
  const erros = [];
  page.on("pageerror", e => erros.push(e.message));
  page.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  // a mesma sorte em toda execução: uma lesão do seu time nos primeiros minutos trocaria a pausa pela troca obrigatória
  await page.addInitScript(() => { let s = 2026; Math.random = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
  await page.clock.install({time: new Date("2026-12-16T12:00:00Z")});
  await page.clock.pauseAt(new Date("2026-12-16T12:00:01Z"));  // o relógio só anda com runFor
  await page.goto("./");
  await page.locator('.cb[data-c="TEM"]').click();
  await page.locator("#comecar").click();
  await page.locator("#regrasOk").click();

  const minuto = async () => +(await page.locator("#vivoBox .relogio").getAttribute("aria-valuenow"));
  await page.locator("#jogar").click();
  await expect(page.locator("#vivoPausa")).toBeVisible();
  await page.clock.runFor(250 * 12);  // 1x: um minuto a cada 0,25 s (um gol segura o relógio por 2 s)
  const m1 = await minuto();
  expect(m1).toBeGreaterThan(0);

  // pausa: o relógio não anda
  await page.locator("#vivoPausa").click();
  await page.clock.runFor(5000);
  expect(await minuto()).toBe(m1);
  // troca: escolhe quem sai e quem entra
  await page.locator("#vivoTrocas").click();
  await page.locator("[data-sai]").nth(2).click();
  await page.locator("[data-entra]").first().click();
  await expect(page.locator("#vivoTrocas")).toHaveText("Trocas 1/5");
  await page.locator("#vivoFechar").click();
  await page.locator("#vivoSeguir").click();
  // velocidade 4x
  await page.locator("#vivoVel").click();
  await page.locator("#vivoVel").click();
  await expect(page.locator("#vivoVel")).toHaveText("4x");

  // até o fim: para no intervalo (e numa lesão do seu time, a troca obrigatória); o apito final mostra o resultado
  let intervalo = false;
  for (let i = 0; i < 200 && await page.locator("#vivoBox").isVisible(); i++) {
    await page.clock.runFor(500);
    if (!(await page.locator("#vivoBox").isVisible())) break;
    if (await page.locator("#vivoTroca [data-entra]").first().isVisible()) await page.locator("#vivoTroca [data-entra]").first().click();
    if (await page.locator("#vivoSeguir").isVisible()) {
      if ((await page.locator("#vivoSeguir").innerText()).includes("2º tempo")) intervalo = true;
      await page.locator("#vivoSeguir").click();
    }
  }
  expect(intervalo).toBe(true);
  await expect(page.locator("#vivoBox")).toBeHidden();
  await expect(page.locator("#jogar")).toBeEnabled();

  // rodada 2: pular para o fim
  await page.locator("#jogar").click();  // volta para a preparação
  await expect(page.locator("#jogar")).toContainText("rodada 2");
  await page.locator("#jogar").click();
  await page.clock.runFor(1000);
  await page.locator("#vivoPular").click();
  await expect(page.locator("#vivoBox")).toBeHidden();
  await page.locator("#jogar").click();
  await expect(page.locator("#jogar")).toContainText("rodada 3");
  expect(erros).toEqual([]);
});
