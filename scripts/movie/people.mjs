/** The same content and return paths in a production build and the private copy.
 * The latter contains both drafts and final readings and is never deployed. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { reviewData } from "./review-data.mjs";

const output = resolve(".audit-build/movie");
await mkdir(output, { recursive: true });
const gpu = process.argv.includes("--gpu");
const offline = process.argv.includes("--offline");
const preview = offline || process.env.DMR_PREVIEW_CONTENT_ENABLED === "true";
const base = offline ? pathToFileURL(resolve(output, "MOVIE-Parallel.html")).href : process.env.BASE_URL;
const { project, projectPeople, chapterUrl } = await reviewData();
const published = projectPeople("the-truman-show", "FULL", preview);
const draft = preview && projectPeople("the-fast-and-the-furious", "FULL", true);
const mirror = project("FULL").stops.find((stop) => stop.object === "mirror");
assert(mirror, "the mirror is part of the closing sequence");

async function checkLinks(container, refs) {
  const expected = refs.map((ref) => {
    const url = chapterUrl(ref);
    assert.ok(url, ref);
    return url;
  });
  const actual = await container.locator("a.scriptureLink").evaluateAll((anchors) =>
    anchors.map((a) => [a.getAttribute("href"), a.getAttribute("rel")]),
  );
  assert.deepEqual(actual, expected.map((url) => [url, "noopener noreferrer"]));
}

async function checkPortrait(page, person) {
  const { portrait } = person;
  const panel = page.locator(".portraitPage");
  assert.equal(await panel.locator("h2").innerText(), portrait.motive.question);
  const visible = await panel.innerText();
  let end = 0;
  for (const text of [portrait.moment, portrait.reading, portrait.caution, portrait.reflection]) {
    if (!text) continue;
    const start = visible.indexOf(text, end);
    assert.ok(start >= end, person.name + " should expose this before any disclosure: " + text);
    end = start + text.length;
  }
  assert.deepEqual(await panel.locator(".portraitQuestion").allTextContents(),
    portrait.reflection ? [portrait.reflection] : []);
  const note = portrait.passage;
  const paragraphs = await panel.locator(".passage aside p").allTextContents();
  assert.deepEqual(paragraphs, note ? [note.context, note.application] : []);
  await checkLinks(panel, note ? [...(note.contextRefs ?? []), note.ref] : []);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
  args: [
    "--disable-dev-shm-usage",
    "--num-raster-threads=1",
    ...(gpu
      ? ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
      : ["--disable-webgl", "--disable-gpu"]),
  ],
});
try {
  const errors = [];
  for (const [width, height] of gpu
    ? [[1024, 768]]
    : [
        [390, 844],
        [1440, 900],
        [320, 480],
        [667, 375],
      ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      reducedMotion: gpu ? "no-preference" : "reduce",
      hasTouch: width < 900,
    });
    p.setDefaultTimeout(45000);
    const fetched = [];
    p.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
    p.on("request", (r) => {
      if (/^https?:/.test(r.url()) && (offline || !r.url().startsWith(base)))
        errors.push(r.url().slice(0, 140));
      if (r.url().includes("/api/movie-people/")) fetched.push(r.url());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push([r.status(), r.url().slice(0, 160)]);
    });
    const film = ".observatoryHero .peopleLink";
    const dialog = p.locator("dialog.encounters");
    const set = p.locator(".conversationStage");
    const cast = p.locator(".castRail button");
    async function selectPerson(button) {
      if (!(await button.isVisible())) await p.locator(".showCast").click();
      await button.click();
    }
    const chairs = p.locator(".chairs button");
    const shot = async (n) => {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.querySelectorAll(".conversationStage img,.boothPrint")].map((e) => e.decode()),
        );
      });
      const box = await p.evaluate(() =>
        [...document.querySelectorAll("html,dialog[open],.shotCopy,.chairs,.portraitPage")]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => [el.tagName, el.className, el.scrollWidth, el.clientWidth]),
      );
      assert.deepEqual(box, [], n + " " + width);
      await p.screenshot({ path: resolve(output, "story-" + n + "-" + width + ".jpg"), quality: 90 });
    };
    const ready = async (kitchen = false) => {
      await p.locator(".shotSpread").waitFor();
      if (kitchen) {
        await p.locator(".witnessFrame figcaption").waitFor();
        const image = p.locator(".witnessFrame img");
        if (await image.count()) await image.evaluate((img) => img.decode());
      } else if (gpu) await set.locator('canvas[data-live="true"]').waitFor();
    };
    const open = async () => {
      await p.locator(film).click();
      await ready();
    };
    const all = async (count) => {
      await p.locator(".allPeople details:not(.storyInvite) summary").click();
      await p.locator(".allPeople details:not(.storyInvite) button").click();
      await p.locator(".portraitPage").waitFor();
      assert.equal(await cast.count(), count);
    };
    const escape = () => p.keyboard.press("Escape");
    await p.goto(base, { waitUntil: "domcontentloaded" });
    await p.locator(film).waitFor();
    if (preview) await p.locator(".filmPicker button").nth(1).waitFor();
    assert.equal(await p.locator(".filmPicker button").count(), preview ? 2 : 0);
    await shot("home");
    await open();
    await shot("opening");
    assert.equal(await cast.count(), 0);
    assert(!(await dialog.innerText()).includes("Кристоф"));
    const stage = await set.boundingBox();
    await p.mouse.click(stage.x + stage.width * 0.66, stage.y + stage.height * 0.43);
    await p.waitForTimeout(gpu ? 1100 : 75);
    assert.match(await dialog.innerText(), /10 909/);
    await shot("viewer");
    await chairs.first().click();
    await p.waitForTimeout(gpu ? 1100 : 75);
    assert.equal(await chairs.first().getAttribute("aria-pressed"), "true");
    const track = p.locator(".storyTrack button");
    assert.equal(await track.count(), 0);
    const calls = fetched.length;
    await p.locator(".storyInvite summary").click();
    assert.equal(fetched.length, calls);
    await p.locator(".storyInvite button").click();
    await track.first().waitFor();
    assert.equal(await track.count(), 3);
    assert.equal(await dialog.locator(".passage").count(), 0);
    if (!offline) assert.match(fetched.at(-1), /spoilers=major/);
    await p.locator(".firstLook button").nth(1).click();
    await shot("bridge");
    await track.last().click();
    assert.match(await p.locator(".memoryNote").innerText(), /сразу заметили рекламу/);
    await chairs.last().click();
    await shot("return");
    await p.locator(".memoryNote button").click();
    assert.equal(await p.locator(".firstLook button").nth(1).getAttribute("aria-pressed"), "true");
    await track.nth(1).click();
    assert.match(await p.locator(".passage summary").innerText(), /Почему говорить правду/);
    await p.locator(".passage summary").click();
    await p.waitForFunction(() => {
      const el = document.querySelector(".passage .readingNote");
      if (!el) return false;
      const { top } = el.getBoundingClientRect();
      const header = el.closest("dialog").querySelector(".panelHead").getBoundingClientRect();
      return top >= header.bottom && top + 90 < window.innerHeight;
    });
    assert.equal(
      await p.locator(".passage .scriptureLink").getAttribute("href"),
      "https://bible.by/syn/56/4/",
    );
    assert.match(await p.locator(".readingNote").innerText(), /одного тела/);
    await shot("promise");
    await p.locator(".portraitBack").click();
    assert.equal(await chairs.first().getAttribute("aria-pressed"), "true");
    if (!offline) assert.equal(fetched.filter((u) => u.includes("spoilers=full")).length, 0);
    if (!preview) assert.equal(await p.locator(".crossing button").count(), 0);
    if (preview) {
      await p.locator(".crossing button").click();
      await p.locator(".castDisclaimer").waitFor();
      await ready();
      assert.match(await dialog.innerText(), /Брайан/);
      await all(5);
      for (let i = 0; i < 5; i++) {
        await selectPerson(cast.nth(i));
        assert.equal(await cast.nth(i).getAttribute("aria-pressed"), "true");
        await checkPortrait(p, draft.people[i]);
      }
      await shot("garage");
      await escape();
      await open();
    }
    await all(6);
    for (let i = 0; i < 6; i++) {
      await selectPerson(cast.nth(i));
      assert.equal(await cast.nth(i).getAttribute("aria-pressed"), "true");
      const name = await cast.nth(i).innerText();
      await checkPortrait(p, published.people[i]);
      if (/Марлон/.test(name)) await shot("friend");
      await p.locator(".portraitEvidence summary").click();
      assert((await p.locator(".portraitEvidence strong").count()) > 0);
      await p.locator(".portraitEvidence summary").click();
    }
    await selectPerson(cast.filter({ hasText: "Мэрил" }));
    await shot("portrait");
    await p.locator(".portraitMoves button").first().click();
    await ready(true);
    assert.equal(await p.locator(".passage").count(), 0);
    await shot("kitchen");
    if (preview) {
      const before = fetched.length;
      await p.locator(".crossing summary").click();
      assert.equal(fetched.length, before);
      await p.locator(".crossing button").click();
      await p.locator(".castDisclaimer").waitFor();
      await ready();
      assert.match(await dialog.innerText(), /Кого Мия/);
      if (!offline) assert.match(fetched.at(-1), /spoilers=minor/);
      await shot("trust");
      await p.locator(".portraitBack").click();
      await ready(true);
      assert.equal(await chairs.last().getAttribute("aria-pressed"), "true");
    }
    await p.locator(".portraitBack").click();
    await p.locator(".portraitPage").waitFor();
    assert.equal(await cast.filter({ hasText: "Мэрил" }).getAttribute("aria-pressed"), "true");
    await escape();
    assert.equal(await dialog.count(), 0);
    assert(await p.locator(film).evaluate((el) => el === document.activeElement));
    await p.locator(".observatoryHero .movieWatchLink").click();
    await p.locator(".hall[data-ready=true] .menu").click();
    await p.locator(".contents button").nth(3).click();
    await p.locator(".allowFilm").click();
    await p.locator(".hall[data-part='3'] .sideReading").click();
    await ready(true);
    assert.match(await dialog.innerText(), /Мэрил/);
    await chairs.last().click();
    await p.locator(".allPeople > button").click();
    await p.locator(".portraitPage").waitFor();
    await p.locator(".portraitMoves button").filter({ hasText: "К сцене" }).click();
    await p.locator(".hall[data-part='3'] .art[data-look='2']").waitFor();
    assert.equal(await dialog.count(), 0);
    await p.locator(".sideReading").filter({ hasText: "Герои" }).click();
    await ready(true);
    assert.equal(await p.locator(".passage").count(), 0);
    await escape();
    await p.locator(".menu").click();
    await p.locator(".contents button:has(.sceneName)").nth(7).click();
    await p.locator(".hall[data-part='7'] .script .look").nth(1).click();
    await p.locator(".sideReading").filter({ hasText: "Марлон" }).click();
    await p.locator(".passage summary").waitFor();
    assert.equal(await p.locator(".passage[open]").count(), 0);
    await p.locator(".passage summary").click();
    await p.locator(".passage[open]").waitFor();
    assert.equal(await track.nth(1).getAttribute("aria-pressed"), "true");
    assert.equal(await p.locator(".passage a").getAttribute("rel"), "noopener noreferrer");
    await escape();
    if (!gpu) {
      await p.locator(".menu").click();
      await p.locator(".contents button:has(.sceneName)").nth(8).click();
      const script = p.locator(".hall[data-part='8'] .script");
      for (const [view, cue] of mirror.cues.entries()) {
        await script.locator(".look").nth(view).click();
        const words = script.locator(".words");
        assert.equal(await words.textContent(), cue.words);
        await checkLinks(words, cue.scriptureRefs ?? []);
      }
      await p.locator(".options button").last().click();
      for (const option of await p.locator(".readingText .views button").all()) {
        await option.click();
        const aside = p.locator(".gospelNote");
        if (!(await aside.evaluate((el) => el.open))) await aside.locator("summary").click();
        assert.match(await aside.innerText(), /раб греха.*Освобождает Сын/);
        assert.equal(await aside.locator("a").getAttribute("href"), "https://bible.by/syn/43/8/");
      }
      await shot("gospel");
      await escape();
    }
    await p.locator(".menu").click();
    await p.locator(".contents button:has(.sceneName)").last().click();
    await p.locator(".hall[data-part='9'] .script .look").last().click();
    await p.locator(".deck .forward").click();
    await p.locator(".afterShow .peopleLink").click();
    await p.locator(".portraitPage").waitFor();
    await escape();
    assert.equal(await p.locator("dialog.end[open]").count(), 1);
    await escape();
    await p.close();
    console.log(width, preview, gpu, "choice, sources, portraits, chairs, scene round trip, ending OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
