// O som da partida no app (export web, com o expo-audio): o apito e a torcida quando o jogo começa, o alto-falante, a pausa, a opção na
// aba Carreira e a escolha, que fica no aparelho. Conferido pelos arquivos que a página toca (a forma deles: packages/cena3d/tests/sons.test.js)
import {expect, test} from "@playwright/test";

test("o jogo começa com som, o alto-falante o desliga, e a escolha fica no aparelho", async ({page}) => {
  const erros = []; page.on("pageerror", e => erros.push(e.message)); page.on("console", m => { if (m.type() === "error") erros.push(m.text()); });
  await page.addInitScript(() => {
    window.tocou = []; window.midias = new Set(); const toca = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.midias.add(this); window.tocou.push(/([a-z]+)\.[0-9a-f]+\.wav/.exec(this.src)?.[1]); return toca.call(this); };
    let s = 2026; Math.random = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  });
  const T = id => page.getByTestId(id), tocou = () => page.evaluate(() => window.tocou), guardado = () => page.evaluate(() => Object.entries(localStorage).find(([k]) => k.endsWith("-som"))?.[1] ?? null);
  // o que soa agora, e o volume da torcida (de 0 a 1)
  const soando = () => page.evaluate(() => [...window.midias].filter(m => !m.paused && !m.ended).length), torcida = () => page.evaluate(() => Math.max(0, ...[...window.midias].filter(m => !m.paused && m.loop).map(m => m.volume)));
  await page.goto("./"); await T("clube-TEM").click(); await T("comecar").click(); await T("regrasOk").click(); await expect(T("jogar")).toContainText("rodada 1"); expect(await tocou()).toEqual([]);
  await T("jogar").click(); await expect(T("vivoSom")).toHaveAccessibleName("Som do jogo: ligado");
  await expect.poll(tocou).toEqual(expect.arrayContaining(["apitao", "torcida"])); await expect.poll(torcida).toBeGreaterThan(0.03);

  await T("vivoPausa").click(); await expect.poll(soando).toBe(0); await T("vivoSeguir").click(); await expect.poll(torcida).toBeGreaterThan(0.03);
  await T("vivoSom").click(); await expect(T("vivoSom")).toHaveAccessibleName("Som do jogo: desligado"); expect(await soando()).toBe(0); expect(await guardado()).toBe("0");
  const n = (await tocou()).length; await page.waitForTimeout(2500); expect((await tocou()).length).toBe(n);
  await T("vivoSom").click(); await expect.poll(torcida).toBeGreaterThan(0.03); await T("vivoSom").click();

  await T("vivoPular").click(); await expect(T("jogar")).toHaveText("Siga para a próxima rodada"); await T("jogar").click();
  await T("aba-car").click(); await expect(T("car-som")).toContainText("Desligado");
  await page.reload(); await T("aba-car").click(); await expect(T("car-som")).toContainText("Desligado"); await T("car-som").click(); await T("car-som-op-0").click(); await expect(T("car-som")).toContainText("Ligado"); expect(await guardado()).toBe("1");
  await T("jogar").click(); await expect(T("vivoSom")).toHaveAccessibleName("Som do jogo: ligado"); await expect.poll(tocou).toEqual(expect.arrayContaining(["apitao", "torcida"]));
  expect(erros).toEqual([]);
});
