import { hasUnprefixedDeclaration } from "./lib/style-compat.mjs";
import { readStylesheet, listStyles } from "./lib/style-sources.mjs";
/**
 * Homepage audit: the front door, honestly.
 *
 * The homepage is the journal's entrance: an underwater observatory that opens
 * onto the issues index. This script checks the things that quietly rot —
 * artwork whose manifest no longer matches the file on disk, a decorative plate
 * that stole an informative alt, a number typed into prose that no longer
 * matches the LOCKED package, an entrance that runs motion the reader refused.
 *
 * The film illustrations carry their own integrity contract; the entrance
 * artwork is held to the same one (see src/lib/visual-assets.ts), and this
 * audit fails when that stops being true.
 *
 * Usage:
 *   node scripts/homepage-audit.mjs                          # static checks
 *   node scripts/homepage-audit.mjs --base http://127.0.0.1:3010
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { normaliseSpace, stripScripts, stripTags } from "./lib/html-scan.mjs";
import { checkPageCanonical, checkPageIndexability } from "./lib/page-indexability.mjs";

const buildDir = ".audit-build";
const tsc = resolve("node_modules", "@typescript", "native", "bin", "tsc");
const args = process.argv.slice(2);
const baseIndex = args.indexOf("--base");
const base = baseIndex >= 0 ? args[baseIndex + 1].replace(/\/$/, "") : "";

const results = [];
let failures = 0;

function check(group, id, title, run) {
  let verdict;
  try {
    verdict = run();
  } catch (error) {
    verdict = `threw: ${error.message}`;
  }
  const passed = verdict === true || verdict === undefined;
  if (!passed) failures += 1;
  results.push({ group, id, title, passed, detail: passed ? "" : String(verdict) });
}

const read = (path) => readFileSync(path, "utf8");

/* ── Compile the data layer once ──────────────────────────────────────── */

const compile = spawnSync(process.execPath, [tsc, "-p", "tsconfig.audit.json"], { stdio: "inherit" });
if (compile.status !== 0) {
  console.error("audit compile failed");
  process.exit(2);
}

const { theTrumanShowCanonicalPackage } = await import(
  `../${buildDir}/src/data/films/the-truman-show-canonical.js`
);
const { theFastAndTheFuriousDraftPackage } = await import(
  `../${buildDir}/src/data/films/the-fast-and-the-furious.js`
);
const { homepageFeaturedFilmSlug } = await import(`../${buildDir}/src/data/site-config.js`);
const { pluralRu } = await import(`../${buildDir}/src/lib/plural-ru.js`);

const packages = new Map([
  [theTrumanShowCanonicalPackage.film.slug, theTrumanShowCanonicalPackage],
  [theFastAndTheFuriousDraftPackage.film.slug, theFastAndTheFuriousDraftPackage],
]);

/* ── Source-level checks ──────────────────────────────────────────────── */

const page = read("src/app/page.tsx");
const observatory = read("src/components/home/observatory-hero.tsx");
const artwork = read("src/data/observatory-artwork.ts");
const manifests = read("src/data/observatory-manifests.ts");
const optics = readStylesheet("src/styles/homepage-optics.css");

check("SRC", "S01", "главная не содержит захардкоженных счётчиков сцен и опор", () => {
  const suspects = page.match(/(пятнадцать|тридцать восемь|тридцать две|четырнадцать)\s+(чернов|исследовательск)/gi);
  return suspects === null || suspects.join(", ");
});

check("SRC", "S02", "главная читает выпуск из реестра кино по закреплённому слагу", () => {
  return (page.includes("requireFilmPackageBySlug") && page.includes("homepageFeaturedFilmSlug")) || "нет чтения из реестра";
});

check("SRC", "S03", "число сцен и опор берётся из массивов пакета", () => {
  return /scenes\?\.length/.test(page) && /evidence\?\.length/.test(page);
});

check("SRC", "S04", "склонения считаются функцией, а не строкой", () => {
  return page.includes("pluralRu");
});

check("SRC", "S05", "на главной нет устаревшего обещания «мастер ещё не заблокирован»", () => {
  return !/мастер ещё не заблокирован/.test(page) || "устаревшая фраза на главной";
});

check("SRC", "S06", "нет мёртвых TODO/FIXME в разметке главной", () => {
  return !/TODO|FIXME|XXX|lorem ipsum/i.test(page);
});

check("SRC", "S07", "все внутренние ссылки начинаются с относительного адреса", () => {
  const absolute = [...page.matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
  return absolute.length === 0 || absolute.join(", ");
});

check("SRC", "S08", "у номерных секций есть номер раздела", () => {
  // Именованные секции без рубрики (например, тихий финал с aria-label) номера
  // не требуют; журнал охраняет именно пронумерованные разделы.
  const numbered = (page.match(/<section\b[^>]*aria-labelledby[^>]*>/g) ?? []).length;
  const indexes = (page.match(/className="sectionIndex"/g) ?? []).length;
  return indexes >= numbered || `секций с номером: ${numbered}, индексов: ${indexes}`;
});

check("SRC", "S09", "каждая секция именована: aria-labelledby или aria-label", () => {
  const sections = (page.match(/<section\b[^>]*>/g) ?? []);
  const unlabelled = sections.filter((tag) => !/aria-labelledby|aria-label/.test(tag));
  return unlabelled.length === 0 || `секций без имени: ${unlabelled.length}`;
});

check("SRC", "S10", "главная рендерится сервером и не требует JS для текста", () => {
  const firstLine = page.split("\n").find((line) => line.trim().length > 0);
  return !/^"use client"/.test(firstLine ?? "");
});

/* ── Entrance artwork ─────────────────────────────────────────────────── */

check("ART", "A01", "обсерватория рендерится клиентом с постером под видео", () => {
  return observatory.includes('"use client"') && observatory.includes("observatoryPlate") && observatory.includes("<img");
});

check("ART", "A02", "арт обсерватории объявлен декоративным с пустым alt", () => {
  const decorative = /decorative:\s*true/.test(manifests) && /role:\s*"background"/.test(manifests);
  const emptyAlt = /<img[\s\S]{0,400}alt=""/.test(observatory);
  return (decorative && emptyAlt) || `decorative:${decorative} emptyAlt:${emptyAlt}`;
});

check("ART", "A03", "манифесты обсерватории проходят тот же контракт целостности", () => {
  return manifests.includes("assertValidVisualAssetRegistry") && manifests.includes("visual-asset-integrity");
});

check("ART", "A04", "байтовые размеры вариантов в манифестах совпадают с файлами на диске", () => {
  const variantRe = /src:\s*"(\/art\/[^"]+)"[^}]*byteSize:\s*(\d+)/g;
  const mismatches = [];
  let matched = 0;
  for (const match of manifests.matchAll(variantRe)) {
    matched += 1;
    const file = `public${match[1]}`;
    let size = -1;
    try { size = statSync(file).size; } catch { /* missing file */ }
    if (size !== Number(match[2])) mismatches.push(`${match[1]}: ${size} вместо ${match[2]}`);
  }
  return (matched >= 4 && mismatches.length === 0) || `вариантов ${matched}, расхождения: ${mismatches.join(", ")}`;
});

check("ART", "A05", "артфейлсет fail-closed: нет файла — есть честный фолбэк", () => {
  return artwork.includes("existsSync") && artwork.includes("hero-master.jpg") && artwork.includes("original: false");
});

check("ART", "A06", "движение — согласие читателя, отключается везде", () => {
  const reduced = /reducedMotion/.test(observatory);
  const lite = /experienceMode !== "lite"/.test(observatory);
  const forced = /forcedColors/.test(observatory);
  const hydrate = /useHydrated/.test(observatory);
  return (reduced && lite && forced && hydrate) || `reduced:${reduced} lite:${lite} forced:${forced} hydrated:${hydrate}`;
});

check("ART", "A07", "видео обсерватории немое, инлайн и без предзагрузки", () => {
  return observatory.includes('preload="none"') && /<video[\s\S]{0,400}muted/.test(observatory) && observatory.includes("playsInline");
});

check("ART", "A08", "контрол паузы честно отражает состояние через aria-pressed", () => {
  return observatory.includes("aria-pressed={paused}");
});

check("ART", "A09", "арт-дирекция десктоп/мобиле разделена на 47.5rem", () => {
  const matchMedia = observatory.includes('(max-width: 47.5rem)');
  const both = /observatoryDesktopAsset/.test(manifests) && /observatoryMobileAsset/.test(manifests);
  return (matchMedia && both) || `matchMedia:${matchMedia} manifests:${both}`;
});

check("ART", "A10", "происхождение честно: генерация, не кадр и не сток", () => {
  const generated = /sourceKind:\s*"generated"/.test(manifests);
  const notFrame = /Not a film frame/.test(manifests);
  const noStock = !/unsplash|pexels|stock/i.test(manifests + observatory);
  return (generated && notFrame && noStock) || `generated:${generated} notFrame:${notFrame} noStock:${noStock}`;
});

check("ART", "A11", "всё искусство локальное: ни одного внешнего URL в главной и обсерватории", () => {
  const remote = [...(page + observatory).matchAll(/(?:src|srcSet|href)=\s*"(https?:\/\/[^"]+)"/g)].map((m) => m[1]);
  return remote.length === 0 || remote.join(", ");
});

check("ART", "A12", "манифест декларирует пустые зоны и фокусную точку", () => {
  return /focalPoint:\s*\{/.test(manifests) && /textSafeZones:/.test(manifests) && /subjectSafeZone:/.test(manifests);
});

/* ── Compatibility ────────────────────────────────────────────────────── */

const cssFiles = [
  ...listStyles(),
  ...readdirSync("src/components").filter((name) => name.endsWith(".css")).map((name) => `src/components/${name}`),
  ...readdirSync("src/components/experience").filter((name) => name.endsWith(".css")).map((name) => `src/components/experience/${name}`),
  ...readdirSync("src/components/labs").filter((name) => name.endsWith(".css")).map((name) => `src/components/labs/${name}`),
];


check("COMPAT", "C01", "mask-image продублирован с -webkit- везде", () => {
  const bad = cssFiles.filter((path) => hasUnprefixedDeclaration(read(path), "mask-image"));
  return bad.length === 0 || bad.join(",");
});

check("COMPAT", "C02", "backdrop-filter продублирован с -webkit- везде", () => {
  const bad = cssFiles.filter((path) => hasUnprefixedDeclaration(read(path), "backdrop-filter"));
  return bad.length === 0 || bad.join(",");
});

check("COMPAT", "C03", ":has() используется только внутри @supports", () => {
  const homepage = readStylesheet("src/styles/homepage-optics.css");
  const guarded = /@supports selector\(:has\(\*\)\)/.test(homepage);
  const usesHas = /:has\(/.test(homepage);
  return !usesHas || guarded;
});

check("COMPAT", "C04", "animation-timeline спрятан за @supports", () => {
  const article = readStylesheet("src/styles/film-article.css");
  if (!article.includes("animation-timeline")) return true;
  return /@supports \(animation-timeline: view\(\)\)/.test(article);
});

check("COMPAT", "C05", "нет неподдержанного inset без фолбэка в критичных местах", () => {
  // `inset` is baseline since 2021; this check guards against the shorthand
  // appearing inside a property that needs a separate fallback.
  const risky = cssFiles.filter((path) => /clip-path:\s*[^;]*inset\(/.test(read(path)) && !/overflow/.test(read(path)));
  return risky.length === 0 || risky.join(",");
});

check("COMPAT", "C06", "smooth scroll отключается при reduced motion", () => {
  const globals = readStylesheet("src/app/globals.css");
  const experience = read("src/styles/experience.css");
  return /scroll-behavior:\s*auto !important/.test(experience) || /prefers-reduced-motion/.test(globals);
});

check("COMPAT", "C07", "все шрифты локальные, без сетевых запросов", () => {
  const layout = read("src/app/layout.tsx");
  return !/fonts\.googleapis|@import url\(http/.test(layout) && layout.includes("@fontsource-variable/inter");
});

check("COMPAT", "C08", "обложка выпуска: picture и srcSet с явными alt и размерами", () => {
  const picture = page.includes("<picture>");
  const altFromData = /alt=\{cover\.alt\}/.test(page);
  const dims = /width=\{cover\.width\}/.test(page) && /height=\{cover\.height\}/.test(page);
  return (picture && altFromData && dims) || `picture:${picture} alt:${altFromData} dims:${dims}`;
});

check("COMPAT", "C09", "фоновые color-mix имеют непрозрачный фолбэк", () => {
  const offenders = [];
  for (const path of cssFiles) {
    const lines = read(path).split("\n");
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index].trim();
      if (!/^background(-color)?:\s*color-mix/.test(line)) continue;
      const previous = lines.slice(Math.max(0, index - 4), index).join("\n");
      if (!/var\(--surface|var\(--bg|Canvas/.test(previous)) offenders.push(`${path.split("/").pop()}:${index + 1}`);
    }
  }
  return offenders.length === 0 || offenders.join(",");
});

check("COMPAT", "C12", "градиент с color-mix в основании не остаётся без фона", () => {
  // `background: gradient(...), color-mix(...)` is one declaration: where
  // `color-mix` is unknown the whole thing is dropped, so a card loses its
  // surface rather than merely its tint. Every such stack needs an opaque
  // declaration above it.
  const offenders = [];
  for (const path of cssFiles) {
    const lines = read(path).split("\n");
    for (let index = 0; index < lines.length; index += 1) {
      if (!/^\s*background(-color)?:\s*$/.test(lines[index]) && !/^\s*background(-color)?:\s*\S/.test(lines[index])) continue;
      if (!/^\s*background(-color)?:/.test(lines[index])) continue;
      // Collect the whole declaration.
      const stack = [];
      let cursor = index;
      while (cursor < lines.length) {
        stack.push(lines[cursor]);
        if (/;\s*$/.test(lines[cursor])) break;
        cursor += 1;
      }
      const body = stack.join(" ").replace(/^\s*background(-color)?:/, "");
      if (!/color-mix/.test(body)) continue;
      // Only stacks whose base layer is the `color-mix` itself need a fallback;
      // a glow layer over a parent surface does not. Split on top-level commas
      // only — a `color-mix(...)` argument list is full of its own commas.
      const layers = [];
      let depth = 0;
      let current = "";
      for (const character of body) {
        if (character === "(") depth += 1;
        if (character === ")") depth -= 1;
        if (character === "," && depth === 0) {
          layers.push(current.trim());
          current = "";
          continue;
        }
        current += character;
      }
      layers.push(current.trim());
      const base = layers[layers.length - 1] ?? "";
      if (!/^color-mix\(/.test(base)) continue;
      const previous = lines.slice(Math.max(0, index - 5), index).join("\n");
      if (!/(^|\n)\s*background(-color)?:\s*(var\(--[a-z0-9-]+\)|#[0-9a-fA-F]{3,8}|Canvas)\s*;/.test(previous)) {
        offenders.push(`${path.split("/").pop()}:${index + 1}`);
      }
      index = cursor;
    }
  }
  return offenders.length === 0 || offenders.join(",");
});

check("COMPAT", "C10", "контейнерные запросы имеют фолбэк для браузеров без них", () => {
  const verdict = readStylesheet("src/styles/film-verdict.css");
  if (!/@container/.test(verdict)) return true;
  return /@supports not \(container-type: inline-size\)/.test(verdict) || "нет @supports not";
});

check("COMPAT", "C11", "акцентный текст не остаётся без цвета при отсутствии color-mix", () => {
  const verdict = readStylesheet("src/styles/film-verdict.css");
  const lines = verdict.split("\n");
  const offenders = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!/^color:\s*color-mix/.test(line)) continue;
    const previous = lines.slice(Math.max(0, index - 3), index).join("\n");
    // The fallback may be a token or a colour keyword, as long as it is a plain
    // declaration on the same selector.
    if (!/(^|\n)\s*color:\s*(var\(--[a-z0-9-]+\)|[a-zA-Z]+|#[0-9a-f]{3,8})\s*;/.test(previous)) {
      offenders.push(index + 1);
    }
  }
  return offenders.length === 0 || `строки: ${offenders.join(",")}`;
});

/* ── Rendered homepage ────────────────────────────────────────────────── */

check("SRC", "S12", "в режиме LITE нет бесконечных фоновых анимаций", () => {
  // The provider writes data-quality-tier; an infinite ambient loop (grain
  // jitter, status pulse, scroll cue) burns a compositing thread for as long as
  // the tab is open, which is exactly what a Lite reader opted out of.
  const lite = /html\[data-quality-tier="lite"\][\s\S]{0,400}animation: none/.test(optics);
  if (!lite) return "нет правил для data-quality-tier=lite";
  const infinite = [...optics.matchAll(/html:not\(\[data-reduced-motion="true"\]\)[^{]*\{[^}]*infinite/g)];
  return infinite.length > 0 || "ни одна фоновая анимация не привязана к предпочтению движения";
});

check("SRC", "S11", "печать отключает анимацию секций (иначе PDF пустой)", () => {
  const print = /@media print \{[\s\S]*?\.sectionRule[\s\S]*?animation: none/.test(optics);
  return print || "нет print-фолбэка для view-timeline";
});

check("SSR", "R21", "якоря не прячутся под липкой шапкой", () => {
  const globals = readStylesheet("src/app/globals.css");
  return (
    /main :is\(\[id\]\)[\s\S]{0,80}scroll-margin-block-start/.test(globals) ||
    "нет scroll-margin для main [id]"
  );
});

check("VIS", "V07", "имя ссылки-логотипа содержит её видимый текст", () => {
  const header = read("src/components/site-header.tsx");
  const label = /className="brand"[^>]*aria-label="([^"]+)"/.exec(header)?.[1] ?? "";
  const visible = /className="brandText">([^<]+)</.exec(header)?.[1]?.trim() ?? "";
  if (!label || !visible) return "не найдены имя или видимый текст бренда";
  // WCAG 2.5.3: the accessible name must contain the visible label, verbatim.
  return label.includes(visible) || `«${label}» не содержит «${visible}»`;
});

function summarise(html) {
  const body = stripScripts(html);
  const ids = [...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  return {
    html,
    body,
    ids,
    duplicates: [...new Set(duplicates)],
  };
}

if (base) {
  let pageHtml = "";
  try {
    const response = await fetch(`${base}/`);
    pageHtml = await response.text();
  } catch (error) {
    results.push({ group: "SSR", id: "R00", title: "главная отвечает", passed: false, detail: error.message });
    failures += 1;
  }

  const { body, ids, duplicates } = summarise(pageHtml);
  let robots = "";
  let sitemap = "";
  let indexFetchError = "";
  try {
    const responses = await Promise.all([fetch(`${base}/robots.txt`), fetch(`${base}/sitemap.xml`)]);
    const failed = responses.find((response) => !response.ok);
    if (failed) throw new Error(`${failed.url} → ${failed.status}`);
    [robots, sitemap] = await Promise.all(responses.map((response) => response.text()));
  } catch (error) {
    indexFetchError = error.message;
  }
  // The one homepage: the journal entrance. The issue card is the anchor of
  // the published state — every check below reads the rendered page, not the
  // source file.
  const showsIssueCard = body.includes('id="issues"');
  const links = [...new Set([...body.matchAll(/href="(\/[^"#?]*)"/g)].map((m) => m[1]))];

  check("SSR", "R01", "главная отдаёт непустой HTML", () => pageHtml.length > 20000 || `${pageHtml.length} байт`);
  check("SSR", "R02", "ровно один h1", () => (body.match(/<h1[\s>]/g) ?? []).length === 1 || `${(body.match(/<h1[\s>]/g) ?? []).length}`);
  check("SSR", "R03", "нет повторяющихся id", () => duplicates.length === 0 || duplicates.join(","));
  check("SSR", "R04", "уровни заголовков не перескакивают", () => {
    const levels = [...body.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    const skips = levels.filter((level, index) => index > 0 && level > levels[index - 1] + 1);
    return skips.length === 0 || `скачков: ${skips.length}`;
  });
  check("SSR", "R05", "все aria-labelledby указывают на существующий id", () => {
    const missing = [...new Set([...body.matchAll(/aria-labelledby="([^"]+)"/g)].map((m) => m[1]))].filter((id) => !ids.includes(id));
    return missing.length === 0 || missing.join(",");
  });
  check("SSR", "R06", "все aria-controls указывают на существующий id", () => {
    const missing = [...new Set([...body.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1]))].filter((id) => !ids.includes(id));
    return missing.length === 0 || missing.join(",");
  });
  check("SSR", "R07", "у всех изображений есть alt", () => {
    const images = [...body.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    const missing = images.filter((tag) => !/\balt=/.test(tag));
    return missing.length === 0 || `${missing.length} без alt`;
  });
  check("SSR", "R08", "у изображений заданы пропорции (width/height или fill в контейнере)", () => {
    const images = [...body.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    const missing = images.filter(
      (tag) => !(/\bwidth=/.test(tag) && /\bheight=/.test(tag)) && !/data-nimg="fill"/.test(tag),
    );
    return missing.length === 0 || `${missing.length} без размеров`;
  });
  check("SSR", "R09", "нет пустых ссылок и кнопок", () => {
    const emptyLinks = (body.match(/<a\b[^>]*>\s*<\/a>/g) ?? []).length;
    const emptyButtons = (body.match(/<button\b[^>]*>\s*<\/button>/g) ?? []).length;
    return (emptyLinks === 0 && emptyButtons === 0) || `${emptyLinks}/${emptyButtons}`;
  });
  check("SSR", "R10", "у каждой кнопки есть type", () => {
    const buttons = [...body.matchAll(/<button\b[^>]*>/g)].map((m) => m[0]);
    const missing = buttons.filter((tag) => !/\btype="/.test(tag));
    return missing.length === 0 || `${missing.length} без type`;
  });
  check("SSR", "R11", "нет положительного tabindex", () => !/tabindex="[1-9]/.test(body) || "найден");
  check("SSR", "R12", "таблица вкладок согласована: ровно одна выбрана", () => {
    const selected = [...body.matchAll(/aria-selected="([^"]+)"/g)].map((m) => m[1]);
    if (selected.length === 0) return true;
    return selected.filter((value) => value === "true").length === 1 || selected.join(",");
  });
  check("SSR", "R13", "у активной вкладки tabindex 0, у остальных -1", () => {
    const tabs = [...body.matchAll(/role="tab"[^>]*>/g)].map((m) => m[0]);
    if (tabs.length === 0) return true;
    const active = tabs.filter((tag) => /aria-selected="true"/.test(tag));
    const inactive = tabs.filter((tag) => /aria-selected="false"/.test(tag));
    return (
      active.every((tag) => /tabindex="0"/.test(tag)) && inactive.every((tag) => /tabindex="-1"/.test(tag))
    ) || "несовпадение tabindex";
  });
  check("SSR", "R14", "есть ссылка «к содержимому» и main", () => {
    return (/href="#main"|href="#content"/.test(body) && /<main[\s>]/.test(body));
  });
  check("SSR", "R15", "все навигации подписаны", () => {
    const navs = [...body.matchAll(/<nav\b[^>]*>/g)].map((m) => m[0]);
    const unlabelled = navs.filter((tag) => !/aria-label|aria-labelledby/.test(tag));
    return unlabelled.length === 0 || `${unlabelled.length}`;
  });
  check("SSR", "R16", "язык документа объявлен", () => /<html[^>]*lang="ru"/.test(body));
  check("SSR", "R17", "канонический адрес абсолютный и указывает на главную", () => {
    const valid = checkPageCanonical(body, "/");
    if (valid !== true) return valid;
    const expectOrigin = args.includes("--expect-origin") ? args[args.indexOf("--expect-origin") + 1] : "";
    if (!expectOrigin) return true;
    const canonical = /rel="canonical" href="([^"]*)"/.exec(body)?.[1] ?? "";
    try { return new URL(canonical).origin === new URL(expectOrigin).origin || `${canonical} вместо ${expectOrigin}`; }
    catch { return `некорректный ожидаемый origin: ${expectOrigin}`; }
  });
  check("SSR", "R18", "индексация главной согласована с robots.txt и sitemap", () => {
    return indexFetchError || checkPageIndexability(body, robots, sitemap, "/");
  });
  check("SSR", "R19", "html не тяжелее 250 КБ", () => pageHtml.length <= 250 * 1024 || `${Math.round(pageHtml.length / 1024)} КБ`);
  check("SSR", "R20", "на странице не больше сорока скриптов", () => (pageHtml.match(/<script\b/g) ?? []).length <= 40 || "больше 40");

  // Internal links resolve.
  const broken = [];
  if (links.length > 0) {
    const targets = links.slice(0, 40);
    for (const href of targets) {
      try {
        const response = await fetch(`${base}${href}`, { redirect: "manual" });
        if (response.status >= 400) broken.push(`${href}:${response.status}`);
      } catch {
        broken.push(`${href}:network`);
      }
    }
  }
  check("SSR", "R21", "все внутренние ссылки с главной отвечают", () => broken.length === 0 || broken.join(","));

  // Images referenced by the homepage actually exist.
  const imageSources = [...body.matchAll(/src="(\/(?:_next|art|og)\/[^"]+)"/g)].map((m) => m[1]);
  check("SSR", "R22", "картинки главной отдаются сервером", () => {
    const brokenImages = [];
    for (const src of [...new Set(imageSources)].slice(0, 20)) {
      const file = src.startsWith("/art/") || src.startsWith("/og/") ? `public${src}` : null;
      if (file && !existsSync(file)) brokenImages.push(src);
    }
    return brokenImages.length === 0 || brokenImages.join(",");
  });

  // The published issue card is the page's promise: one film, fully read.
  check("HOME", "H01", "секция выпусков помечена и именована заголовком", () => {
    return /id="issues"[^>]*aria-labelledby="issues-title"/.test(body) || 'id/aria-labelledby не найдены';
  });
  check("HOME", "H02", "на главной ровно одна карточка выпуска", () => {
    const cards = (body.match(/class="issueCard"/g) ?? []).length;
    return cards === 1 || `карточек: ${cards}`;
  });
  check("HOME", "H03", "карточка открывает страницу фильма, а не статью напрямую", () => {
    const match = /<a\b[^>]*class="issueCardCta"[^>]*href="([^"]+)"/.exec(body)
      ?? /<a\b[^>]*href="([^"]+)"[^>]*class="issueCardCta"/.exec(body);
    return match?.[1] === `/films/${homepageFeaturedFilmSlug}` || `href: ${match?.[1]}`;
  });
  check("HOME", "H04", "карточка ведёт на спойлер-free погружение «День 10 909»", () => {
    const match = /<a\b[^>]*class="issueCardDive"[^>]*href="([^"]+)"/.exec(body)
      ?? /<a\b[^>]*href="([^"]+)"[^>]*class="issueCardDive"/.exec(body);
    return match?.[1] === `/films/${homepageFeaturedFilmSlug}/investigation` || `href: ${match?.[1]}`;
  });
  check("HOME", "H05", "обложка выпуска — редакционная иллюстрация с подписью, не кадр", () => {
    const caption = normaliseSpace(stripTags(body));
    return caption.includes("не кадр фильма") || "нет подписи об иллюстрации";
  });
  check("VIS", "V06", "главная сообщает честный статус выпуска и ссылку на него", () => {
    const visible = normaliseSpace(stripTags(body));
    const target = `href="/films/${homepageFeaturedFilmSlug}"`;
    const entry = [...body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].some(([, attributes, contents]) =>
      attributes.includes(target) && /Открыть выпуск/.test(normaliseSpace(stripTags(contents))));
    return (/LOCKED-издание/.test(visible) && /опубликовано/.test(visible) && entry) ||
      "на главной нет LOCKED-статуса, подписи «опубликовано» и ссылки «Открыть выпуск»";
  });

  // Published sections use labels, not misleading numbers with hidden gaps.
  check("VIS", "V01", "рубрики секций пронумерованы, фикстурных номеров нет", () => {
    const indexes = (body.match(/class="sectionIndex"/g) ?? []).length;
    if (indexes < 2) return `рубрик: ${indexes}, нужно не меньше двух`;
    if (body.includes("Проекция 01 /")) return "фикстурная рубрика на опубликованной главной";
    if (!body.includes("Журнал / Выпуски") || !body.includes("Метод")) return "журнальные рубрики отсутствуют";
    return true;
  });
  check("VIS", "V02", "главная содержит обещание платформы и лид", () => {
    return /class="observatoryLede"/.test(body) && /class="observatoryKicker"/.test(body) && /id="observatory-title"/.test(body);
  });
  check("VIS", "V03", "ссылка на спойлер-free погружение присутствует на главной", () => {
    return body.includes(`/films/${homepageFeaturedFilmSlug}/investigation`) || "нет ссылки на исследование";
  });
  check("VIS", "V04", "ни в одном текстовом узле нет двойных пробелов", () => {
    const text = normaliseSpace(stripTags(body));
    return !/  /.test(text) || "двойные пробелы";
  });
  check("VIS", "V05", "в тексте главной нет прямых кавычек", () => {
    const text = normaliseSpace(stripTags(body)).replace(/"[^"]*"/g, "");
    return !/"/.test(text) || "прямые кавычки в тексте";
  });

  // Content integrity: the numbers on the page match the packages.
  check("DATA", "D01", "число сцен Film 001 на главной совпадает с пакетом", () => {
    if (!showsIssueCard) return true;
    const pkg = packages.get("the-truman-show");
    const visible = normaliseSpace(stripTags(body));
    const expected = `${pkg.scenes.length} ${pluralRu(pkg.scenes.length, "сцена", "сцены", "сцен")}`;
    return visible.includes(expected) || `в пакете ${expected}, на странице нет такой строки`;
  });
  check("DATA", "D02", "число опор Film 001 на главной совпадает с пакетом", () => {
    if (!showsIssueCard) return true;
    const pkg = packages.get("the-truman-show");
    const visible = normaliseSpace(stripTags(body));
    const expected = `${pkg.evidence.length} ${pluralRu(pkg.evidence.length, "опора", "опоры", "опор")}`;
    return visible.includes(expected) || `в пакете ${expected}, на странице нет такой строки`;
  });
  check("DATA", "D03", "Film 001 на главной подписан как заблокированное LOCKED-издание", () => {
    if (!showsIssueCard) return true;
    const pkg = packages.get("the-truman-show");
    if (pkg.ingest.edition.state !== "LOCKED") return "пакет не заблокирован — проверьте ожидание";
    return /LOCKED-издание/.test(body) || "на главной нет статуса LOCKED";
  });
  check("DATA", "D06", "год и название Film 001 совпадают с пакетом", () => {
    if (!showsIssueCard) return true;
    const pkg = packages.get("the-truman-show");
    const bad = [];
    if (!body.includes(pkg.film.title)) bad.push(`title:${pkg.film.title}`);
    if (!body.includes(String(pkg.film.year))) bad.push(`year:${pkg.film.year}`);
    if (!body.includes(pkg.film.director)) bad.push(`director:${pkg.film.director}`);
    return bad.length === 0 || bad.join(",");
  });
  check("DATA", "D07", "на главной нет устаревшего обещания «мастер ещё не заблокирован»", () => {
    return !/мастер ещё не заблокирован/.test(body) || "устаревшая фраза";
  });
  check("DATA", "D04", "числа на главной не дублируются с другим числом", () => {
    // v1-долг: счётчики сцен/опор встречаются на странице ровно один раз —
    // ни одно число не подставлено руками рядом с настоящим.
    const text = normaliseSpace(stripTags(body));
    const pkg = packages.get("the-truman-show");
    const sceneToken = `${pkg.scenes.length} ${pluralRu(pkg.scenes.length, "сцена", "сцены", "сцен")}`;
    const occurrences = text.split(sceneToken).length - 1;
    return occurrences === 1 || `вхождений «${sceneToken}»: ${occurrences}`;
  });
} else {
  results.push({ group: "—", id: "HTML", title: "проверки разметки пропущены: запустите с --base URL", passed: true, detail: "" });
}

/* ── Report ──────────────────────────────────────────────────────────── */

const groups = {
  SRC: "Исходники и данные",
  ART: "Арт входа",
  HOME: "Карточка выпуска",
  COMPAT: "Совместимость",
  SSR: "Серверная разметка",
  VIS: "Внешний вид",
  DATA: "Данные на странице",
};

let current = "";
for (const result of results) {
  if (result.group !== current) {
    current = result.group;
    console.log(`\n${groups[current] ?? current}`);
  }
  const mark = result.passed ? "  ok  " : " FAIL ";
  console.log(`${mark}${result.id}  ${result.title}${result.detail ? `  ← ${result.detail}` : ""}`);
}

const total = results.filter((result) => result.id !== "HTML").length;
console.log(`\n${total - failures}/${total} проверок пройдено`);

process.exitCode = failures === 0 ? 0 : 1;
