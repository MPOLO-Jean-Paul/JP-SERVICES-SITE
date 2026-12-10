import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const output = process.env.MENU_BENCH_OUTPUT ?? "test-results/menu-benchmark";
await mkdir(output, { recursive: true });
const targets = [
  { name: "before", url: "http://127.0.0.1:3001" },
  { name: "after", url: "http://127.0.0.1:3000" },
];
const browser = await chromium.launch();
const samples = [];
try {
  for (const target of targets) {
    for (const width of [360, 390]) {
      for (const dwell of [0, 2000]) {
        for (let trial = 1; trial <= 3; trial++) {
          const context = await browser.newContext({
            viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
            locale: "fr-FR", reducedMotion: "reduce", serviceWorkers: "block",
          });
          try {
            const page = await context.newPage();
            const cdp = await context.newCDPSession(page);
            await cdp.send("Network.enable");
            // Fresh browser context each time, with ordinary caching enabled to allow preloading.
            await cdp.send("Network.emulateNetworkConditions", {
              offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 75000,
            });
            await page.addInitScript(() => {
              document.addEventListener("pointerdown", (event) => {
                if (!(event.target instanceof Element) || !event.target.closest('button[aria-controls="mobile-drawer"]')) return;
                const start = performance.now();
                const measurement = { drawerMs: null, imageMs: null, source: null };
                window.__menuPerf = measurement;
                let decoding = false;
                function frame() {
                  const panel = document.querySelector("#mobile-drawer");
                  const image = panel?.querySelector('[data-testid="mobile-showcase"] img');
                  if (panel && panel.getBoundingClientRect().width > 0 && measurement.drawerMs === null) {
                    measurement.drawerMs = performance.now() - start;
                  }
                  if (image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0 && image.getBoundingClientRect().width > 0 && !decoding) {
                    decoding = true;
                    image.decode().then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
                      measurement.imageMs = performance.now() - start;
                      measurement.source = image.currentSrc;
                    })), () => { decoding = false; requestAnimationFrame(frame); });
                  } else if (!decoding && performance.now() - start < 30000) requestAnimationFrame(frame);
                }
                requestAnimationFrame(frame);
              }, true);
            });
            await page.goto(target.url + "/projets", { waitUntil: "load", timeout: 90000 });
            const trigger = page.locator('button[aria-controls="mobile-drawer"]');
            await trigger.waitFor({ state: "visible" });
            if (dwell) await page.waitForTimeout(dwell);
            await trigger.tap();
            await page.waitForFunction(() => window.__menuPerf?.imageMs != null, undefined, { timeout: 30000 });
            const measurement = await page.evaluate(() => window.__menuPerf);
            const sample = { target: target.name, width, dwell, trial, ...measurement };
            samples.push(sample);
            console.log(JSON.stringify(sample));
            if (trial === 1) await page.screenshot({ path: output + "/" + target.name + "-" + width + "-" + dwell + ".png" });
          } finally {
            await context.close();
          }
        }
      }
    }
  }
} finally {
  await browser.close();
  await writeFile(output + "/samples.json", JSON.stringify(samples, null, 2));
}
const median = values => [...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const comparison = [];
for (const width of [360,390]) for (const dwell of [0,2000]) {
  const before = median(samples.filter(s=>s.target==="before"&&s.width===width&&s.dwell===dwell).map(s=>s.imageMs));
  const after = median(samples.filter(s=>s.target==="after"&&s.width===width&&s.dwell===dwell).map(s=>s.imageMs));
  comparison.push({ width, dwell, beforeMs:before, afterMs:after, improvementMs:before-after });
}
await writeFile(output + "/comparison.json", JSON.stringify(comparison,null,2));
console.log(JSON.stringify(comparison,null,2));
