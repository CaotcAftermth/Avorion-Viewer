import { chromium } from "playwright";
import { mkdir, writeFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
const timecode = (i) => String(i).padStart(4, "0");
export async function captureWorkshop(config, dir) {
  const folder = join(dir, "workshop-live");
  const length = Math.round(
    config.scenes.find((s) => s.id === "share").seconds * 60,
  );
  const frames = length - Math.ceil(length * 0.55);
  const complete = join(folder, "complete.json");
  if (
    await stat(complete).then(
      () => true,
      () => false,
    )
  )
    return true;
  let browser;
  try {
    browser = await chromium.launch({
      channel:
        process.env.SHOWCASE_BROWSER ||
        (process.platform === "win32" ? "msedge" : "chromium"),
    });
    const page = await browser.newPage({
      viewport: { width: 1360, height: 900 },
      deviceScaleFactor: 2,
    });
    await page.goto(config.workshop.item, {
      waitUntil: "domcontentloaded",
      timeout: 45000,
    });
    await page.locator(".highlight_strip_sketchfab_model").first().click();
    const player = page.locator("iframe.workshop_sketchfab_preview").first();
    await player.scrollIntoViewIfNeeded();
    const frame = await (await player.elementHandle()).contentFrame();
    await frame.waitForURL("**/" + config.workshop.model + "/embed**", {
      timeout: 25000,
    });
    await frame.locator("canvas").first().waitFor({ state: "attached" });
    await frame
      .locator(".webgl canvas.canvas")
      .waitFor({ state: "visible", timeout: 30000 });
    // The container exists even after loading. The orbit hint appears over the presented model.
    await frame
      .getByText("click & hold", { exact: false })
      .first()
      .waitFor({ state: "visible", timeout: 30000 });
    await frame.waitForTimeout(5000);
    const title = page.locator(".workshopItemTitle").first();
    await title.evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.evaluate(() => window.scrollBy(0, -65));
    const rect = await player.boundingBox(),
      head = await title.boundingBox();
    if (!rect || !head) throw Error("Workshop media layout unavailable");
    const left = Math.max(0, Math.floor(Math.min(head.x, rect.x) - 14));
    const top = Math.max(0, Math.floor(head.y - 50));
    const clip = {
      x: left,
      y: top,
      width: Math.min(958, 1360 - left),
      height: Math.floor(rect.y + rect.height - top + 78),
    };
    const start = {
      x: rect.x + rect.width * 0.46,
      y: rect.y + rect.height * 0.51,
    };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + 58, start.y + 4, { steps: 20 });
    await page.mouse.up();
    await frame.waitForTimeout(1800);
    await mkdir(folder, { recursive: true });
    const hashes = new Set();
    let lastWheel = 0;
    for (let i = 0; i < frames; i++) {
      const t = i / Math.max(1, frames - 1),
        smooth = t * t * (3 - 2 * t);
      const wheel = Math.round(-100 * smooth);
      if (wheel !== lastWheel) await page.mouse.wheel(0, wheel - lastWheel);
      lastWheel = wheel;
      await frame.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      const data = await page.screenshot({
        clip,
        type: "jpeg",
        quality: 98,
        path: join(folder, timecode(i) + ".jpg"),
      });
      hashes.add(createHash("sha1").update(data).digest("hex"));
    }
    if (hashes.size < frames / 4)
      throw Error("Embedded camera did not respond to zoom input");
    await writeFile(
      complete,
      JSON.stringify({
        frames,
        item: config.workshop.item,
        model: config.workshop.model,
      }),
    );
    console.log("Captured Workshop preview", frames);
    return true;
  } catch (error) {
    console.warn("Using the documented Workshop still:", error.message);
    return false;
  } finally {
    await browser?.close();
  }
}
