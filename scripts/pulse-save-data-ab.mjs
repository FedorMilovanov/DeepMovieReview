// PULSE Save-Data A/B probe. Run from a production-built checkout of the
// candidate (`npm run build` first), with playwright-core resolvable from that
// checkout and a Chromium binary at CHROME_BIN (default /tmp/chromium):
//   PULSE_HEAD=<sha> node scripts/pulse-save-data-ab.mjs > ab.json
// It starts `next start` on 127.0.0.1:3951, injects a Network Information API
// into Chromium per scenario and records every .mp4 request/response body size.
// This is a Chromium emulation of Save-Data, not a physical device or carrier.
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";
const port = 3951, base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], { cwd: process.cwd(), env: process.env, stdio: ["ignore", "pipe", "pipe"] });
let logs = ""; child.stdout.on("data", x => logs += x); child.stderr.on("data", x => logs += x);
const connectionScript = (saveData, effectiveType) => `
  Object.defineProperty(navigator, "connection", { configurable: true, value: Object.assign(new EventTarget(), { saveData: ${saveData}, effectiveType: ${JSON.stringify(effectiveType)}, downlink: 0.4, rtt: 1200 }) });`;
async function scenario(browser, name, { init, reducedMotion, storage, afterLoad }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: reducedMotion ? "reduce" : "no-preference" });
  if (init) await context.addInitScript(init);
  if (storage) await context.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, storage);
  const page = await context.newPage();
  const media = [];
  page.on("response", async r => {
    const url = r.url();
    if (!/\.mp4(\?|$)/.test(url)) return;
    let bytes = 0; try { bytes = (await r.body()).length; } catch {}
    media.push({ url: url.replace(base, ""), status: r.status(), bytes, range: r.headers()["content-range"] ?? null });
  });
  const requests = []; page.on("request", r => { if (/\.mp4(\?|$)/.test(r.url())) requests.push(r.url().replace(base, "")); });
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  let after = null;
  if (afterLoad) { after = await afterLoad(page); await page.waitForTimeout(1500); }
  const dom = await page.evaluate(() => ({
    dataSaver: document.documentElement.dataset.dataSaver ?? null,
    heroMotion: document.querySelector(".observatoryHero")?.getAttribute("data-motion"),
    videoSrcs: [...document.querySelectorAll("video")].map(v => ({ cls: v.className, src: v.getAttribute("src"), paused: v.paused, readyState: v.readyState })),
    posterVisible: !!document.querySelector(".observatoryPicture img"),
    reelPosters: document.querySelectorAll(".coverReelPoster img").length,
  }));
  await context.close();
  return { name, mp4Requests: requests.length, mp4Responses: media.length, mp4Bytes: media.reduce((a, m) => a + m.bytes, 0), media, dom, after };
}
let browser;
try {
  let ready = false; const deadline = Date.now() + 30000;
  while (!ready && Date.now() < deadline) { if (child.exitCode !== null) throw new Error(logs); try { ready = (await fetch(base + "/")).ok; } catch {} if (!ready) await delay(150); }
  if (!ready) throw new Error("server not ready\n" + logs);
  browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? "/tmp/chromium", headless: true, args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
  const results = [];
  results.push(await scenario(browser, "normal (positive control)", {}));
  results.push(await scenario(browser, "saveData=true effectiveType=2g", { init: connectionScript(true, "2g") }));
  results.push(await scenario(browser, "saveData=true effectiveType=4g", { init: connectionScript(true, "4g") }));
  results.push(await scenario(browser, "saveData=false effectiveType=slow-2g", { init: connectionScript(false, "slow-2g") }));
  results.push(await scenario(browser, "saveData=false effectiveType=4g (API present, positive control)", { init: connectionScript(false, "4g") }));
  results.push(await scenario(browser, "prefers-reduced-motion", { reducedMotion: true }));
  results.push(await scenario(browser, "manual Lite mode", { storage: { "dmr:experience-mode": "lite" } }));
  results.push(await scenario(browser, "manual reduced motion preference", { storage: { "dmr:motion-preference": "reduced" } }));
  results.push(await scenario(browser, "live toggle: normal → saveData change event", {
    init: connectionScript(false, "4g"),
    afterLoad: async page => {
      const before = await page.evaluate(() => [...document.querySelectorAll("video")].filter(v => v.getAttribute("src")).length);
      await page.evaluate(() => { navigator.connection.saveData = true; navigator.connection.dispatchEvent(new Event("change")); });
      await page.waitForTimeout(800);
      const afterToggle = await page.evaluate(() => ({ withSrc: [...document.querySelectorAll("video")].filter(v => v.getAttribute("src")).length, dataSaver: document.documentElement.dataset.dataSaver, heroMotion: document.querySelector(".observatoryHero")?.getAttribute("data-motion") }));
      return { videosWithSrcBefore: before, afterToggle };
    },
  }));
  console.log(JSON.stringify({ head: process.env.PULSE_HEAD ?? null, results }, null, 2));
} catch (e) { console.error(String(e)); process.exitCode = 1; }
finally { if (browser) await browser.close(); child.kill("SIGTERM"); await Promise.race([new Promise(r => child.once("exit", r)), delay(2000)]); if (child.exitCode === null) child.kill("SIGKILL"); }
