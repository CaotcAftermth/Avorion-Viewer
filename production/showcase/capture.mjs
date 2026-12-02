import { chromium } from "playwright";
import { readFile, writeFile, mkdir, copyFile, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { startViewer } from "./server.mjs";

const bridge =
  "globalThis.__production = {scene,preferences,workspace,openXmlFile,selectStructure,refreshStructure,render,draw:()=>renderers.forEach(r=>r.draw?.())};";
const seconds = (config, id) => config.scenes.find((s) => s.id === id).seconds;
export const pad = (i) => String(i).padStart(4, "0");
const exists = (path) =>
  stat(path).then(
    (s) => s.size > 1000,
    () => false,
  );
export async function capture(config, dir, which, sample = false) {
  await mkdir(dir, { recursive: true });
  const server = await startViewer(config);
  let browser;
  try {
    browser = await chromium.launch({
      channel:
        process.env.SHOWCASE_BROWSER ||
        (process.platform === "win32" ? "msedge" : "chromium"),
      headless: true,
    });
    const page = await browser.newPage({
      viewport: { width: 1536, height: 722 },
      deviceScaleFactor: 2.5,
    });
    await page.route("**/src/app.js", async (route) => {
      const original = await route.fetch();
      await route.fulfill({
        response: original,
        body: (await original.text()) + "\n" + bridge,
      });
    });
    await page.addInitScript(() =>
      localStorage.setItem("avorion-viewer.input-style-chosen.v1", "1"),
    );
    await page.goto(server.url);
    await page.waitForFunction(() => globalThis.__production);
    const input = {
      names: server.names,
      ship: await readFile(config.ship, "utf8"),
      turret: await readFile(config.turret, "utf8"),
      component: config.component.file
        ? await readFile(config.component.file, "utf8")
        : null,
    };
    const info = await page.evaluate(
      async ({ config, input }) => {
        document.querySelectorAll("dialog[open]").forEach((d) => d.close());
        const { prepare } = await import("/capture-stage.js");
        globalThis.stage = await prepare(
          globalThis.__production,
          config,
          input,
        );
        return stage.info;
      },
      { config, input },
    );
    console.log("Loaded", info);
    await page.waitForFunction(
      () => !stage.scene.renderPreparing && !stage.scene.renderError,
    );
    await page.locator("#toast").waitFor({ state: "hidden" });
    await page.mouse.move(0, 0);
    const has = (id) => which.includes(id);
    const save = async (file, data) =>
      writeFile(join(dir, file), Buffer.from(data, "base64"));
    async function moving(track, count, type) {
      await mkdir(join(dir, track), { recursive: true });
      const length = Math.max(2, count),
        indexes = sample
          ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
          : Array.from({ length }, (_, i) => i);
      let inspected = false;
      for (const i of indexes) {
        const name = track + "/" + pad(i) + ".jpg";
        if (await exists(join(dir, name))) continue;
        const u = i / (length - 1);
        if (type === "ui") {
          await page.evaluate(
            async ([u, t]) => stage.explore(u, t),
            [u, i / 60],
          );
          if (!inspected && u >= 0.65) {
            await page.evaluate(() => stage.inspect());
            inspected = true;
          }
          await page.screenshot({
            path: join(dir, name),
            type: "jpeg",
            quality: 96,
            animations: "disabled",
            timeout: 90000,
          });
        } else {
          await save(
            name,
            await page.evaluate(
              ([track, u, t]) => stage.plate(track, u, t),
              [track, u, i / 60],
            ),
          );
        }
        if (i === 0 || i % 60 === 59) console.log(track, i + 1, "/", length);
      }
    }
    const act = async (name) =>
      page.evaluate(async (name) => {
        await stage[name]();
        await stage.redraw();
      }, name);
    const still = async (name) => {
      await page.waitForFunction(() => !stage.scene.renderPreparing);
      await page.evaluate(() => stage.redraw());
      await page.screenshot({
        path: join(dir, name + ".jpg"),
        type: "jpeg",
        quality: 98,
        animations: "disabled",
        timeout: 90000,
      });
    };
    if (has("opening"))
      await moving(
        "opening",
        Math.round(seconds(config, "opening") * 60),
        "clean",
      );
    if (has("explore"))
      await moving(
        "explore",
        Math.round(seconds(config, "explore") * 60),
        "ui",
      );
    if (has("customize") || has("create")) {
      await page.evaluate(() => stage.resetInspection());
      await page.evaluate(() => stage.explore(0.9, 9));
      if (has("customize")) {
        await page
          .getByLabel("Interaction mode", { exact: true })
          .first()
          .selectOption("paint");
        await still("paint-before");
      }
      await act("paint");
      if (has("customize")) {
        await still("paint-after");
        await page
          .getByLabel("Interaction mode", { exact: true })
          .first()
          .selectOption("object");
        await page.evaluate(() => stage.tab("turrets"));
        await act("turretDetail");
        await still("turret-before");
      }
      await act("attachTurret");
      if (has("customize")) {
        await still("turret-after");
        await page.evaluate(() => stage.tab("components"));
        await act("componentDetail");
        await still("component-before");
      }
      await act("attachComponent");
      if (has("customize")) await still("component-after");
      if (has("create")) {
        await moving(
          "turntable",
          Math.round(seconds(config, "create") * 60 * 0.62),
          "clean",
        );
        await save(
          "blueprint-sheet.png",
          await page.evaluate(() => stage.blueprint()),
        );
        // Genuine export UI for the selected model and turntable goal.
        await page.getByRole("button", { name: "File", exact: true }).click();
        await page.getByRole("menuitem", { name: /Advanced Export/ }).click();
        const dialog = page.locator("dialog[open]:has(.image-export)").last();
        // Mesh preparation starts asynchronously. Its native tab handler ignores clicks while busy.
        await dialog.waitFor();
        await page.waitForFunction(
          () => {
            const dialog = document.querySelector(
              "dialog[open]:has(.image-export)",
            );
            if (!dialog) return false;
            const host = dialog.querySelector(".image-export");
            if (host.hidden && dialog.querySelector(".export-cancel")?.hidden) {
              [...dialog.querySelectorAll(".export-tabs button")]
                .find((b) => b.textContent === "Image Export")
                ?.click();
            }
            return !host.hidden;
          },
          null,
          { timeout: 120000 },
        );
        await dialog
          .getByRole("button", { name: /Turntable GIF/i })
          .first()
          .click();
        await dialog
          .locator(".image-export-preview img")
          .waitFor({ state: "visible", timeout: 90000 });
        await dialog
          .locator(".image-goals")
          .screenshot({
            path: join(dir, "turntable-goal.png"),
            animations: "disabled",
          });
      }
    }
    if (has("share")) {
      for (const [file, src] of [
        ["export.png", config.workshop.exportStill],
        ["model.png", config.workshop.modelStill],
        ["workshop.png", config.workshop.workshopStill],
      ])
        await copyFile(src, join(dir, file));
      for (const view of config.workshop.views || [])
        await copyFile(view, join(dir, basename(view)));
    }
    await writeFile(join(dir, "capture.json"), JSON.stringify(info, null, 2));
  } finally {
    await browser?.close();
    server.close();
  }
}
