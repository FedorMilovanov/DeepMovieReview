import assert from "node:assert/strict";
import test from "node:test";
import { illustrationFacts, illustrationView } from "../src/data/film-illustrations";
import { requireFilmPackageBySlug } from "../src/data/film-registry";
import { getProductionDossier } from "../src/data/films/production-dossiers";
import { theFastAndTheFuriousDraftPackage } from "../src/data/films/the-fast-and-the-furious";
import { theTrumanShowCanonicalPackage } from "../src/data/films/the-truman-show-canonical";
import {
  describeTrumanMeasurement,
  trumanMeasuredDigitStrings,
  trumanMeasurementMetadata,
} from "../src/data/films/the-truman-show-master-windows";
import { theTrumanShowProductionDossier } from "../src/data/films/the-truman-show-production";
import {
  INVESTIGATION_SPOILER_LABELS_RU,
  isBattleArenaMechanic,
  isCraftTelemetryMechanic,
  isDecisionFogMechanic,
  isEvidenceTriangulationMechanic,
  isMoralSynthesisMechanic,
  isRelationshipObservatoryMechanic,
  projectFilmInvestigation,
  projectFilmInvestigationEntry,
  withInvestigationQuery,
  type InvestigationProjectionOptions,
  type ProjectedInvestigationAct,
} from "../src/lib/film-investigation";
import {
  listInvestigatableFilmSlugs,
  projectFilmInvestigationEntryForSlug,
  projectFilmInvestigationForSlug,
} from "../src/data/investigation-registry";
import { filterBySpoilerLevel, SPOILER_LEVELS } from "../src/lib/spoilers";
import { projectFilmModules } from "../src/lib/film-module-projection";
import { productionClaimValidationMap } from "../src/lib/film-investigation-integrity";
import { validateFilmPackage, type FilmPackageValidationOptions } from "../src/lib/film-package-integrity";
import {
  clearInvestigationState,
  createEmptyInvestigationState,
  investigationStorageKey,
  loadInvestigationState,
  parseInvestigationState,
  projectSessionStateForSpoilerLevel,
  resetActProgress,
  saveInvestigationState,
  upsertActProgress,
  type StorageLike,
} from "../src/lib/investigation-state";

function trumanValidationOptions(): FilmPackageValidationOptions {
  return {
    resolveArticleMeasurement: (ref, slug) =>
      slug === "the-truman-show" ? trumanMeasurementMetadata(ref) : undefined,
    articleMeasuredValues: trumanMeasuredDigitStrings,
    resolveArticleContextSources: () =>
      new Set(theTrumanShowProductionDossier.sources.map((source) => source.id)),
    resolveProductionClaims: (slug) => productionClaimValidationMap(getProductionDossier(slug)),
    resolveIllustration: illustrationFacts,
  };
}

function trumanProjectionOptions(
  overrides: Partial<InvestigationProjectionOptions> = {},
): InvestigationProjectionOptions {
  return {
    stills: true,
    productionDossier: theTrumanShowProductionDossier,
    resolveMeasurementMetadata: trumanMeasurementMetadata,
    resolveMeasurementView: describeTrumanMeasurement,
    resolveIllustrationView: illustrationView,
    ...overrides,
  };
}

function createMemoryStorage(): StorageLike & { dump: () => Record<string, string> } {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

test("Film 001 full 6-act investigation validates through the canonical registry and keeps SIRIUS NONE contract intact", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  assert.ok(pkg.investigation);
  assert.deepEqual(
    pkg.investigation.acts.map((act) => `${act.slug}:${act.spoilerLevel}:${act.mechanic.kind}`),
    [
      "sirius:NONE:evidence-triangulation",
      "craft-fear:MINOR:craft-telemetry",
      "bonds:MAJOR:relationship-observatory",
      "decision-fog:ENDING:decision-fog",
      "battle:ENDING:battle-arena",
      "synthesis:FULL:moral-synthesis",
    ],
  );

  const errors = validateFilmPackage(pkg, trumanValidationOptions());
  assert.deepEqual(errors, [], `unexpected validation errors:\n${errors.join("\n")}`);

  const projected = projectFilmInvestigation(pkg, "NONE", trumanProjectionOptions());
  assert.ok(projected);
  assert.equal(projected.filmSlug, "the-truman-show");
  assert.equal(projected.spoilerLevel, "NONE");
  assert.equal(projected.totalActCount, 6);
  assert.equal(projected.activeActSlug, "sirius");
  assert.equal(projected.requestedActStatus, "default");
  assert.equal(projected.visibleActs.length, 1);
  assert.equal(projected.lockedActs.length, 5);
  assert.deepEqual(
    projected.lockedActs.map((teaser) => `${teaser.slug}:${teaser.requiredSpoilerLevel}`),
    [
      "craft-fear:MINOR",
      "bonds:MAJOR",
      "decision-fog:ENDING",
      "battle:ENDING",
      "synthesis:FULL",
    ],
  );

  const sirius = projected.visibleActs[0]!;
  assert.equal(isEvidenceTriangulationMechanic(sirius.mechanic), true);
  assert.equal(sirius.scenes.length, 2);
  assert.equal(sirius.evidence.length, 7);
  assert.equal(sirius.lensReadings.length, 6);
  assert.deepEqual(
    sirius.lensReadings.map((reading) => reading.lens),
    ["story", "people", "relationships", "ideas", "moral-world", "craft"],
  );
  assert.equal(sirius.visuals.length, 3);
  assert.equal(sirius.visuals[0]?.kind, "timeline-still");
  assert.equal(sirius.visuals[0]?.kind === "timeline-still" && sirius.visuals[0].available, true);
  assert.equal(sirius.visuals[1]?.kind, "illustration");
  assert.equal(sirius.visuals[2]?.kind, "diagram");
  assert.equal(sirius.productionContext.length, 3);
  assert.ok(
    sirius.productionContext.every((item) =>
      item.sources.some((source) => source.tier === "PRIMARY" || source.tier === "SECONDARY"),
    ),
  );
  assert.equal(sirius.measurements.length, 1);
  assert.match(sirius.measurements[0]!.view.primary, /1 019/);
  assert.equal(sirius.hypotheses.length, 3);
  assert.equal(sirius.counterpoints.length, 2);
  assert.equal(sirius.articleLinks.length, 2);
  assert.equal(sirius.modules.length, 4);

  // Zero-leak guarantee at NONE across all 5 locked acts.
  const nonePayload = JSON.stringify(projected);
  for (const forbidden of [
    "Город без решёток",
    "Три контракта вместо близости",
    "Край неба, туман знания и дверь EXIT",
    "Арена позиций: Труман × Гавел × Кристоф",
    "Зеркало зрителя, совесть и библейский синтез",
    "truman-ev-sylvia",
    "truman-ev-mococoa",
    "truman-ev-knife-tools",
    "truman-ev-storm",
    "truman-ev-exit",
    "truman-ev-guards",
    "truman-comparison",
    "Вацлав Гавел",
    "Хартия 77",
  ]) {
    assert.equal(nonePayload.includes(forbidden), false, `NONE payload leaked "${forbidden}"`);
  }

  // Context links keep article, dive, dossier and making aligned.
  assert.equal(projected.contextNavigation.articleHref, "/films/the-truman-show");
  assert.equal(projected.contextNavigation.diveHref, "/films/the-truman-show/dive?act=sirius");
  assert.equal(projected.contextNavigation.dossierHref, "/films/the-truman-show#film-evidence-appendix");
  assert.equal(projected.contextNavigation.makingHref, "/films/the-truman-show/making");
  assert.equal(
    projected.contextNavigation.spoilerLevelLinks.MAJOR,
    "/films/the-truman-show/dive?act=sirius&spoilers=major",
  );
});

test("monotonic spoiler progression unlocks Wave 2 mechanics cleanly with zero cross-tier leaks", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");

  // 1. MINOR -> unlocks 02 / FORM & FEAR (craft-telemetry), keeps MAJOR/ENDING/FULL locked.
  const minor = projectFilmInvestigation(
    pkg,
    "MINOR",
    trumanProjectionOptions({ requestedActSlug: "craft-fear" }),
  );
  assert.ok(minor);
  assert.equal(minor.visibleActs.length, 2);
  assert.equal(minor.lockedActs.length, 4);
  assert.equal(minor.activeActSlug, "craft-fear");
  assert.equal(minor.requestedActStatus, "active");

  const craftAct = minor.visibleActs[1]!;
  assert.equal(isCraftTelemetryMechanic(craftAct.mechanic), true);
  if (isCraftTelemetryMechanic(craftAct.mechanic)) {
    assert.deepEqual(
      craftAct.mechanic.craftObservations.map((obs) => obs.id),
      ["truman-craft-vignette", "truman-craft-seaside"],
    );
    assert.ok(craftAct.mechanic.craftObservations[0]?.detail);
    assert.equal(craftAct.mechanic.environmentFactors.length, 3);
  }
  assert.equal(craftAct.measurements.length, 5);
  const minorPayload = JSON.stringify(minor);
  assert.equal(minorPayload.includes("truman-craft-performance"), false);
  assert.equal(minorPayload.includes("truman-craft-ending"), false);
  assert.equal(minorPayload.includes("truman-ev-mococoa"), false);
  assert.equal(minorPayload.includes("truman-comparison"), false);

  // 2. MAJOR -> unlocks 03 / BONDS (relationship-observatory), filters ENDING relationship events & Truman's ENDING interpretation.
  const major = projectFilmInvestigation(
    pkg,
    "MAJOR",
    trumanProjectionOptions({ requestedActSlug: "bonds" }),
  );
  assert.ok(major);
  assert.equal(major.visibleActs.length, 3);
  assert.equal(major.lockedActs.length, 3);
  assert.equal(major.activeActSlug, "bonds");

  const bondsAct = major.visibleActs[2]!;
  assert.equal(isRelationshipObservatoryMechanic(bondsAct.mechanic), true);
  if (isRelationshipObservatoryMechanic(bondsAct.mechanic)) {
    assert.equal(bondsAct.mechanic.relationships.length, 2);
    const marriage = bondsAct.mechanic.relationships.find((r) => r.id === "truman-mod-relationship");
    assert.ok(marriage);
    assert.equal(marriage.events.some((ev) => ev.id === "truman-rel-end"), false);
    assert.equal(marriage.events.length, 3);
    assert.ok(marriage.events.every((ev) => (ev.dimensions?.length ?? 0) >= 1));

    const trumanChar = bondsAct.mechanic.characters.find((c) => c.id === "truman-ch-truman");
    assert.ok(trumanChar);
    assert.equal("believes" in trumanChar, false);
    assert.equal("selfDeception" in trumanChar, false);
    assert.equal("arcSummary" in trumanChar, false);

    assert.deepEqual(
      bondsAct.mechanic.duels.map((d) => d.id),
      ["truman-article-duel-kitchen", "truman-article-duel-promise"],
    );
    assert.ok(bondsAct.mechanic.duels.every((d) => d.open.length > 0));
  }
  assert.equal(bondsAct.measurements.length, 1);
  assert.equal(bondsAct.measurements[0]?.ref.id, "hold-01");
  const majorPayload = JSON.stringify(major);
  assert.equal(majorPayload.includes("truman-ev-exit"), false);
  assert.equal(majorPayload.includes("truman-ev-guards"), false);
  assert.equal(majorPayload.includes("truman-comparison"), false);

  // 3. ENDING -> unlocks 04 / DECISION (decision-fog) & 05 / BATTLE (battle-arena); keeps FULL act and FULL permission hidden!
  const ending = projectFilmInvestigation(
    pkg,
    "ENDING",
    trumanProjectionOptions({ requestedActSlug: "decision-fog" }),
  );
  assert.ok(ending);
  assert.equal(ending.visibleActs.length, 5);
  assert.equal(ending.lockedActs.length, 1);
  assert.equal(ending.lockedActs[0]?.slug, "synthesis");

  const decisionAct = ending.visibleActs[3]!;
  assert.equal(isDecisionFogMechanic(decisionAct.mechanic), true);
  if (isDecisionFogMechanic(decisionAct.mechanic)) {
    assert.ok(decisionAct.mechanic.decision);
    assert.equal(decisionAct.mechanic.decision.facts.length, 4);
    assert.equal(decisionAct.mechanic.decision.options.length, 3);
    assert.ok(decisionAct.mechanic.autopsy);
    assert.equal(decisionAct.mechanic.autopsy.anchors?.length, 4);
    assert.ok(decisionAct.mechanic.creatorRelationship);
    assert.equal(decisionAct.mechanic.knowledgeLayers.length, 3);
    assert.equal(decisionAct.mechanic.duels.length, 1);
    assert.equal(decisionAct.mechanic.duels[0]?.id, "truman-article-duel-freedom");
    // FULL permission assessment must stay hidden at ENDING!
    assert.equal(
      decisionAct.mechanic.permissions.some((a) => a.id === "truman-perm-voyeur"),
      false,
    );
    assert.equal(decisionAct.mechanic.permissions.length, 5);
  }

  const battleAct = ending.visibleActs[4]!;
  assert.equal(isBattleArenaMechanic(battleAct.mechanic), true);
  if (isBattleArenaMechanic(battleAct.mechanic)) {
    assert.ok(battleAct.mechanic.comparison);
    assert.equal(battleAct.mechanic.comparison.sides.length, 3);
    assert.equal(battleAct.mechanic.comparison.sources.length, 4);
    assert.ok(battleAct.mechanic.comparison.limitation.length > 0);
    assert.deepEqual(battleAct.mechanic.defaultPair, ["truman", "havel"]);
    assert.equal(battleAct.mechanic.analogyBoundaries.length, 3);
  }

  const endingPayload = JSON.stringify(ending);
  assert.equal(endingPayload.includes("truman-ev-guards"), false);
  assert.equal(endingPayload.includes("truman-perm-voyeur"), false);

  // 4. FULL -> unlocks 06 / SYNTHESIS (moral-synthesis), including viewer mirror permission and guards evidence.
  const full = projectFilmInvestigation(
    pkg,
    "FULL",
    trumanProjectionOptions({ requestedActSlug: "synthesis" }),
  );
  assert.ok(full);
  assert.equal(full.visibleActs.length, 6);
  assert.equal(full.lockedActs.length, 0);
  assert.equal(full.activeActSlug, "synthesis");

  const synthesisAct = full.visibleActs[5]!;
  assert.equal(isMoralSynthesisMechanic(synthesisAct.mechanic), true);
  if (isMoralSynthesisMechanic(synthesisAct.mechanic)) {
    assert.ok(synthesisAct.mechanic.moralAnalysis);
    assert.ok(synthesisAct.mechanic.biblicalSynthesis);
    assert.deepEqual(synthesisAct.mechanic.biblicalSynthesis.scriptureRefs, ["Бытие 1:26–27", "Псалом 138:1–12", "Марк 10:35–45"]);
    assert.ok(synthesisAct.mechanic.finalSynthesis);
    assert.equal(synthesisAct.mechanic.finalSynthesis.facets.length, 6);
    assert.equal(
      synthesisAct.mechanic.viewerPermissions.some((a) => a.id === "truman-perm-voyeur"),
      true,
    );
    assert.equal(synthesisAct.mechanic.theologicalGuardrails.length, 3);
  }
});

test("server projection strips stills cleanly when stills are disabled (Decision #43)", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const projected = projectFilmInvestigation(pkg, "FULL", trumanProjectionOptions({ stills: false }));
  assert.ok(projected);
  assert.equal(projected.stillsEnabled, false);

  const allStillVisuals = projected.visibleActs.flatMap((act) =>
    act.visuals.filter((v) => v.kind === "timeline-still"),
  );
  assert.ok(allStillVisuals.length >= 10);
  for (const visual of allStillVisuals) {
    assert.equal(visual.available, false);
    if (!visual.available) {
      assert.equal(visual.withheldReason, "stills-disabled");
    }
  }

  const serialized = JSON.stringify(projected);
  assert.equal(serialized.includes("truman-light-210.jpg"), false);
  assert.equal(serialized.includes("truman-light-210.avif"), false);
  assert.equal(serialized.includes("14cbc377b9a506e47cdf023fba2ae648fe50b171070db6d7c0751e7b10bc96e6"), false);
});

test("direct URL requests to locked and unknown acts behave safely without leaking protected content", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");

  // Direct link to ENDING battle act while on NONE must stay fail-closed and leak zero strings.
  const lockedView = projectFilmInvestigation(
    pkg,
    "NONE",
    trumanProjectionOptions({ requestedActSlug: "battle", stills: false }),
  );
  assert.ok(lockedView);
  assert.equal(lockedView.visibleActs.length, 1);
  assert.equal(lockedView.lockedActs.length, 5);
  assert.equal(lockedView.requestedActStatus, "locked");
  assert.equal(lockedView.activeActSlug, "sirius");
  assert.equal(lockedView.lockedRequest?.slug, "battle");
  assert.equal(lockedView.lockedRequest?.requiredSpoilerLevel, "ENDING");
  assert.equal(
    lockedView.lockedRequest?.unlockHref,
    "/films/the-truman-show/dive?act=battle&spoilers=ending",
  );
  assert.equal(JSON.stringify(lockedView).includes("truman-comparison"), false);
  assert.equal(JSON.stringify(lockedView).includes("Гавел"), false);

  // Unknown act slug falls back cleanly without breaking navigation.
  const unknownView = projectFilmInvestigation(pkg, "NONE", {
    requestedActSlug: "nonexistent-act",
  });
  assert.ok(unknownView);
  assert.equal(unknownView.requestedActStatus, "unknown");
  assert.equal(unknownView.activeActSlug, "sirius");

  // Once the reader consents to ENDING, `?act=battle` becomes active.
  const unlockedView = projectFilmInvestigation(
    pkg,
    "ENDING",
    trumanProjectionOptions({ requestedActSlug: "battle", stills: false }),
  );
  assert.ok(unlockedView);
  assert.equal(unlockedView.requestedActStatus, "active");
  assert.equal(unlockedView.activeActSlug, "battle");
  assert.equal(unlockedView.lockedRequest, undefined);
});

test("investigation integrity validator fails closed on Wave 1 & Wave 2 contract violations", () => {
  const broken = structuredClone(theTrumanShowCanonicalPackage);
  assert.ok(broken.investigation);
  const sirius = broken.investigation.acts[0]!;

  // 1. Spoiler leaks in evidence, scene, module, production context and measurement span.
  sirius.evidenceIds.push("truman-ev-exit");
  sirius.sceneIds.push("truman-sc-final-act");
  sirius.moduleIds?.push("truman-mod-decision");
  sirius.measurementRefs?.push({
    ref: { table: "silence", id: "silence-01" },
    label: "Слишком ранняя пауза",
    interpretiveNote: "Проверка пересечения ENDING-сцен.",
  });
  sirius.productionContext?.push({
    claimId: "claim-oscars-win-myth",
    spoilerLevel: "NONE",
    contextNote: "Недопустимая опора на неподтверждённый миф.",
  });
  if (sirius.mechanic.kind === "evidence-triangulation") {
    const thoughtChannel = sirius.mechanic.channels.find((c) => c.isThoughtExperiment);
    assert.ok(thoughtChannel);
    thoughtChannel.evidenceIds = ["truman-ev-light"];
  }
  sirius.subtitle = "Утром в 03:30 обнаруживается 1019 переходов.";

  // 2. Wave 2 craft-telemetry: ENDING craft observation inside MINOR act.
  const craftAct = broken.investigation.acts[1]!;
  if (craftAct.mechanic.kind === "craft-telemetry") {
    craftAct.mechanic.craftObservationIds.push("truman-craft-ending");
  }

  // 3. Wave 2 relationship-observatory: non-duel block referenced as a duel.
  const bondsAct = broken.investigation.acts[2]!;
  if (bondsAct.mechanic.kind === "relationship-observatory") {
    bondsAct.mechanic.duelRefs?.push({
      articleSectionId: "truman-article-bonds",
      blockId: "truman-article-bonds-1",
    });
  }

  // 4. Wave 2 decision-fog: unknown DecisionModule factId.
  const decisionAct = broken.investigation.acts[3]!;
  if (decisionAct.mechanic.kind === "decision-fog") {
    decisionAct.mechanic.knowledgeLayers[0]!.factIds.push("truman-fact-nonexistent");
  }

  // 5. Wave 2 battle-arena: identical defaultPair sides.
  const battleAct = broken.investigation.acts[4]!;
  if (battleAct.mechanic.kind === "battle-arena") {
    battleAct.mechanic.defaultPair = ["truman", "truman"];
  }

  // 6. Wave 2 moral-synthesis: unlisted scriptureRef + unallowed clock reading in prose.
  const synthesisAct = broken.investigation.acts[5]!;
  if (synthesisAct.mechanic.kind === "moral-synthesis") {
    synthesisAct.mechanic.theologicalGuardrails[0]!.scriptureRefs.push("Откровение 99:99");
    synthesisAct.mechanic.theologicalGuardrails[1]!.correction += " См. сцену в 12:34.";
  }

  const errors = validateFilmPackage(broken, trumanValidationOptions()).join("\n");
  assert.match(errors, /evidence "truman-ev-exit" spoiler level "ENDING" exceeds act level "NONE"/);
  assert.match(errors, /scene "truman-sc-final-act" spoiler level "ENDING" exceeds act level "NONE"/);
  assert.match(errors, /module "truman-mod-decision" spoiler level "ENDING" exceeds act level "NONE"/);
  assert.match(errors, /measurement span intersects scene "truman-sc-cue-the-storm" \(ENDING\) exceeding act level "NONE"/);
  assert.match(errors, /UNVERIFIED production claim "claim-oscars-win-myth"/);
  assert.match(errors, /thought-experiment channel must not cite film evidence/);
  assert.match(errors, /prose contains clock reading "03:30"/);
  assert.match(errors, /prose embeds measured value "1019"/);
  assert.match(errors, /craft observation "truman-craft-ending" \(ENDING\) exceeds act level "MINOR"/);
  assert.match(errors, /block "truman-article-bonds-1" must have kind "duel"/);
  assert.match(errors, /unknown DecisionModule factId "truman-fact-nonexistent"/);
  assert.match(errors, /defaultPair must select two distinct sides/);
  assert.match(errors, /scriptureRef "Откровение 99:99" is not listed/);
  assert.match(errors, /prose contains clock reading "12:34"/);

  // 7. Rejects a non-generated visual passed off as an illustration.
  const fakeIllu = structuredClone(theTrumanShowCanonicalPackage);
  const fakeIlluErrors = validateFilmPackage(fakeIllu, {
    ...trumanValidationOptions(),
    resolveIllustration: () => ({ alt: "frame", sourceKind: "film-still", role: "still" }),
  }).join("\n");
  assert.match(fakeIlluErrors, /is not an original generated illustration/);

  // 8. Rejects non-monotone act spoiler levels.
  const nonMonotone = structuredClone(theTrumanShowCanonicalPackage);
  nonMonotone.investigation!.acts[0]!.spoilerLevel = "MINOR";
  nonMonotone.investigation!.acts[1]!.spoilerLevel = "NONE";
  const nonMonotoneErrors = validateFilmPackage(nonMonotone, trumanValidationOptions()).join("\n");
  assert.match(nonMonotoneErrors, /spoiler level "NONE" may not drop below previous act level "MINOR"/);
});

test("local research state keeps Wave 1 backward compatibility, persists Wave 2 fields and respects spoiler downgrade", () => {
  const storage = createMemoryStorage();
  const slug = "the-truman-show";
  const now = "2026-11-28T12:00:00.000Z";

  // Backward compatibility: a Wave 1 payload without Wave 2 fields parses cleanly.
  const legacyWave1Payload = JSON.stringify({
    schemaVersion: 1,
    filmSlug: slug,
    lastActSlug: "sirius",
    acts: {
      "truman-act-sirius": {
        actId: "truman-act-sirius",
        actSlug: "sirius",
        recordedSpoilerLevel: "NONE",
        initialHypothesisId: "ordinary-accident",
        exploredChannelIds: ["channel-object"],
        inspectedLensKeys: ["craft"],
        classifiedCards: { "card-sirius-label": "OBSERVATION" },
        inspectedEvidenceIds: ["truman-ev-light"],
        personalNote: "Локальная заметка Wave 1",
        updatedAt: now,
      },
    },
    updatedAt: now,
  });
  const parsedLegacy = parseInvestigationState(legacyWave1Payload, slug, now);
  assert.equal(parsedLegacy.recoveredFromError, false);
  assert.equal(parsedLegacy.state.acts["truman-act-sirius"]?.personalNote, "Локальная заметка Wave 1");

  // Wave 2 progressive interactions across spoiler tiers.
  let state = parsedLegacy.state;
  state = upsertActProgress(
    state,
    {
      actId: "truman-act-craft-fear",
      actSlug: "craft-fear",
      recordedSpoilerLevel: "MINOR",
      setFactorState: { factorId: "factor-water-fear", stateId: "fear-weakened" },
    },
    "2026-11-28T12:04:00.000Z",
  );
  state = upsertActProgress(
    state,
    {
      actId: "truman-act-bonds",
      actSlug: "bonds",
      recordedSpoilerLevel: "MAJOR",
      addInspectedRelationshipId: "truman-mod-relationship",
      personalNote: "Секретная заметка уровня MAJOR о кухне",
    },
    "2026-11-28T12:08:00.000Z",
  );
  state = upsertActProgress(
    state,
    {
      actId: "truman-act-decision-fog",
      actSlug: "decision-fog",
      recordedSpoilerLevel: "ENDING",
      addRevealedFogLayerId: "fog-hero-perspective",
      selectedDecisionOptionId: "truman-opt-exit",
    },
    "2026-11-28T12:12:00.000Z",
  );
  state = upsertActProgress(
    state,
    {
      actId: "truman-act-battle",
      actSlug: "battle",
      recordedSpoilerLevel: "ENDING",
      comparedBattlePair: ["havel", "christof"],
    },
    "2026-11-28T12:14:00.000Z",
  );
  state = upsertActProgress(
    state,
    {
      actId: "truman-act-synthesis",
      actSlug: "synthesis",
      recordedSpoilerLevel: "FULL",
      addInspectedFacetKey: "MORAL_CLARITY",
      personalNote: "Секретная заметка уровня FULL об охранниках",
      markCompleted: true,
    },
    "2026-11-28T12:16:00.000Z",
  );

  assert.equal(saveInvestigationState(storage, state).ok, true);
  assert.ok(investigationStorageKey(slug) in storage.dump());

  const reloaded = loadInvestigationState(storage, slug, now);
  assert.equal(reloaded.recoveredFromError, false);
  assert.equal(
    reloaded.state.acts["truman-act-craft-fear"]?.exploredFactorStates?.["factor-water-fear"],
    "fear-weakened",
  );
  assert.deepEqual(reloaded.state.acts["truman-act-battle"]?.comparedBattlePair, ["havel", "christof"]);
  assert.deepEqual(reloaded.state.acts["truman-act-synthesis"]?.inspectedFacetKeys, ["MORAL_CLARITY"]);

  // Sanitization rejects degenerate identical battle pair.
  const degenerateState = upsertActProgress(
    createEmptyInvestigationState(slug, now),
    {
      actId: "truman-act-battle",
      actSlug: "battle",
      recordedSpoilerLevel: "ENDING",
      comparedBattlePair: ["truman", "truman"],
    },
    now,
  );
  assert.equal(degenerateState.acts["truman-act-battle"]?.comparedBattlePair, undefined);

  // Navigating Back / lowering spoiler level to NONE hides all higher-tier notes without deleting them.
  const projectedNone = projectSessionStateForSpoilerLevel(reloaded.state, "NONE", [
    { id: "truman-act-sirius", slug: "sirius" },
  ]);
  assert.equal(Object.keys(projectedNone.visibleActs).length, 1);
  assert.equal(projectedNone.hiddenHigherLevelActCount, 5);
  assert.equal(projectedNone.lastVisibleActSlug, undefined);
  assert.equal(JSON.stringify(projectedNone).includes("Секретная заметка уровня MAJOR"), false);
  assert.equal(JSON.stringify(projectedNone).includes("Секретная заметка уровня FULL"), false);

  // Returning to FULL restores every saved act.
  const projectedFull = projectSessionStateForSpoilerLevel(
    reloaded.state,
    "FULL",
    theTrumanShowCanonicalPackage.investigation!.acts.map((a) => ({ id: a.id, slug: a.slug })),
  );
  assert.equal(Object.keys(projectedFull.visibleActs).length, 6);
  assert.equal(projectedFull.hiddenHigherLevelActCount, 0);
  assert.equal(projectedFull.lastVisibleActSlug, "synthesis");

  // Corrupt JSON, version mismatch, slug mismatch and throwing storage fail safely.
  assert.equal(parseInvestigationState("{broken json", slug, now).reason, "invalid-json");
  assert.equal(
    parseInvestigationState(JSON.stringify({ schemaVersion: 99, filmSlug: slug, acts: {} }), slug, now).reason,
    "unsupported-version",
  );
  assert.equal(
    parseInvestigationState(JSON.stringify({ schemaVersion: 1, filmSlug: "other-film", acts: {} }), slug, now).reason,
    "slug-mismatch",
  );
  const throwingStorage: StorageLike = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: () => {
      throw new Error("denied");
    },
  };
  assert.equal(saveInvestigationState(throwingStorage, state).ok, false);
  assert.equal(loadInvestigationState(throwingStorage, slug, now).recoveredFromError, true);

  // Explicit reset of one act and full storage clear.
  const afterReset = resetActProgress(reloaded.state, "truman-act-synthesis", now);
  assert.equal(afterReset.acts["truman-act-synthesis"], undefined);
  assert.ok(afterReset.acts["truman-act-sirius"]);
  assert.equal(clearInvestigationState(storage, slug).ok, true);
  assert.equal(Object.keys(storage.dump()).length, 0);

  // URL helper keeps only act & spoilers, deduplicates query params and never serializes notes.
  assert.equal(
    withInvestigationQuery("/films/the-truman-show/dive?spoilers=full&act=old#top", "NONE", "sirius"),
    "/films/the-truman-show/dive?act=sirius#top",
  );
  assert.equal(
    withInvestigationQuery("/films/the-truman-show/dive?spoilers=minor", "ENDING", "battle"),
    "/films/the-truman-show/dive?act=battle&spoilers=ending",
  );
});

test("Wave 1 & Wave 2 mechanics scale to Film 002 (the-fast-and-the-furious) with zero film-specific hardcoding", () => {
  const ff = structuredClone(theFastAndTheFuriousDraftPackage);
  const noneScenes = (ff.scenes ?? []).filter((scene) => scene.spoilerLevel === "NONE");
  const majorScenes = (ff.scenes ?? []).filter((scene) => scene.spoilerLevel === "MAJOR");
  const endingScenes = (ff.scenes ?? []).filter((scene) => scene.spoilerLevel === "ENDING");
  const noneEvidence = (ff.evidence ?? []).filter((record) => record.spoilerLevel === "NONE");
  const majorEvidence = (ff.evidence ?? []).filter((record) => record.spoilerLevel === "MAJOR");
  const endingEvidence = (ff.evidence ?? []).filter((record) => record.spoilerLevel === "ENDING");
  assert.ok(noneScenes.length >= 1 && majorScenes.length >= 1 && endingScenes.length >= 1);
  assert.ok(noneEvidence.length >= 2 && majorEvidence.length >= 1 && endingEvidence.length >= 1);

  ff.investigation = {
    schemaVersion: 1,
    id: "ff-investigation",
    title: "Исследование «Форсажа»: привлекательность риска и конфликт верности",
    lead: "Черновой исследовательский маршрут поверх вторичной базы источников до фиксации viewing master.",
    editorialStanceNote:
      "Все наблюдения носят предварительный характер до верификации по точному носителю.",
    acts: [
      {
        id: "ff-act-opening-heist",
        slug: "opening-heist",
        order: 1,
        code: "01 / HEIST",
        title: "Ночной перехват и работа киноформы",
        subtitle: "Как скорость и монтаж создают притягательность риска до моральной оценки",
        question: "Что в открывающей сцене относится к действию, а что — к тому, как форма подаёт риск?",
        spoilerLevel: "NONE",
        sceneIds: [noneScenes[0]!.id],
        evidenceIds: [noneEvidence[0]!.id, noneEvidence[1]!.id],
        moduleIds: ["ff-mod-story", "ff-mod-meaning"],
        hypotheses: [
          {
            id: "ff-h-thrill",
            label: "Форма усиливает притягательность риска",
            stanceSummary: "Динамика сцены работает на восхищение мастерством вождения.",
            whatItAssumes: "Отделяет визуальный драйв от одобрения кражи.",
            whatWouldChallengeIt: "Наличие прямых последствий для жертв перехвата.",
          },
          {
            id: "ff-h-genre",
            label: "Обычная жанровая экспозиция боевика",
            stanceSummary: "Сцена лишь задаёт ставки криминального мира.",
            whatItAssumes: "Зритель читает жанровую условность без отождествления.",
            whatWouldChallengeIt: "Повторение романтизации скорости в последующих эпизодах.",
          },
        ],
        counterpoints: [
          {
            id: "ff-cp-secondary",
            title: "Статус предварительной проверки",
            claim: "Все наблюдения Film 002 пока опираются на вторичные источники.",
            limit: "До фиксации viewing master и покадровой проверки выводы остаются рабочими гипотезами.",
            support: { evidenceIds: [noneEvidence[0]!.id] },
          },
        ],
        mechanic: {
          kind: "evidence-triangulation",
          prompt: "Отделите зафиксированное действие от жанрового эффекта и предварительной гипотезы.",
          sceneContextEvidenceIds: [noneEvidence[1]!.id],
          channels: [
            {
              id: "ff-ch-action",
              channel: "OBSERVATION",
              title: "Событие по источнику",
              summary: "Зафиксированное действие открывающего эпизода.",
              evidenceIds: [noneEvidence[0]!.id],
              verificationNote: "Черновая фиксация из вторичной базы до master lock.",
              depthReveal: {
                heading: "Факт эпизода и его оценка",
                layers: [
                  {
                    id: "ff-l1",
                    label: "Описанное действие",
                    claim: "Происходит ночной захват грузовика с техникой.",
                    statusNote: "Совпадает по вторичным источникам; требует верификации по мастеру.",
                    supportedByRecord: true,
                  },
                  {
                    id: "ff-l2",
                    label: "Интерпретация одобрения",
                    claim: "Фильм прямо одобряет преступление как норму.",
                    statusNote: "Изображение не равно одобрению; требуется проверка всей арки.",
                    supportedByRecord: false,
                  },
                ],
              },
            },
            {
              id: "ff-ch-context",
              channel: "REPORT",
              title: "Контекст расследования",
              summary: "Вводные сведения об участниках и целях.",
              evidenceIds: [noneEvidence[1]!.id],
              verificationNote: "Вторичный источник до блокировки издания.",
              depthReveal: {
                heading: "Роль и мотив",
                layers: [
                  {
                    id: "ff-l3",
                    label: "Предварительная фиксация",
                    claim: "Задана завязка скрытого расследования.",
                    statusNote: "Поддерживается записью исследовательского черновика.",
                    supportedByRecord: true,
                  },
                  {
                    id: "ff-l4",
                    label: "Непроверенная глубина",
                    claim: "Личные мотивы героя уже исчерпывающе ясны.",
                    statusNote: "Требует анализа последующих сцен выбора.",
                    supportedByRecord: false,
                  },
                ],
              },
            },
          ],
          classificationCards: [
            {
              id: "ff-c1",
              statement: "Открывающий эпизод описывает ночной перехват груза.",
              epistemicKind: "OBSERVATION",
              evidenceIds: [noneEvidence[0]!.id],
              rationale: "Базовая фабульная фиксация (в статусе DRAFT до master lock).",
              boundaryNote: "Не проверено покадрово по заблокированному носителю.",
            },
            {
              id: "ff-c2",
              statement: "Вторичные материалы описывают введение героя под прикрытием.",
              epistemicKind: "REPORT",
              evidenceIds: [noneEvidence[1]!.id],
              rationale: "Зафиксировано в реестре исследовательских ссылок.",
              boundaryNote: "Подлежит повторной проверке по exact master.",
            },
            {
              id: "ff-c3",
              statement: "Эстетика скорости сдвигает симпатию зрителя к нарушителям.",
              epistemicKind: "HYPOTHESIS",
              rationale: "Аналитическая гипотеза для проверки на модулях craft и permission.",
              boundaryNote: "Требует измерений и покадрового анализа.",
            },
          ],
          synthesisReflection: {
            heading: "Граница предварительного разбора Film 002",
            coreQuestion: "Где заканчивается изображение риска и начинается его романтизация?",
            epistemicTakeaways: [
              "Модель исследования работает без привязки к конкретному фильму.",
              "Статус SECONDARY_SOURCES честно удерживает предварительный характер выводов.",
            ],
            openTension: "Как меняется симпатия зрителя, когда цена риска становится видимой?",
          },
        },
      },
      {
        id: "ff-act-undercover-trust",
        slug: "undercover-trust",
        order: 2,
        code: "02 / TRUST",
        title: "Доверие под прикрытием",
        subtitle: "Обсерватория отношений Брайана и Дома на вторичных источниках",
        question: "Как двойная роль полицейского под прикрытием меняет природу доверия в команде?",
        spoilerLevel: "MAJOR",
        sceneIds: [majorScenes[0]!.id],
        evidenceIds: [majorEvidence[0]!.id],
        moduleIds: ["ff-mod-relationship", "ff-mod-characters"],
        hypotheses: [
          {
            id: "ff-h-duty",
            label: "Долг выше личной привязанности",
            stanceSummary: "Прикрытие неизбежно создаёт конфликт, который не отменяет закона.",
            whatItAssumes: "Служебная обязанность остаётся первичной нормой.",
            whatWouldChallengeIt: "Растущая личная близость и несоразмерность силовых решений.",
          },
          {
            id: "ff-h-loyalty",
            label: "Община «семьи» замещает институциональный долг",
            stanceSummary: "Эмоциональное принятие в круге Дома перевешивает формальную службу.",
            whatItAssumes: "Личная верность воспринимается героем как более подлинная опора.",
            whatWouldChallengeIt: "Уголовная цена действий «семьи» для посторонних людей.",
          },
        ],
        counterpoints: [
          {
            id: "ff-cp-rel-draft",
            title: "Черновой статус анализа отношений",
            claim: "Сдвиги «До → После» в связке Брайана и Дома пока зафиксированы по вторичным источникам.",
            limit: "Требуется верификация диалогов и пауз после фиксации носителя.",
            support: { evidenceIds: [majorEvidence[0]!.id] },
          },
        ],
        mechanic: {
          kind: "relationship-observatory",
          prompt: "Изучите эволюцию доверия между Брайаном и Домом на уровне MAJOR.",
          relationshipModuleIds: ["ff-mod-relationship"],
          characterIds: ["ff-ch-dom", "ff-ch-brian"],
          perspectiveLensPrompt:
            "Сравните, что в этой связи видит подозреваемый и что знает агент под прикрытием.",
          synthesisReflection: {
            heading: "Конфликт лояльности",
            coreQuestion: "Можно ли построить честную дружбу внутри операции под прикрытием?",
            epistemicTakeaways: [
              "Механика relationship-observatory работает на любом FilmPackage с RelationshipModule.",
              "Спойлерная проекция скрывает ENDING-события на уровне MAJOR автоматически.",
            ],
            openTension: "Какой выбор остаётся у Брайана, когда прикрытие раскрыто?",
          },
        },
      },
      {
        id: "ff-act-keys-choice",
        slug: "keys-choice",
        order: 3,
        code: "03 / KEYS",
        title: "Арестовать или отдать ключи",
        subtitle: "Камера решений и Narrative Permission финала Film 002",
        question: "На какие факты и давления опирается финальный жест с ключами?",
        spoilerLevel: "ENDING",
        sceneIds: [endingScenes[0]!.id],
        evidenceIds: [endingEvidence[0]!.id],
        moduleIds: ["ff-mod-decision", "ff-mod-autopsy", "ff-mod-permission"],
        hypotheses: [
          {
            id: "ff-h-mercy",
            label: "Личный долг дружбы перевесил букву закона",
            stanceSummary: "Жест с ключами закрывает личный долг, но ломает правовую ответственность.",
            whatItAssumes: "Конфликт не имеет безболезненного выхода.",
            whatWouldChallengeIt: "Последствия освобождения участника вооружённых ограблений.",
          },
          {
            id: "ff-h-compromise",
            label: "Нравственный компромисс, поданный как благородство",
            stanceSummary: "Киноформа романтизирует нарушение долга как жест верности.",
            whatItAssumes: "Необходимо различать сочувствие герою и одобрение поступка.",
            whatWouldChallengeIt: "Цена, которую Брайан платит потерей карьеры.",
          },
        ],
        counterpoints: [
          {
            id: "ff-cp-keys-permission",
            title: "Изображение ≠ одобрение в финале",
            claim: "Фильм вызывает сочувствие к жесту Брайана, не решая правовую дилемму.",
            limit: "Оценка финала остаётся открытой до проверки по exact master.",
            support: { evidenceIds: [endingEvidence[0]!.id] },
          },
        ],
        mechanic: {
          kind: "decision-fog",
          prompt: "Сопоставьте знания Брайана и Дома, камеру решений и модуль Narrative Permission.",
          decisionModuleId: "ff-mod-decision",
          autopsyModuleId: "ff-mod-autopsy",
          permissionModuleId: "ff-mod-permission",
          knowledgeLayers: [
            {
              id: "ff-fog-brian",
              perspective: "HERO",
              label: "Горизонт Брайана на переезде",
              summary: "Брайан знает о приближении полиции и личном долге перед Домом.",
              factIds: ["ff-fact-guilt", "ff-fact-cop"],
              evidenceIds: [endingEvidence[0]!.id],
              blindSpotNote: "Не знает долгосрочной цены освобождения подозреваемого.",
            },
            {
              id: "ff-fog-viewer",
              perspective: "VIEWER",
              label: "Горизонт зрителя",
              summary: "Зритель видит эмоциональное притяжение братства и одновременно тяжесть преступлений.",
              factIds: ["ff-fact-trust", "ff-fact-mia"],
              evidenceIds: [endingEvidence[0]!.id],
              blindSpotNote: "Риск принять романтику скорости за нравственную правоту.",
            },
          ],
          synthesisReflection: {
            heading: "Масштабируемость Decision Fog на Film 002",
            coreQuestion: "Как меняется оценка жеста с ключами, когда отделяешь симпатию от одобрения?",
            epistemicTakeaways: [
              "Все модули (decision, autopsy, permission) проецируются через единый движок.",
              "Ноль хардкода «Шоу Трумана» в ядре валидации и проекции.",
            ],
            openTension: "Где проходит граница между верностью другу и ответственностью перед законом?",
          },
        },
      },
    ],
  };

  assert.deepEqual(validateFilmPackage(ff), []);

  const noneView = projectFilmInvestigation(ff, "NONE");
  assert.ok(noneView);
  assert.equal(noneView.visibleActs.length, 1);
  assert.equal(noneView.lockedActs.length, 2);
  assert.equal(noneView.contextNavigation.makingHref, undefined);

  const majorView = projectFilmInvestigation(ff, "MAJOR", { requestedActSlug: "undercover-trust" });
  assert.ok(majorView);
  assert.equal(majorView.visibleActs.length, 2);
  const relAct = majorView.visibleActs[1]!;
  assert.equal(isRelationshipObservatoryMechanic(relAct.mechanic), true);
  if (isRelationshipObservatoryMechanic(relAct.mechanic)) {
    assert.equal(relAct.mechanic.relationships.length, 1);
    assert.equal(relAct.mechanic.characters.length, 2);
  }

  const endingView = projectFilmInvestigation(ff, "ENDING", { requestedActSlug: "keys-choice" });
  assert.ok(endingView);
  assert.equal(endingView.visibleActs.length, 3);
  const decAct = endingView.visibleActs[2]!;
  assert.equal(isDecisionFogMechanic(decAct.mechanic), true);
  if (isDecisionFogMechanic(decAct.mechanic)) {
    assert.ok(decAct.mechanic.decision);
    assert.ok(decAct.mechanic.autopsy);
    assert.ok(decAct.mechanic.permissions.length > 0);
  }
});

test("Wave 3: Truman Acts 01-04 each project six bounded scene lens readings without spoiler leakage", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const fullView = projectFilmInvestigation(pkg, "FULL", trumanProjectionOptions());
  if (!fullView) assert.fail("Expected full Truman investigation projection");

  const expectedLensScenes: Array<{ actSlug: string; sceneId: string; level: "NONE" | "MINOR" | "MAJOR" | "ENDING" }> = [
    { actSlug: "sirius", sceneId: "truman-sc-day-10909", level: "NONE" },
    { actSlug: "craft-fear", sceneId: "truman-sc-paranoia", level: "MINOR" },
    { actSlug: "bonds", sceneId: "truman-sc-mococoa", level: "MAJOR" },
    { actSlug: "decision-fog", sceneId: "truman-sc-final-act", level: "ENDING" },
  ];

  for (const target of expectedLensScenes) {
    const sceneEvidenceIds = new Set(
      (pkg.evidence ?? []).filter((e) => e.sceneId === target.sceneId).map((e) => e.id),
    );
    const foundAct: ProjectedInvestigationAct | undefined = fullView.visibleActs.find(
      (item) => item.slug === target.actSlug,
    );
    if (!foundAct) {
      throw new Error(`Missing act ${target.actSlug}`);
    }
    assert.equal(foundAct.lensReadings.length, 6);
    assert.equal(new Set(foundAct.lensReadings.map((reading) => reading.lens)).size, 6);
    assert.ok(
      foundAct.lensReadings.every(
        (reading) =>
          reading.evidence.length > 0 && reading.evidence.every((ev) => sceneEvidenceIds.has(ev.id)),
      ),
    );

    // Every lens reading must be available as soon as its act unlocks (no silent EMPTY at act tier).
    const atActTier = projectFilmInvestigation(pkg, target.level, {
      ...trumanProjectionOptions(),
      requestedActSlug: target.actSlug,
    });
    if (!atActTier) assert.fail(`Expected projection at ${target.level}`);
    const unlockedAct: ProjectedInvestigationAct | undefined = atActTier.visibleActs.find(
      (a) => a.slug === target.actSlug,
    );
    assert.equal(unlockedAct?.lensReadings.length, 6);
  }

  // On NONE, none of the later lens scenes (paranoia/mococoa/final-act) leak into serialized JSON.
  const noneJson = JSON.stringify(projectFilmInvestigation(pkg, "NONE", trumanProjectionOptions()));
  assert.equal(noneJson.includes("truman-sc-paranoia"), false);
  assert.equal(noneJson.includes("truman-sc-mococoa"), false);
  assert.equal(noneJson.includes("truman-sc-final-act"), false);
  assert.equal(noneJson.includes("truman-ev-guards"), false);
});

test("Wave 3: investigation-registry provides zero-hardcode route projection and enforces preview visibility on Film 002", () => {
  // Production static params only include published films.
  assert.deepEqual(listInvestigatableFilmSlugs(), ["the-truman-show"]);
  assert.deepEqual(listInvestigatableFilmSlugs({ includePreview: false }), ["the-truman-show"]);
  assert.deepEqual(listInvestigatableFilmSlugs({ includePreview: true }), [
    "the-truman-show",
    "the-fast-and-the-furious",
  ]);

  // Truman route facade automatically attaches master measurements, dossier and illustrations.
  const trumanMinor = projectFilmInvestigationForSlug("the-truman-show", "MINOR", {
    requestedActSlug: "craft-fear",
    stills: false,
  });
  assert.ok(trumanMinor);
  assert.equal(trumanMinor.activeActSlug, "craft-fear");
  const siriusAct = trumanMinor.visibleActs.find((act) => act.slug === "sirius");
  const craftAct = trumanMinor.visibleActs.find((act) => act.slug === "craft-fear");
  assert.ok(siriusAct);
  assert.ok(craftAct);
  assert.ok(craftAct.measurements.length >= 2);
  assert.ok(craftAct.productionContext.length > 0);
  assert.ok(siriusAct.visuals.some((visual) => visual.kind === "illustration"));

  // Film 002 is strictly hidden when preview is off (fail-closed).
  assert.equal(projectFilmInvestigationForSlug("the-fast-and-the-furious", "FULL"), null);
  assert.equal(
    projectFilmInvestigationForSlug("the-fast-and-the-furious", "NONE", { includePreview: false }),
    null,
  );
  assert.equal(projectFilmInvestigationEntryForSlug("the-fast-and-the-furious", "NONE"), null);

  // Film 002 runs natively in preview mode across all 4 authored mechanics with strict spoiler gating.
  const ffNone = projectFilmInvestigationForSlug("the-fast-and-the-furious", "NONE", {
    includePreview: true,
  });
  assert.ok(ffNone);
  assert.equal(ffNone.totalActCount, 4);
  assert.equal(ffNone.visibleActs.length, 1);
  assert.equal(ffNone.lockedActs.length, 3);
  assert.equal(isEvidenceTriangulationMechanic(ffNone.visibleActs[0]!.mechanic), true);
  assert.equal(JSON.stringify(ffNone).includes("Ключи от Supra"), false);
  assert.equal(JSON.stringify(ffNone).includes("Кому решать, что делать с виновным?"), false);

  const ffFull = projectFilmInvestigationForSlug("the-fast-and-the-furious", "FULL", {
    includePreview: true,
    requestedActSlug: "table",
  });
  assert.ok(ffFull);
  assert.equal(ffFull.visibleActs.length, 4);
  assert.equal(ffFull.activeActSlug, "table");
  assert.equal(isRelationshipObservatoryMechanic(ffFull.visibleActs[1]!.mechanic), true);
  assert.equal(isDecisionFogMechanic(ffFull.visibleActs[2]!.mechanic), true);
  const finish = ffFull.visibleActs[3]!.mechanic;
  assert.equal(isMoralSynthesisMechanic(finish), true);
  if (isMoralSynthesisMechanic(finish)) {
    assert.deepEqual(finish.biblicalSynthesis?.scriptureRefs, ["Римлянам 12:17–21", "Римлянам 13:1–4"]);
  }
});

test("Film 002 keeps later events out of earlier summaries, evidence and DIVE prose", () => {
  const pkg = theFastAndTheFuriousDraftPackage;
  for (const level of SPOILER_LEVELS) {
    const investigation = projectFilmInvestigation(pkg, level);
    assert.ok(investigation);
    const modules = projectFilmModules(pkg.modules, level);
    const evidence = filterBySpoilerLevel(pkg.evidence ?? [], level);
    const scenes = filterBySpoilerLevel(pkg.scenes ?? [], level);
    const payload = JSON.stringify({ film: pkg.film, investigation, modules, evidence, scenes });

    if (level === "NONE" || level === "MINOR") {
      assert.doesNotMatch(payload, /ff-ev-(?:father|quarter|racewars|reveal)|гаечн|после тюрьмы/i);
      assert.doesNotMatch(payload, /ставка Джесси|как у Джесси|десять секунд, когда я свободен/i);
    }
    if (level === "ENDING" || level === "FULL") {
      assert.match(payload, /ff-rel-keys/);
      assert.match(payload, /ff-ev-jesse/);
      continue;
    }

    // Locked act slugs are navigation metadata. Prose must not describe
    // the final choice, the shooting or the outcome of the pursuit.
    assert.doesNotMatch(payload, /ff-(?:ev|sc)-(?:keys|jesse|chase|racetwins)|ff-rel-keys|03 \/ KEYS/);
    assert.doesNotMatch(payload, /ключ(?:ами|ей|и)(?![а-яё])|отпущение виновного|нарушивший закон ради друга/i);
    assert.doesNotMatch(payload, /гибел[ьи] Джесси|смерть Джесси|Джесси (?:погиб|мёртв)|убивает младшего/i);
    assert.doesNotMatch(payload, /по двору Торетто|телом Трана/i);

    if (level === "MAJOR") {
      const relation = modules.find((m) => m.id === "ff-mod-relationship");
      assert.ok(relation && relation.kind === "relationship");
      assert.deepEqual(
        relation.events.map((event) => event.id),
        ["ff-rel-entry", "ff-rel-rescue", "ff-rel-garage", "ff-rel-reveal"],
      );
    }
  }
});

test("Wave 3: projectFilmInvestigationEntry builds spoiler-safe bidirectional article sectionAnchors and localized spoiler labels", () => {
  for (const level of SPOILER_LEVELS) {
    assert.ok(INVESTIGATION_SPOILER_LABELS_RU[level].trim().length > 0);
    assert.notEqual(INVESTIGATION_SPOILER_LABELS_RU[level], level);
  }

  const noneEntry = projectFilmInvestigationEntryForSlug("the-truman-show", "NONE");
  assert.ok(noneEntry);
  assert.equal(noneEntry.totalActCount, 6);
  assert.equal(noneEntry.unlockedActCount, 1);
  assert.equal(noneEntry.lockedActCount, 5);
  assert.equal(noneEntry.firstVisibleAct?.slug, "sirius");
  assert.equal(noneEntry.nextLockedAct?.code, "02 / FORM & FEAR");
  assert.equal(noneEntry.nextLockedAct?.requiredSpoilerLevel, "MINOR");
  assert.equal(noneEntry.entryHref, "/films/the-truman-show/dive?act=sirius");

  // On NONE, sectionAnchors only contain NONE-visible article sections (never MAJOR/ENDING/FULL sections).
  const noneAnchorKeys = Object.keys(noneEntry.sectionAnchors);
  assert.ok(noneAnchorKeys.includes("truman-article-method"));
  assert.equal(noneAnchorKeys.includes("truman-article-bonds"), false);
  assert.equal(noneAnchorKeys.includes("truman-article-decision"), false);
  assert.equal(noneAnchorKeys.includes("truman-article-biblical"), false);
  assert.equal(JSON.stringify(noneEntry).includes("Кристоф"), false);
  assert.equal(JSON.stringify(noneEntry).includes("EXIT"), false);

  // On FULL, sectionAnchors automatically expose jump links across the full 6-act arc.
  const fullEntry = projectFilmInvestigationEntry(theTrumanShowCanonicalPackage, "FULL");
  assert.ok(fullEntry);
  assert.equal(fullEntry.unlockedActCount, 6);
  assert.equal(fullEntry.lockedActCount, 0);
  assert.equal(fullEntry.nextLockedAct, undefined);
  assert.ok(fullEntry.sectionAnchors["truman-article-bonds"]?.some((a) => a.actSlug === "bonds"));
  assert.ok(fullEntry.sectionAnchors["truman-article-decision"]?.some((a) => a.actSlug === "decision-fog"));
  assert.ok(fullEntry.sectionAnchors["truman-article-biblical"]?.some((a) => a.actSlug === "synthesis"));
  for (const anchors of Object.values(fullEntry.sectionAnchors)) {
    for (const anchor of anchors) {
      assert.ok(anchor.href.includes("spoilers=full"));
      assert.ok(anchor.href.includes(`act=${anchor.actSlug}`));
    }
  }
});

