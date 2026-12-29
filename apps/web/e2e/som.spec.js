// O som da partida: o apito e a torcida quando o jogo começa, o botão do alto-falante, a pausa, a opção na aba Carreira e a escolha, que
// fica no aparelho. O que se ouve é conferido pelo que a página manda tocar (o volume e a forma de cada som: packages/cena3d/tests/sons.test.js).
import {expect, test} from "@playwright/test";

test("o jogo começa com som, o alto-falante o desliga, e a escolha fica no aparelho", async ({page}) => {
  const erros = []; page.on("pageerror", e => erros.push(e.message)); page.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  // cada som que a página manda tocar (pela duração, em ms) e o volume da torcida
  await page.addInitScript(() => {
    window.tocou = []; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.tocou.push(Math.round(this.buffer.duration * 1000)); return st.apply(this, a); };
    window.volumes = []; const v = AudioParam.prototype.setTargetAtTime; AudioParam.prototype.setTargetAtTime = function (x, ...a) { window.volumes.push(x); return v.call(this, x, ...a); };
    let s = 2026; Math.random = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  });
  const som = page.locator("#vivoSom"), tocou = () => page.evaluate(() => window.tocou), torcida = () => page.evaluate(() => window.volumes.at(-1)), guardado = () => page.evaluate(() => Object.entries(localStorage).find(([k]) => k.endsWith("-som"))?.[1] ?? null);
  await page.goto("./"); await page.locator('.cb[data-c="TEM"]').click(); await page.locator("#comecar").click(); await page.locator("#regrasOk").click();
  expect(await tocou()).toEqual([]);  // nada toca antes do jogo
  await page.locator("#jogar").click();
  await expect(som).toHaveAttribute("aria-pressed", "true"); await expect(som).toHaveAccessibleName("Som do jogo");
  await expect.poll(tocou).toEqual(expect.arrayContaining([1600, 9000])); expect(await torcida()).toBeGreaterThan(0.05);

  // pausado, silêncio; de volta, a torcida também volta
  await page.locator("#vivoPausa").click(); expect(await torcida()).toBe(0);
  await page.locator("#vivoSeguir").click(); await expect.poll(torcida).toBeGreaterThan(0.05);
  // o alto-falante: nada mais toca, e a escolha fica guardada
  await som.click(); await expect(som).toHaveAttribute("aria-pressed", "false"); expect(await torcida()).toBe(0); expect(await guardado()).toBe("0");
  const n = (await tocou()).length; await page.waitForTimeout(2500); expect((await tocou()).length).toBe(n);
  await som.click(); await expect(som).toHaveAttribute("aria-pressed", "true"); expect(await torcida()).toBeGreaterThan(0.05); await som.click();

  // na aba Carreira, a mesma escolha, também depois de abrir a página de novo
  await page.locator("#vivoPular").click(); await expect(page.locator("#jogar")).toContainText("próxima rodada"); await page.locator("#jogar").click();
  await page.locator('#tabs [data-t="car"]').click(); await expect(page.locator("#somSel")).toHaveValue("0");
  await page.reload(); await page.locator('#tabs [data-t="car"]').click(); await expect(page.locator("#somSel")).toHaveValue("0");
  await page.locator("#somSel").selectOption("1"); expect(await guardado()).toBe("1");
  await page.locator("#jogar").click(); await expect(som).toHaveAttribute("aria-pressed", "true"); await expect.poll(tocou).toEqual(expect.arrayContaining([1600, 9000]));
  expect(erros).toEqual([]);
});
