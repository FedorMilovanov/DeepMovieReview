/**
 * Browser evidence for the observation sessions (GM-04).
 *
 * Runs against a production build, so the screenshots show the shipped layout.
 * Both sessions are walked: the first on two widths, the second where its own
 * shape matters (subtitle-only records, a chapter of its own).
 * Every assert here corresponds to an acceptance line in the GM-04 report:
 * a closed level leaks nothing, an explicit choice opens the chapter, the
 * session returns the reader to the line they left, and a 320px screen does not
 * scroll sideways. Failures exit non-zero; screenshots are always written so a
 * red run can still be inspected.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3210";
const OUT = process.env.EVIDENCE_DIR ?? "session-evidence";
const EXEC = process.env.CHROMIUM_PATH;
mkdirSync(OUT, { recursive: true });

const failures = [];
const check = (name, ok, detail = "") => {
  if (!ok) failures.push(`${name}${detail ? ` — ${detail}` : ""}`);
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
};
const jump = (page, text) => page.locator(`a:has-text("${text}")`).first();

const browser = await chromium.launch({ executablePath: EXEC, headless: true, args: ["--no-sandbox"] });
const result = {};

for (const [width, height] of [[320, 640], [1440, 900]]) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500, isMobile: width < 500 });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const flow = {};

  // 1. A closed chapter keeps its title, its scene and its support out of the HTML.
  await page.goto(`${BASE}/films/the-truman-show/session/truman-session-02?spoilers=none`, { waitUntil: "networkidle" });
  const gate = await page.locator("#session-gate").innerText();
  const leaks = ["Упаковка", "какао", "Мэрил", "00:54"].filter((word) => gate.includes(word));
  flow.gate = { leaks, chars: gate.length };
  await page.screenshot({ path: `${OUT}/gate-none-${width}.png` });

  // 2. The explicit choice opens the chapter and drops the reader into the session.
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "networkidle" });
  const skipHeight = await (await jump(page, "Пропустить")).boundingBox();
  const dots = page.locator("#plate figure button");
  const dotCount = await dots.count();
  for (let index = 0; index < dotCount; index += 1) await dots.nth(index).click({ force: true });
  flow.plate = { markers: dotCount, progress: (await page.locator("#plate p[aria-live]").innerText()).trim() };
  for (const [witness, zone] of [["Труман", "Внутри"], ["Аудитория", "На границе"], ["Зритель", "За аппаратом"]]) {
    await page.locator("#vantage fieldset", { hasText: witness }).getByRole("radio", { name: new RegExp(zone) }).first().click();
  }
  flow.vantage = { diagram: await page.locator("#vantage figure:visible").count() };
  // Question 2 points at a chapter that is still closed on MINOR: that is the
  // case where the interface must name the level it asks to open.
  await page.locator("#threshold button").nth(1).click();
  flow.threshold = {
    objection: (await page.locator("#threshold").innerText()).includes("озражение"),
    raises: (await page.locator("#threshold a").last().innerText()).includes("открыть"),
  };
  flow.skipHeight = skipHeight ? Math.round(skipHeight.height) : null;
  await page.screenshot({ path: `${OUT}/session-${width}.png` });

  // 3. The session returns the reader to the line they left, under the header.
  await page.locator("#protocol a").first().click();
  await page.waitForURL(/truman-show\?/, { timeout: 15000 });
  // The article settles its deep link on a smooth scroll; the focus lands once
  // the document stops moving, so the check waits for the last timer.
  await page.waitForTimeout(3800);
  flow.return = await page.evaluate(() => {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    const header = document.querySelector("header");
    return {
      hash: id,
      top: target ? Math.round(target.getBoundingClientRect().top) : null,
      headerBottom: header ? Math.round(header.getBoundingClientRect().bottom) : null,
      focused: document.activeElement?.id === id,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  await page.screenshot({ path: `${OUT}/return-${width}.png` });
  flow.errors = errors;
  result[width] = flow;
  await context.close();

  check(`${width}: the closed gate names no scene`, flow.gate.leaks.length === 0, flow.gate.leaks.join(","));
  check(`${width}: five records on the plate`, flow.plate.markers === 5, String(flow.plate.markers));
  check(`${width}: the plate counts what was marked`, flow.plate.progress.includes("5"), flow.plate.progress);
  check(`${width}: three witnesses draw one diagram`, flow.vantage.diagram === 1, String(flow.vantage.diagram));
  check(`${width}: the threshold keeps its objection`, flow.threshold.objection);
  check(`${width}: a closed chapter is offered as a named raise`, flow.threshold.raises);
  check(`${width}: the skip link is thumb-sized`, (flow.skipHeight ?? 0) >= 44, `${flow.skipHeight}px`);
  check(`${width}: the return lands under the header`, (flow.return.top ?? -1) > 0 && flow.return.top < 400, `${flow.return.top}px`);
  check(`${width}: the return carries the focus`, flow.return.focused);
  check(`${width}: no sideways scroll`, flow.return.overflow === 0, `${flow.return.overflow}px`);
  check(`${width}: no script errors`, flow.errors.length === 0, flow.errors.join(" | "));
}

// 0--2. Two sessions, one order: an aside that sends the reader backwards is
// not called "the next session".
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const asides = {};
  for (const [name, path] of [["01", "/session"], ["02", "/session/truman-session-02"]]) {
    await page.goto(`${BASE}/films/the-truman-show${path}?spoilers=major`, { waitUntil: "networkidle" });
    asides[name] = await page.evaluate(() => {
      const element = document.querySelector('aside[aria-label$="сеанс"]');
      return element ? { label: element.getAttribute("aria-label"), href: element.querySelector("a")?.getAttribute("href") ?? "" } : null;
    });
  }
  result.asides = asides;
  await context.close();

  check("asides: the first session offers the second one forward", asides["01"]?.label === "Следующий сеанс" && asides["01"].href.includes("truman-session-02"), JSON.stringify(asides["01"]));
  check("asides: the second session calls the first one previous", asides["02"]?.label === "Предыдущий сеанс" && asides["02"].href.includes("truman-session-01"), JSON.stringify(asides["02"]));
}

// 0--1. The closed door opens: the gate names the chapter, the level and what
// will be shown, and the unlock actually leads there.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}/films/the-truman-show/session/truman-session-02?spoilers=minor`, { waitUntil: "networkidle" });
  const gate = await page.evaluate(() => {
    const element = document.querySelector("#session-gate");
    if (!element) return null;
    return {
      text: element.innerText.replace(/\s+/g, " "),
      links: [...element.querySelectorAll("a")].map((node) => [node.getAttribute("href"), node.innerText.replace(/\s+/g, " ").trim()]),
      leaks: ["Упаковка", "какао", "00:54"].filter((word) => element.innerText.includes(word)),
    };
  });
  await page.locator("#session-gate a").first().click();
  await page.waitForURL(/spoilers=major/, { timeout: 15000 });
  await page.waitForTimeout(600);
  const opened = await page.evaluate(() => ({
    gate: document.querySelectorAll("#session-gate").length,
    plate: document.querySelectorAll("#plate").length,
    title: document.querySelector("h1")?.innerText ?? "",
  }));
  result.gate = { gate: { text: gate?.text.slice(0, 120), links: gate?.links, leaks: gate?.leaks }, opened, errors };
  await context.close();

  check("gate: it names the chapter it is protecting", /Глава 04/.test(gate?.text ?? ""), (gate?.text ?? "").slice(0, 60));
  check("gate: it names the level that would open it", /«середина фильма»/.test(gate?.text ?? ""), (gate?.text ?? "").slice(0, 60));
  check("gate: it shows neither the frame nor its marks", (gate?.leaks ?? []).length === 0 && !/00:54/.test(gate?.text ?? ""), (gate?.leaks ?? []).join(","));
  check("gate: it offers a way back at the reader's level", (gate?.links ?? []).some(([href, text]) => href?.includes("spoilers=minor") && /ВЕРНУТЬСЯ/i.test(text)), JSON.stringify(gate?.links));
  check("gate: the unlock opens the session", opened.gate === 0 && opened.plate === 1 && opened.title === "УПАКОВКА", JSON.stringify(opened));
  check("gate: no script errors", errors.length === 0, errors.join(" | "));
}

// 0-0. The round trip: article -> session -> the same paragraph, at the same
// level, with the cursor where the reader left it.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const trips = {};
  for (const level of ["minor", "major", "full"]) {
    await page.goto(`${BASE}/films/the-truman-show?spoilers=${level}`, { waitUntil: "networkidle" });
    const doors = await page.evaluate(() => [...document.querySelectorAll('a[href*="/session"]')].map((node) => node.getAttribute("href") ?? ""));
    const door = doors[doors.length - 1];
    await page.goto(`${BASE}${door}`, { waitUntil: "networkidle" });
    const gated = (await page.locator("#session-gate").count()) > 0;
    await page.locator('a:has-text("К чтению")').first().click();
    await page.waitForURL(/truman-show\?/, { timeout: 15000 });
    await page.waitForTimeout(2200);
    trips[level] = { door, gated, ...(await page.evaluate(() => {
      const anchor = document.querySelector(location.hash || "#main");
      const header = document.querySelector(".siteHeader");
      const focus = document.activeElement;
      return {
        url: location.pathname + location.search + location.hash,
        anchorTop: anchor ? Math.round(anchor.getBoundingClientRect().top) : null,
        headerHeight: header ? Math.round(header.getBoundingClientRect().height) : 0,
        focusId: focus?.id ?? "",
        focusMatches: Boolean(location.hash) && focus?.id === location.hash.slice(1),
      };
    })) };
  }
  result.roundTrip = trips;
  await context.close();

  const levels = Object.keys(trips);
  check("round trip: the session opens at the reader's level", levels.every((level) => !trips[level].gated && trips[level].door.includes(`spoilers=${level}`)), JSON.stringify(Object.fromEntries(levels.map((level) => [level, trips[level].door]))));
  check("round trip: the reader comes back to the same level", levels.every((level) => trips[level].url.includes(`spoilers=${level}`)), levels.map((level) => trips[level].url).join(" | "));
  check("round trip: the reader comes back to a named paragraph", levels.every((level) => trips[level].url.includes("#truman-article-")), levels.map((level) => trips[level].url).join(" | "));
  check("round trip: the paragraph lands under the header, not behind it", levels.every((level) => (trips[level].anchorTop ?? -1) > trips[level].headerHeight), levels.map((level) => `${trips[level].anchorTop}/${trips[level].headerHeight}`).join(" "));
  check("round trip: the cursor is in the paragraph it returned to", levels.every((level) => trips[level].focusMatches), levels.map((level) => trips[level].focusId).join(" | "));
}

// 0-1. The doors in the article follow the reader: a FULL reader who walks into
// session 02 is not walked back to the middle of the film by the link.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const doors = {};
  for (const level of ["minor", "major", "ending", "full"]) {
    await page.goto(`${BASE}/films/the-truman-show?spoilers=${level}`, { waitUntil: "networkidle" });
    doors[level] = await page.evaluate(() => {
      const top = document.querySelector('#article-top a[href*="/session"]')?.getAttribute("href") ?? "";
      const block = document.querySelector("#truman-article-bonds");
      return {
        top,
        bonds: block ? (block.querySelector('a[href*="/session"]')?.getAttribute("href") ?? "") : "",
        bondsNote: block ? (block.innerText.match(/Откроется на уровне[^\n]*/) ?? [""])[0] : "",
      };
    });
  }
  result.doors = doors;
  await context.close();

  check("doors: the first door never lowers the reader", ["minor", "major", "ending", "full"].every((level) => doors[level].top.includes(`spoilers=${level}`)), JSON.stringify(doors).slice(0, 160));
  check("doors: at MAJOR the kitchen door opens at the reader's level", doors.major.bonds.includes("spoilers=major"), doors.major.bonds);
  check("doors: at ENDING the kitchen door keeps ENDING", doors.ending.bonds.includes("spoilers=ending"), doors.ending.bonds);
  check("doors: at FULL the kitchen door keeps FULL", doors.full.bonds.includes("spoilers=full"), doors.full.bonds);
  check("doors: at MINOR the chapter is not shown, so there is no door", doors.minor.bonds === "", doors.minor.bonds);
}

// 0. Paper is the reader's copy: the protocol prints, the instrument does not.
{
  const context = await browser.newContext({ viewport: { width: 794, height: 1123 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=major`, { waitUntil: "networkidle" });
  await page.locator("#plate ol button").nth(0).click();
  await page.locator("#vantage fieldset").nth(0).getByRole("radio").nth(1).click();
  await page.locator('#threshold [role="radio"]').nth(0).click();
  const button = page.locator('button:has-text("Распечатать протокол")');
  const buttonBox = await button.boundingBox();
  await page.emulateMedia({ media: "print" });
  await page.waitForTimeout(300);
  const paper = await page.evaluate(() => {
    const shown = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return false;
      const style = getComputedStyle(element);
      return style.display !== "none" && style.visibility !== "hidden";
    };
    const text = document.body.innerText;
    return {
      background: getComputedStyle(document.body).backgroundColor,
      instrument: shown("#plate") || shown("#vantage") || shown("#threshold"),
      protocol: shown("#protocol"),
      chrome: /Меню|Перейти к содержимому/.test(text),
      counts: text.includes("1 из 5") && text.includes("1 из 3"),
      height: Math.round(document.documentElement.scrollHeight),
      textColor: getComputedStyle(document.querySelector("#protocol dd")).color,
    };
  });
  const pdf = await page.pdf({ format: "A4", printBackground: true }).catch(() => null);
  // The second session goes to paper by the same rule, or there are two rules.
  const second = await context.newPage();
  await second.goto(`${BASE}/films/the-truman-show/session/truman-session-02?spoilers=major`, { waitUntil: "networkidle" });
  await second.emulateMedia({ media: "print" });
  await second.waitForTimeout(300);
  result.paperSecond = await second.evaluate(() => ({
    instrument: ["#plate", "#vantage", "#threshold"].some((selector) => {
      const element = document.querySelector(selector);
      return element ? getComputedStyle(element).display !== "none" : false;
    }),
    protocol: (() => {
      const element = document.querySelector("#protocol");
      return element ? getComputedStyle(element).display !== "none" : false;
    })(),
    height: Math.round(document.documentElement.scrollHeight),
  }));
  result.paper = { ...paper, button: buttonBox ? Math.round(buttonBox.height) : 0, pdfBytes: pdf?.length ?? 0 };
  await context.close();

  check("paper: the page prints white, not black", paper.background === "rgb(255, 255, 255)", paper.background);
  check("paper: the instrument stays off the page", paper.instrument === false, String(paper.instrument));
  check("paper: the protocol is on the page", paper.protocol === true, String(paper.protocol));
  check("paper: no menu or skip link on paper", paper.chrome === false, String(paper.chrome));
  check("paper: the reader's own counts are printed", paper.counts === true, String(paper.counts));
  check("paper: the ink is dark on white", /rgb\(0, 0, 0\)|rgb\(2[0-9], /.test(paper.textColor), paper.textColor);
  check("paper: the protocol fits one sheet", paper.height < 1400, `${paper.height} px`);
  check("paper: the second session prints its protocol too", result.paperSecond.instrument === false && result.paperSecond.protocol === true && result.paperSecond.height < 1400, JSON.stringify(result.paperSecond));
  check("paper: the print button is a real target", (result.paper.button ?? 0) >= 44 && (result.paper.pdfBytes ?? 0) > 20000, `${result.paper.button} px, ${result.paper.pdfBytes} B`);
}

// 0-y. Metadata is part of the promise: a title inside the site's own budget,
// the article as the canonical text, and a nonsense level that fails safe.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const titles = {};
  for (const [name, path] of [
    ["s01-major", "/session?spoilers=major"],
    ["s01-none", "/session?spoilers=none"],
    ["s02-major", "/session/truman-session-02?spoilers=major"],
    ["s02-minor", "/session/truman-session-02?spoilers=minor"],
    ["nonsense", "/session?spoilers=banana"],
  ]) {
    const response = await page.goto(`${BASE}/films/the-truman-show${path}`, { waitUntil: "domcontentloaded" });
    titles[name] = await page.evaluate(() => ({
      title: document.title,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
      robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
      gated: Boolean(document.querySelector("#session-gate")),
    }));
    titles[name].status = response?.status() ?? 0;
  }
  result.titles = titles;
  await context.close();

  const names = Object.keys(titles);
  check("metadata: every session title fits the site's 49-character budget", names.every((name) => titles[name].title.length <= 49), names.map((name) => `${name}:${titles[name].title.length}`).join(" "));
  check("metadata: the canonical text stays the article", names.every((name) => /\/films\/the-truman-show$/.test(titles[name].canonical)), titles["s01-major"].canonical);
  check("metadata: the session is not indexed", names.every((name) => titles[name].robots.includes("noindex")), titles["s01-major"].robots);
  check("metadata: a nonsense level falls back to the closed door", titles.nonsense.status === 200 && titles.nonsense.gated === true, `${titles.nonsense.status}/${titles.nonsense.gated}`);
}

// 0-z. With scripting off: the instrument says so at the door, and the closed
// gate needs no notice because it is nothing but links.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false });
  const page = await context.newPage();
  const noJs = {};
  for (const [name, path] of [["session", "/session?spoilers=major"], ["gate", "/session/truman-session-02?spoilers=minor"]]) {
    await page.goto(`${BASE}/films/the-truman-show${path}`, { waitUntil: "domcontentloaded" });
    noJs[name] = await page.evaluate(() => {
      const notice = [...document.querySelectorAll("p")].find((node) => /только с JavaScript/.test(node.textContent));
      const buttons = [...document.querySelectorAll("button")].filter((node) => getComputedStyle(node).display !== "none").length;
      const links = [...document.querySelectorAll("a[href]")].filter((node) => getComputedStyle(node).display !== "none");
      return {
        notice: notice ? { top: Math.round(notice.getBoundingClientRect().top), href: notice.querySelector("a")?.getAttribute("href") ?? "" } : null,
        buttons,
        links: links.length,
      };
    });
  }
  result.noJs = noJs;
  await context.close();

  check("no-JS: the session says at the door that it needs scripting", Boolean(noJs.session.notice) && noJs.session.notice.top < 844, JSON.stringify(noJs.session.notice));
  check("no-JS: that notice still offers the reading at the same level", noJs.session.notice?.href.includes("spoilers=major") && /#truman-article-/.test(noJs.session.notice?.href ?? ""), noJs.session.notice?.href ?? "none");
  check("no-JS: the gate needs no notice, it is only links", noJs.gate.notice === null && noJs.gate.buttons === 0 && noJs.gate.links >= 2, JSON.stringify(noJs.gate));
}

// 0a. The session names the instrument, not the publication: the masthead sits
// in the site header, and a rename must not have to find this file.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const surfaces = [];
  for (const path of ["/films/the-truman-show/session?spoilers=minor", "/films/the-truman-show/session/truman-session-02?spoilers=none"]) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    surfaces.push(await page.evaluate(() => {
      const own = document.querySelector("#session-top, #session-gate");
      return (own?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 90);
    }));
  }
  result.identity = surfaces;
  await context.close();
  check("identity: the session surface carries no publication name", surfaces.every((text) => text.length > 0 && !/DEEP WATERS|Глубокие воды|CAUSTICS/i.test(text)), surfaces.join(" || "));
}

// 0b. The shape a screen reader walks first: headings without a skip, every
// landmark named, and a 200% text resize that does not push the page sideways.
{
  const context = await browser.newContext({ viewport: { width: 320, height: 700 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "networkidle" });
  const headings = await page.evaluate(() => [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((node) => Number(node.tagName[1])));
  const navs = await page.evaluate(() => [...document.querySelectorAll("nav")].map((node) => node.getAttribute("aria-label") ?? node.getAttribute("aria-labelledby") ?? ""));
  const skips = headings.filter((level, index) => index > 0 && level > headings[index - 1] + 1).length;
  await page.addStyleTag({ content: "html{font-size:200% !important}" });
  await page.waitForTimeout(400);
  const sized = await page.evaluate(() => ({
    sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
    // Only the most shrinking control: a tap target may not fall under 24 px
    // when the reader sets the text twice as large.
    smallest: Math.round(Math.min(...[...document.querySelectorAll("#plate button, #threshold button, #vantage button, a[href]")]
      .filter((node) => node.getBoundingClientRect().width > 0)
      .map((node) => node.getBoundingClientRect().height))),
  }));
  result.structure = { headings, navs, skips, sized };
  await context.close();

  check("structure: headings start at h1 and never skip a level", headings[0] === 1 && skips === 0, headings.join(","));
  check("structure: every navigation landmark has a name", navs.length > 0 && navs.every(Boolean), navs.join(" | "));
  check("structure: at 200% text the page does not scroll sideways", sized.sideways === false, String(sized.sideways));
  check("structure: at 200% text no control shrinks under 24 px", sized.smallest >= 24, `${sized.smallest} px`);
}

// 0c. Walking the session with Tab alone: every stop is named, every stop shows
// the ring, and the walk ends where the page ends instead of circling inside a
// control.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "networkidle" });
  await page.evaluate(() => window.scrollTo(0, 0));
  const walk = [];
  for (let index = 0; index < 26; index += 1) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(320);
    const read = () => page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      return {
        name: (element.innerText || element.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30),
        ring: (style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none",
        onScreen: element.getBoundingClientRect().bottom > 0 && element.getBoundingClientRect().top < window.innerHeight,
      };
    });
    let stop = await read();
    if (stop && !stop.onScreen) {
      // The page scrolls to the focused control smoothly on purpose, and a long
      // jump takes longer than one frame: give it the second it asks for.
      await page.waitForTimeout(700);
      stop = await read();
    }
    if (!stop) break;
    walk.push(stop);
  }
  result.keyboard = walk;
  await context.close();

  check("keyboard: every stop carries a name", walk.length >= 20 && walk.every((stop) => stop.name), `${walk.length} stops`);
  check("keyboard: every stop shows where the focus is", walk.every((stop) => stop.ring), walk.filter((stop) => !stop.ring).map((stop) => stop.name).join(","));
  check("keyboard: every stop is scrolled into view", walk.every((stop) => stop.onScreen), walk.filter((stop) => !stop.onScreen).map((stop) => stop.name).join(","));
}

// 1a. Each witness stands in one zone out of three: a radio group per witness,
// chosen by the arrow keys, and a verdict that says the answer in words.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "networkidle" });
  const groups = page.locator('#vantage [role="radiogroup"]');
  const names = await groups.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-label")));
  const stops = await page.locator('#vantage [role="radio"]').evaluateAll((nodes) => nodes.map((node) => node.tabIndex));
  const first = groups.first().locator('[role="radio"]');
  await first.nth(0).focus();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  const checked = await first.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-checked")));
  const verdict = ((await page.locator("#vantage").innerText()).match(/Ваш выбор:[^\n]*/) ?? [""])[0];
  result.vantage = { names, stops, checked, verdict, errors };
  await context.close();

  check("vantage: one radio group per witness", names.length === 3 && names.every(Boolean), names.join(" | "));
  check("vantage: one tab stop per witness", stops.filter((value) => value === 0).length === 3, JSON.stringify(stops));
  check("vantage: the arrow key picks the zone", checked[0] === "true" && checked.filter((value) => value === "true").length === 1, JSON.stringify(checked));
  check("vantage: the verdict says the choice in words", /Ваш выбор: .+Опора ведёт сюда: /.test(verdict), verdict.slice(0, 80));
  check("vantage: no script errors", errors.length === 0, errors.join(" | "));
}

// 1a-1. Each answer leads to the chapter that discusses it — and when that
// chapter lives above the reader's level, the link says so before it is clicked.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const answers = {};
  for (let index = 0; index < 3; index += 1) {
    await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "networkidle" });
    await page.locator('#threshold [role="radio"]').nth(index).click();
    await page.waitForTimeout(300);
    answers[index] = await page.evaluate(() => {
      const link = document.querySelector("#threshold article a");
      return link ? { href: link.getAttribute("href"), label: link.innerText.replace(/\s+/g, " ").trim() } : null;
    });
  }
  result.answers = answers;
  await context.close();

  check("answers: every answer points at a named chapter", [0, 1, 2].every((index) => /#truman-article-/.test(answers[index]?.href ?? "") && /Глава 0\d/.test(answers[index]?.label ?? "")), JSON.stringify(answers).slice(0, 160));
  check("answers: the first answer stays at the reader's level", answers[0]?.href.includes("spoilers=minor"), answers[0]?.href ?? "");
  check("answers: an answer above the reader's level names it in the label", answers[1]?.href.includes("spoilers=major") && /открыть «середина фильма»/.test(answers[1]?.label ?? "") && answers[2]?.href.includes("spoilers=ending") && /открыть «финал»/.test(answers[2]?.label ?? ""), `${answers[1]?.label} | ${answers[2]?.label}`);
}

// 1b. The three questions are one answer out of three, so the arrow keys must
// move the choice instead of three independent toggles.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "networkidle" });
  const radios = page.locator('#threshold [role="radio"]');
  const group = await page.locator('#threshold [role="radiogroup"]').count();
  const count = await radios.count();
  const stops = await radios.evaluateAll((nodes) => nodes.map((node) => node.tabIndex));
  await radios.nth(0).focus();
  // The first arrow press chooses the first answer, the second moves on: the
  // group starts with nothing chosen rather than pretending a default.
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(200);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(250);
  const checked = await radios.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("aria-checked")));
  const answer = (await page.locator("#threshold a").last().innerText()).trim().slice(0, 40);
  result.questions = { group, count, stops, checked, answer, errors };
  await context.close();

  check("questions: one radio group of three", group === 1 && count === 3, `${group}/${count}`);
  check("questions: only the chosen one is in the tab order", stops.filter((value) => value === 0).length === 1, JSON.stringify(stops));
  check("questions: the arrow key moves the answer", checked[1] === "true" && checked.filter((value) => value === "true").length === 1, JSON.stringify(checked));
  check("questions: the answer names a chapter", answer.includes("Глава"), answer);
  check("questions: no script errors", errors.length === 0, errors.join(" | "));
}

// 2---3. The still is a border, not a suggestion: nothing a record needs is
// allowed to fall outside it, at any text size.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const page = await context.newPage();
  const rows = [];
  for (const zoom of ["100%", "200%"]) {
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${BASE}/films/the-truman-show/session?spoilers=major`, { waitUntil: "networkidle" });
      if (zoom !== "100%") {
        await page.addStyleTag({ content: `html{font-size:${zoom}!important}` });
      }
      await page.waitForTimeout(300);
      rows.push(await page.evaluate((args) => {
        const frame = document.querySelector("#plate figure > div");
        const box = frame.getBoundingClientRect();
        const markers = [...frame.querySelectorAll("button")].map((marker) => {
          const hit = marker.getBoundingClientRect();
          const disc = marker.firstElementChild;
          const discBox = disc.getBoundingClientRect();
          return {
            inside:
              hit.top >= box.top - 0.5 && hit.bottom <= box.bottom + 0.5 &&
              hit.left >= box.left - 0.5 && hit.right <= box.right + 0.5,
            fits: disc.scrollHeight <= disc.clientHeight && disc.scrollWidth <= disc.clientWidth,
            disc: Math.round(discBox.width),
          };
        });
        return {
          ...args,
          clipped: frame.scrollHeight - frame.clientHeight,
          sideways: frame.scrollWidth - frame.clientWidth,
          markers,
        };
      }, { zoom, width }));
      if (zoom === "200%" && width === 390) {
        // A hit area that is clipped is also not clickable: the clamp has to
        // keep the record reachable, not just visible.
        const markers = page.locator("#plate figure button");
        const count = await markers.count();
        await markers.nth(count - 1).click();
        await page.waitForTimeout(300);
        result.plateLastClick = await page.evaluate(() =>
          [...document.querySelectorAll("#plate [aria-pressed]")].map((element) => element.getAttribute("aria-pressed")),
        );
      }
    }
  }
  await context.close();
  result.plateEdges = rows;

  check("plate: no record is cut off by the frame, at 390 and 320 px and at 200 % text",
    rows.every((row) => row.clipped === 0 && row.sideways === 0 && row.markers.every((marker) => marker.inside)),
    rows.map((row) => `${row.width}px/${row.zoom}: ${row.clipped}/${row.sideways}`).join(" · "));
  check("plate: the number never outgrows its own disc",
    rows.every((row) => row.markers.every((marker) => marker.fits)),
    rows.map((row) => `${row.zoom}:${row.markers.map((marker) => marker.disc).join(",")}`).join(" · "));
  check("plate: the record at the edge is still a working control when the text is doubled",
    Array.isArray(result.plateLastClick) && result.plateLastClick.filter((value) => value === "true").length === 1 && result.plateLastClick.at(-1) === "true",
    JSON.stringify(result.plateLastClick));

  check("plate: the disc follows the text up to the size where it still fits the hit area",
    rows.find((row) => row.zoom === "200%")?.markers.every((marker) => marker.disc <= 44) ?? false,
    String(rows.find((row) => row.zoom === "200%")?.markers.reduce((max, marker) => Math.max(max, marker.disc), 0)));
}

// 2---0. A level is a separate reader: what was marked at MAJOR is not waiting
// at ENDING, and it is still there when the reader goes back.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=major`, { waitUntil: "networkidle" });
  await page.locator("#plate ol button").nth(0).click();
  await page.locator("#plate ol button").nth(1).click();
  const atMajor = (await page.locator("#plate p[aria-live]").innerText()).trim();
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=ending`, { waitUntil: "networkidle" });
  const atEnding = (await page.locator("#plate p[aria-live]").innerText()).trim();
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=major`, { waitUntil: "networkidle" });
  const backAtMajor = (await page.locator("#plate p[aria-live]").innerText()).trim();
  const keys = await page.evaluate(() => Object.keys(sessionStorage).sort());
  result.levelIsolation = { atMajor, atEnding, backAtMajor, keys };
  await context.close();

  check("levels: marks at MAJOR are not waiting at ENDING", atMajor.includes("2") && atEnding.includes("0"), `${atMajor} / ${atEnding}`);
  check("levels: going back to MAJOR finds the marks again", backAtMajor.includes("2"), backAtMajor);
  // The key must namespace the FILM as well as the session and the level: two
  // films can carry a session with the same id, and before 0785ab9 the stored
  // marks of one film could be read under another. This check was written for
  // the two-segment key and never updated when the film slug was added — it is
  // here asserted as the invariant (film + session + level, nothing else) rather
  // than a frozen literal, so it keeps holding if a third film gains sessions.
  const keyShape = /^dmr:session:([a-z0-9-]+):(truman-session-0\d):(NONE|MINOR|MAJOR|ENDING|FULL)$/;
  const parsedKeys = keys.map((key) => key.match(keyShape));
  check("levels: the stored key names the film, the session and the level",
    keys.length > 0 &&
      parsedKeys.every(Boolean) &&
      parsedKeys.some((m) => m[2] === "truman-session-01" && m[3] === "MAJOR") &&
      parsedKeys.every((m) => m[1] === "the-truman-show"),
    keys.join(","));
}

// 2---2. The narrow floor: no surface may scroll sideways at 320.
{
  const context = await browser.newContext({ viewport: { width: 320, height: 700 } });
  const page = await context.newPage();
  const widths = {};
  for (const [name, path] of [["s01-full", "/session?spoilers=full"], ["s02-major", "/session/truman-session-02?spoilers=major"], ["gate", "/session/truman-session-02?spoilers=minor"]]) {
    await page.goto(`${BASE}/films/the-truman-show${path}`, { waitUntil: "networkidle" });
    widths[name] = await page.evaluate(() => ({
      sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
      widest: Math.round(Math.max(...[...document.querySelectorAll("body *")].map((node) => node.getBoundingClientRect().right))),
    }));
  }
  result.narrow = widths;
  await context.close();

  check("320: no session surface scrolls sideways", Object.values(widths).every((value) => value.sideways === false), JSON.stringify(widths).slice(0, 160));
  check("320: nothing sticks out past the viewport", Object.values(widths).every((value) => value.widest <= 321), JSON.stringify(widths).slice(0, 160));
}

// 2---1. A reader who does all of it: five marks, three witnesses, one answer,
// then the reset — and nothing of theirs survives the reset in storage.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=major`, { waitUntil: "networkidle" });
  const marks = page.locator("#plate ol button");
  for (let index = 0; index < 5; index += 1) await marks.nth(index).click();
  for (let witness = 0; witness < 3; witness += 1) await page.locator("#vantage fieldset").nth(witness).getByRole("radio").nth(witness % 3).click();
  await page.locator('#threshold [role="radio"]').nth(2).click();
  await page.waitForTimeout(400);
  const done = (await page.locator("#protocol").innerText()).replace(/\s+/g, " ");
  const answerHref = await page.locator("#protocol a").first().getAttribute("href");
  await page.locator('button:has-text("Начать сеанс заново")').click();
  await page.waitForTimeout(400);
  const cleared = (await page.locator("#protocol").innerText()).replace(/\s+/g, " ");
  const stored = await page.evaluate(() => Object.entries(sessionStorage).map(([key, value]) => `${key}=${value}`).join(" "));
  result.playthrough = { done: done.slice(0, 140), answerHref, cleared: cleared.slice(0, 120), stored, errors };
  await context.close();

  check("playthrough: five marks and three witnesses are all counted", /5 из 5/.test(done) && /3 из 3/.test(done), done.slice(0, 80));
  check("playthrough: the answer is named in the protocol", /Наше сочувствие/.test(done), done.slice(0, 120));
  check("playthrough: the protocol links to the chapter of that answer", /#truman-article-/.test(answerHref ?? ""), answerHref ?? "");
  check("playthrough: the reset clears every count and the answer", /0 из 5/.test(cleared) && /0 из 3/.test(cleared) && /не выбран/.test(cleared), cleared.slice(0, 90));
  check("playthrough: nothing of the reader stays in storage after the reset", !/face|opening|crewman|cable|coils|inside|"question":"/.test(stored), stored.slice(0, 120));
  check("playthrough: no script errors", errors.length === 0, errors.join(" | "));
}

// 2--0. Ink on paper, measured rather than eyeballed: every text node on three
// surfaces, composited over its real background.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const surfaces = {};
  for (const [name, path] of [["s01", "/session?spoilers=major"], ["gate", "/session/truman-session-02?spoilers=minor"], ["s02", "/session/truman-session-02?spoilers=major"]]) {
    await page.goto(`${BASE}/films/the-truman-show${path}`, { waitUntil: "networkidle" });
    surfaces[name] = await page.evaluate(() => {
      const parse = (colour) => {
        const match = colour.match(/rgba?\(([^)]+)\)/);
        if (!match) return null;
        const parts = match[1].split(",").map(Number);
        return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
      };
      const luminance = ({ r, g, b }) => {
        const channel = (value) => {
          const scaled = value / 255;
          return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const composite = (front, back) => ({
        r: front.r * front.a + back.r * (1 - front.a),
        g: front.g * front.a + back.g * (1 - front.a),
        b: front.b * front.a + back.b * (1 - front.a),
        a: 1,
      });
      const rows = [];
      for (const element of document.querySelectorAll("#protocol *, #session-top *, #plate *, #vantage *, #threshold *, #session-gate *")) {
        const hasOwnText = [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
        if (!hasOwnText) continue;
        const style = getComputedStyle(element);
        if (style.visibility === "hidden" || style.display === "none" || Number(style.opacity) === 0) continue;
        const box = element.getBoundingClientRect();
        if (box.width < 2 || box.height < 2) continue;
        let walker = element;
        let back = { r: 3, g: 3, b: 3, a: 1 };
        while (walker) {
          const colour = parse(getComputedStyle(walker).backgroundColor);
          if (colour && colour.a > 0) {
            back = composite(colour, back);
            if (colour.a === 1) break;
          }
          walker = walker.parentElement;
        }
        const raw = parse(style.color);
        if (!raw) continue;
        const front = composite(raw, back);
        const light = Math.max(luminance(front), luminance(back));
        const dark = Math.min(luminance(front), luminance(back));
        const ratio = (light + 0.05) / (dark + 0.05);
        const size = Number.parseFloat(style.fontSize);
        const weight = Number(style.fontWeight);
        const large = size >= 24 || (size >= 18.66 && weight >= 700);
        rows.push({ ratio, need: large ? 3 : 4.5, text: element.textContent.trim().replace(/\s+/g, " ").slice(0, 30) });
      }
      rows.sort((left, right) => left.ratio - right.ratio);
      return { checked: rows.length, failures: rows.filter((row) => row.ratio < row.need), worst: rows[0] ?? null };
    });
  }
  result.contrast = Object.fromEntries(Object.entries(surfaces).map(([key, value]) => [key, { checked: value.checked, failures: value.failures.length, worst: value.worst ? Math.round(value.worst.ratio * 100) / 100 : 0 }]));
  await context.close();

  const names = Object.keys(surfaces);
  check("contrast: every text node was measured", names.every((name) => surfaces[name].checked > 10), names.map((name) => `${name}:${surfaces[name].checked}`).join(" "));
  check("contrast: no text falls under its threshold", names.every((name) => surfaces[name].failures.length === 0), JSON.stringify(surfaces).slice(0, 200));
  check("contrast: the palest ink is still above 4.5:1", names.every((name) => (surfaces[name].worst?.ratio ?? 0) >= 4.5), names.map((name) => `${name}:${Math.round((surfaces[name].worst?.ratio ?? 0) * 100) / 100}`).join(" "));
}

// 2--1. Two failure modes that are easy to skip: a control whose spoken name
// does not start with its visible label, and a browser that refuses to store.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const labelInName = {};
  for (const path of ["/session?spoilers=major", "/session/truman-session-02?spoilers=minor", "/session/truman-session-02?spoilers=major"]) {
    await page.goto(`${BASE}/films/the-truman-show${path}`, { waitUntil: "networkidle" });
    labelInName[path] = await page.evaluate(() => {
      const rows = [...document.querySelectorAll("a[href], button")].map((element) => {
        const visible = (element.innerText ?? "").replace(/\s+/g, " ").trim();
        const label = element.getAttribute("aria-label") ?? "";
        const labelledBy = element.getAttribute("aria-labelledby");
        const fromIds = labelledBy
          ? labelledBy.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? "").join(" ")
          : "";
        const name = (label || fromIds || visible).replace(/\s+/g, " ").trim();
        return { visible, name, violation: Boolean(visible && (label || fromIds) && !name.toLowerCase().includes(visible.toLowerCase())) };
      });
      return { total: rows.length, violations: rows.filter((row) => row.violation).map((row) => `${row.visible} / ${row.name}`), nameless: rows.filter((row) => !row.name).length };
    });
  }
  result.labelInName = labelInName;
  await context.close();

  const paths = Object.keys(labelInName);
  check("names: every control has a spoken name", paths.every((path) => labelInName[path].nameless === 0 && labelInName[path].total > 5), paths.map((path) => `${path}:${labelInName[path].total}`).join(" "));
  check("names: every spoken name begins with the visible label", paths.every((path) => labelInName[path].violations.length === 0), JSON.stringify(labelInName).slice(0, 200));
}

// 2--2. Private browsing throws on storage; the session must still work in
// memory instead of dying on the first mark.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addInitScript(() => {
    const boom = () => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    };
    Storage.prototype.setItem = boom;
    Storage.prototype.getItem = boom;
    Storage.prototype.removeItem = boom;
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=major`, { waitUntil: "networkidle" });
  await page.locator("#plate ol button").nth(0).click();
  await page.waitForTimeout(400);
  const counted = (await page.locator("#plate p[aria-live]").innerText()).trim();
  await page.locator('#threshold [role="radio"]').nth(1).click();
  await page.waitForTimeout(300);
  const protocol = (await page.locator("#protocol").innerText()).replace(/\s+/g, " ");
  await context.close();

  result.frozenStorage = { counted, choseQuestion: !/не выбран/.test(protocol), errors };
  check("storage: a browser that refuses to store still counts the marks", counted.includes("1"), counted);
  check("storage: a browser that refuses to store still takes the answer", !/не выбран/.test(protocol), protocol.slice(0, 60));
  check("storage: refusing to store raises no error", errors.length === 0, errors.join(" | "));
}

// 2a. The instrument remembers a reader, but only their own session at their own
// level, and only in this tab: no cookie, no durable storage.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "networkidle" });
  await page.locator("#plate ol button").nth(0).click();
  await page.locator("#plate ol button").nth(1).click();
  const store = await page.evaluate(() => ({
    keys: Object.keys(sessionStorage),
    local: Object.keys(localStorage).length,
    cookies: document.cookie.length,
  }));
  await page.reload({ waitUntil: "networkidle" });
  const kept = (await page.locator('#plate p[aria-live]').innerText()).trim();
  await page.goto(`${BASE}/films/the-truman-show/session/truman-session-02?spoilers=major`, { waitUntil: "networkidle" });
  const other = (await page.locator('#plate p[aria-live]').innerText()).trim();
  result.storage = { store, kept, other, errors };
  await context.close();

  check("storage: the reader's state lives in the tab only", store.local === 0 && store.cookies === 0, JSON.stringify(store));
  check("storage: one key, named for the session and for the level", store.keys.length === 1 && /truman-session-0\d:MINOR$/.test(store.keys[0]), store.keys.join(","));
  check("storage: a reload keeps the reader's marks", kept.includes("2"), kept);
  check("storage: the other session starts empty", other.includes("0"), other);
  check("storage: no script errors", errors.length === 0, errors.join(" | "));
}

// 2b. A jump straight to a section of the session must hand over the focus.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const jumps = {};
  for (const id of ["plate", "vantage", "threshold", "protocol"]) {
    await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor#${id}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(3800);
    jumps[id] = await page.evaluate((target) => {
      const element = document.getElementById(target);
      return {
        top: element ? Math.round(element.getBoundingClientRect().top) : null,
        focused: document.activeElement?.id ?? "",
      };
    }, id);
  }
  result.jumps = jumps;
  await context.close();
  for (const [id, jump] of Object.entries(jumps)) {
    check(`jump #${id}: the section lands under the header`, (jump.top ?? -1) > 0 && jump.top < 400, `${jump.top}px`);
    check(`jump #${id}: the focus arrives with the reader`, jump.focused === id, jump.focused || "none");
  }
}

// 3a. Every level above a session's own must still render it, the reset must
// clear the instrument, and the protocol must point at the next session.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const sweep = {};
  for (const [name, base, levels] of [
    ["session-01", "/films/the-truman-show/session", ["minor", "major", "ending", "full"]],
    ["session-02", "/films/the-truman-show/session/truman-session-02", ["major", "ending", "full"]],
  ]) {
    for (const level of levels) {
      await page.goto(`${BASE}${base}?spoilers=${level}`, { waitUntil: "networkidle" });
      sweep[`${name}@${level}`] = {
        plate: await page.locator("#plate").count(),
        gate: await page.locator("#session-gate").count(),
      };
    }
  }
  await page.goto(`${BASE}/films/the-truman-show/session?spoilers=minor`, { waitUntil: "networkidle" });
  await page.locator("#plate ol button").first().click();
  const marked = (await page.locator('#plate p[aria-live]').innerText()).trim();
  await page.locator('button:has-text("Начать сеанс заново")').first().click();
  await page.waitForTimeout(500);
  const cleared = (await page.locator('#plate p[aria-live]').innerText()).trim();
  const nextSession = (await page.locator('aside a:has-text("Перейти к сеансу")').last().getAttribute("href")) ?? "";
  const asideText = (await page.locator("aside").last().innerText()).replace(/\s+/g, " ");
  // The reverse control: at a level that already covers the next session the
  // link must neither warn nor take the reader's level away from them.
  const seen = {};
  for (const level of ["major", "full"]) {
    await page.goto(`${BASE}/films/the-truman-show/session?spoilers=${level}`, { waitUntil: "networkidle" });
    const link = page.locator('aside a:has-text("Перейти к сеансу")').last();
    seen[level] = {
      href: (await link.getAttribute("href")) ?? "",
      text: (await page.locator("aside").last().innerText()).replace(/\s+/g, " "),
    };
  }
  result.nextControl = seen;
  check("levels: at MAJOR the next session is offered without a warning", !/откроется на уровне/i.test(seen.major.text) && seen.major.href.includes("spoilers=major"), seen.major.href);
  check("levels: at FULL the next session does not lower the reader", seen.full.href.includes("spoilers=full"), seen.full.href);

  result.levels = { sweep, marked, cleared, nextSession, asideText, errors };
  await context.close();

  for (const [key, value] of Object.entries(sweep)) {
    check(`levels ${key}: the session renders, the gate does not`, value.plate === 1 && value.gate === 0, JSON.stringify(value));
  }
  check("levels: a mark can be set", marked.includes("1"), marked);
  check("levels: the reset clears the instrument", cleared.includes("0"), cleared);
  check("levels: the protocol names the next session", nextSession.includes("truman-session-02"), nextSession || "none");
  check("levels: a next session behind a level says which one", /откроется на уровне/i.test(asideText), asideText.slice(0, 80));
  check("levels: no script errors", errors.length === 0, errors.join(" | "));
}

// 3b. A 640px screen at deviceScaleFactor 2 is the wave's stand-in for a 200%
// zoomed phone: the same layout, twice the pixels per CSS unit.
{
  const context = await browser.newContext({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const zoomed = {};
  for (const [name, url] of [["session", "/films/the-truman-show/session?spoilers=minor"], ["kitchen", "/films/the-truman-show/session/truman-session-02?spoilers=major"]]) {
    await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
    zoomed[name] = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      clipped: [...document.querySelectorAll("main *")].filter((element) => {
        const style = getComputedStyle(element);
        return element.scrollWidth > element.clientWidth + 2 && style.overflowX === "visible";
      }).length,
      smallTargets: [...document.querySelectorAll("main a, main button")].filter((element) => {
        const box = element.getBoundingClientRect();
        return box.height > 0 && box.height < 24;
      }).length,
    }));
  }
  await page.screenshot({ path: `${OUT}/zoom-640x2.png` });
  result.zoom = { ...zoomed, errors };
  await context.close();

  for (const name of ["session", "kitchen"]) {
    check(`zoom 640@2 ${name}: no sideways scroll`, zoomed[name].overflow === 0, `${zoomed[name].overflow}px`);
    check(`zoom 640@2 ${name}: nothing clipped`, zoomed[name].clipped === 0, String(zoomed[name].clipped));
    check(`zoom 640@2 ${name}: every target is 24px tall`, zoomed[name].smallTargets === 0, String(zoomed[name].smallTargets));
  }
  check("zoom 640@2: no script errors", errors.length === 0, errors.join(" | "));
}

// 4. The second session keeps its own shape: three marks on the still, two
// subtitle-only records, and a return into the chapter it actually studies.
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${BASE}/films/the-truman-show/session/truman-session-02?spoilers=minor`, { waitUntil: "networkidle" });
  const gate = await page.locator("#session-gate").innerText();
  const gateLeaks = ["Упаковка", "какао", "Мэрил", "00:54"].filter((word) => gate.includes(word));
  await page.screenshot({ path: `${OUT}/kitchen-gate-390.png` });
  await page.locator("#session-gate a").first().click();
  await page.waitForTimeout(2600);
  const pins = await page.locator("#plate figure button").count();
  const rows = await page.locator("#plate ol button").count();
  const subtitleRows = await page.locator('#plate ol button:has-text("субтитры")').count();
  const protocolHref = await page.locator("#protocol a").first().getAttribute("href");
  await page.screenshot({ path: `${OUT}/kitchen-session-390.png` });
  await page.locator("#protocol a").first().click();
  await page.waitForURL(/truman-show\?/, { timeout: 15000 });
  // The article settles its deep link on a smooth scroll; the focus lands once
  // the document stops moving, so the check waits for the last timer.
  await page.waitForTimeout(3800);
  const back = await page.evaluate(() => {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    return {
      hash: id,
      top: target ? Math.round(target.getBoundingClientRect().top) : null,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  await page.screenshot({ path: `${OUT}/kitchen-return-390.png` });
  result.kitchen = { gateLeaks, pins, rows, subtitleRows, protocolHref, back, errors };
  await context.close();

  check("kitchen: the closed gate stays silent", gateLeaks.length === 0, gateLeaks.join(","));
  check("kitchen: three marks on the still", pins === 3, String(pins));
  check("kitchen: five records, two of them from subtitles", rows === 5 && subtitleRows === 2, `${rows}/${subtitleRows}`);
  check("kitchen: the protocol opens the chapter it studies", (protocolHref ?? "").endsWith("#truman-article-bonds"), protocolHref ?? "none");
  check("kitchen: the return lands under the header", (back.top ?? -1) > 0 && back.top < 400, `${back.top}px`);
  check("kitchen: no sideways scroll", back.overflow === 0, `${back.overflow}px`);
  check("kitchen: no script errors", errors.length === 0, errors.join(" | "));
}

writeFileSync(`${OUT}/evidence.json`, `${JSON.stringify(result, null, 1)}\n`);
await browser.close();

if (failures.length > 0) {
  console.error(`\n${failures.length} session evidence check(s) failed`);
  process.exit(1);
}
console.log("\nsession evidence: all checks passed");
