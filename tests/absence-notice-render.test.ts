import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArticleCorrectionTable } from "../src/components/film-article/article-correction-table";
import type { ArticleBlock } from "../src/lib/film-package";

// SEXTANT `cd53a366`, addressed to LOGOS: the first version of
// tests/absence-claim-marking.test.mjs read source text with regular
// expressions, so the inverted component
//
//   row.absentFromMaster ? null : (<small className="articleTableAbsence">…)
//
// kept that suite at 4/4 PASS while printing the notice on every *cited* row
// and on no absence row — the exact opposite of the contract. A regex cannot
// see which branch executes.
//
// This suite renders the real component and asserts on the markup that reaches
// the reader: a claim of absence carries the notice, a cited correction does
// not. The inversion above fails here on both halves at once.

const NOTICE = "Заявлено, но не проверено";

function correctionsBlock(absent: boolean): Extract<ArticleBlock, { kind: "corrections" }> {
  return {
    id: absent ? "corrections-absent" : "corrections-cited",
    kind: "corrections",
    caption: "Поправки после сверки",
    contentSpoilerLevel: "NONE",
    rows: [
      {
        id: absent ? "row-absent" : "row-cited",
        commonClaim: "Ходовое утверждение",
        onScreen: "Что видно на экране",
        contentSpoilerLevel: "NONE",
        ...(absent
          ? { absentFromMaster: true, absenceOf: "sound" as const, absenceBasis: "audio-audit" as const }
          : { evidenceIds: ["ev-cited"] }),
      },
    ],
  };
}

function render(absent: boolean): string {
  return renderToStaticMarkup(
    createElement(ArticleCorrectionTable, {
      block: correctionsBlock(absent),
      filmSlug: "the-truman-show",
      spoilerLevel: "NONE",
      describeMeasurement: () => undefined,
    }),
  );
}

test("an absence row renders the notice, a cited row does not", () => {
  const absentHtml = render(true);
  const citedHtml = render(false);

  assert.ok(
    absentHtml.includes(NOTICE),
    "a row claiming the beat is absent must tell the reader the claim is unverified",
  );
  assert.ok(
    !citedHtml.includes(NOTICE),
    "a cited correction was checked; the absence notice there would be a false disclaimer",
  );
});

test("the notice sits inside the absence cell, not somewhere in the page", () => {
  // Presence alone would also pass if the notice leaked into a caption or a
  // legend. Anchor it to the row it explains.
  const absentHtml = render(true);
  const rowStart = absentHtml.indexOf('id="row-absent"');
  assert.ok(rowStart > 0, "the absence row must be rendered with its own id");
  const rowHtml = absentHtml.slice(rowStart);
  const noticeAt = rowHtml.indexOf(NOTICE);
  assert.ok(noticeAt > 0, "the notice must be inside the absence row");
  assert.ok(
    noticeAt < rowHtml.indexOf("</tr>"),
    "the notice must be printed before the row closes, when the reader is looking at it",
  );
});

test("the notice is visible text with its class, not an attribute alone", () => {
  const absentHtml = render(true);
  assert.match(
    absentHtml,
    /<small class="articleTableAbsence" data-absence-claim="true">\s*Заявлено, но не проверено/,
    "the marker must be rendered text carrying the styling hook",
  );
});
