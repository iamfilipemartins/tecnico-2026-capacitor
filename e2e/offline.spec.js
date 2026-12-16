// Versão web (GitHub Pages): depois da primeira visita, o jogo abre e continua sem internet.
import {expect, test} from "@playwright/test";

test("abre sem internet e mantém o jogo salvo", async ({page, context}) => {
  await page.goto("./");
  test.skip(await page.locator('link[rel="manifest"]').count() === 0, "build sem versão web (artefato)");
  await expect(page.locator(".cb")).toHaveCount(40);
  // espera o service worker guardar os arquivos e passar a controlar a página
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await page.locator(".cb").nth(3).click();
  await page.locator("#comecar").click();
  await page.locator("#regrasOk").click();
  const clube = await page.locator("#tNome").textContent();

  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#tNome")).toHaveText(clube);
  await expect(page.locator("#jogar")).toContainText("rodada 1");
  await page.locator("#jogar").click();
  await page.locator("#vivoPular").click();
  await page.locator("#jogar").click();
  await expect(page.locator("#jogar")).toContainText("rodada 2");
  await context.setOffline(false);
});

test("manifesto e ícones para a Tela de Início", async ({page, request}) => {
  await page.goto("./");
  test.skip(await page.locator('link[rel="manifest"]').count() === 0, "build sem versão web (artefato)");
  const m = await (await request.get("manifest.webmanifest")).json();
  expect(m.display).toBe("standalone");
  expect(m.name).toBe(await page.title());
  for (const i of m.icons) expect((await request.get(i.src)).ok(), i.src).toBe(true);
  expect((await request.get("apple-touch-icon.png")).ok()).toBe(true);
});
