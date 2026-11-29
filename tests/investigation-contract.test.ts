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
  projectFilmInvestigation,
  withInvestigationQuery,
  type InvestigationAct,
} from "../src/lib/film-investigation";
import { productionClaimValidationMap } from "../src/lib/film-investigation-integrity";
import type { FilmPackage } from "../src/lib/film-package";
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

function buildTrumanWithSyntheticSecondAct(): FilmPackage {
  const clone = structuredClone(theTrumanShowCanonicalPackage);
  assert.ok(clone.investigation);
  const secondAct: InvestigationAct = {
    id: "truman-act-kitchen-test",
    slug: "kitchen-test",
    order: 2,
    code: "02 / KITCHEN",
    title: "СЕКРЕТНЫЙ ЗАГОЛОВОК КУХНИ ДЛЯ ТЕСТА УТЕЧКИ",
    subtitle: "СЕКРЕТНЫЙ ПОДЗАГОЛОВОК ПРОДАКТ-ПЛЕЙСМЕНТА",
    question: "СЕКРЕТНЫЙ ВОПРОС УРОВНЯ MAJOR О СЦЕНЕ НА КУХНЕ?",
    spoilerLevel: "MAJOR",
    sceneIds: ["truman-sc-mococoa"],
    evidenceIds: ["truman-ev-mococoa", "truman-ev-knife-tools"],
    moduleIds: ["truman-mod-relationship"],
    hypotheses: [
      {
        id: "h-role",
        label: "СЕКРЕТНАЯ ГИПОТЕЗА РОЛИ",
        stanceSummary: "Первая открытая рабочая версия сцены.",
        whatItAssumes: "Удерживает разделение роли и намерения.",
        whatWouldChallengeIt: "Сопоставление с предыдущими эпизодами брака.",
      },
      {
        id: "h-pressure",
        label: "СЕКРЕТНАЯ ГИПОТЕЗА ДАВЛЕНИЯ",
        stanceSummary: "Вторая открытая рабочая версия сцены.",
        whatItAssumes: "Рассматривает эскалацию давления с обеих сторон.",
        whatWouldChallengeIt: "Ограничение отдельного кадра для чтения мотива.",
      },
    ],
    counterpoints: [
      {
        id: "cp-kitchen",
        title: "Граница чтения намерения по кадру",
        claim: "Отдельный кадр показывает предметы в руках, но не доказывает мотив.",
        limit: "Для вывода о страхе или угрозе нужны соседние реплики и контекст сцены.",
        support: { evidenceIds: ["truman-ev-knife-tools"] },
      },
    ],
    mechanic: {
      kind: "evidence-triangulation",
      prompt: "Сопоставьте рекламную реплику и эскалацию на кухне.",
      sceneContextEvidenceIds: ["truman-ev-knife-tools"],
      channels: [
        {
          id: "ch-ad",
          channel: "REPORT",
          title: "Реплика в камеру",
          summary: "Контраст бытового диалога и рекламной интеграции.",
          evidenceIds: ["truman-ev-mococoa"],
          verificationNote: "Опора на проверенный кадр и субтитры.",
          depthReveal: {
            heading: "Два слоя реплики",
            layers: [
              {
                id: "l1",
                label: "Наблюдаемое",
                claim: "Мэрил произносит рекламный текст посреди спора.",
                statusNote: "Поддерживается записью сцены.",
                supportedByRecord: true,
              },
              {
                id: "l2",
                label: "Оценка мотива",
                claim: "Она делает это исключительно из цинизма.",
                statusNote: "Мотив нельзя вывести без учёта страха и контракта.",
                supportedByRecord: false,
              },
            ],
          },
        },
        {
          id: "ch-tools",
          channel: "OBSERVATION",
          title: "Кадр с инструментами",
          summary: "Что видно и чего не видно в одном кадре.",
          evidenceIds: ["truman-ev-knife-tools"],
          verificationNote: "Клиповый кадр фиксирует положение предметов, не намерение.",
          depthReveal: {
            heading: "Граница наблюдения",
            layers: [
              {
                id: "l3",
                label: "Наблюдаемое",
                claim: "Мэрил держит перед собой кухонные инструменты.",
                statusNote: "Зафиксировано на проверенном кадре.",
                supportedByRecord: true,
              },
              {
                id: "l4",
                label: "Вывод",
                claim: "Это однозначная попытка нападения.",
                statusNote: "По одному кадру намерение не устанавливается.",
                supportedByRecord: false,
              },
            ],
          },
        },
      ],
      classificationCards: [
        {
          id: "c1",
          statement: "Мэрил держит перед собой кухонные инструменты.",
          epistemicKind: "OBSERVATION",
          evidenceIds: ["truman-ev-knife-tools"],
          rationale: "Непосредственное наблюдение проверенного кадра.",
          boundaryNote: "Не устанавливает внутренний мотив.",
        },
        {
          id: "c2",
          statement: "Во время спора звучит рекламная реплика о напитке.",
          epistemicKind: "REPORT",
          evidenceIds: ["truman-ev-mococoa"],
          rationale: "Зафиксировано в контексте сцены.",
          boundaryNote: "Требует сопоставления с реакцией обоих участников.",
        },
        {
          id: "c3",
          statement: "Страх разоблачения ломает бытовую маску брака.",
          epistemicKind: "HYPOTHESIS",
          rationale: "Обобщающая интерпретация отношений.",
          boundaryNote: "Проверяется по всей линии брака.",
        },
      ],
      synthesisReflection: {
        heading: "Напряжение сцены на кухне",
        coreQuestion: "Где заканчивается роль и начинается личная ответственность?",
        epistemicTakeaways: [
          "Один кадр фиксирует жест, но не мотив.",
          "Оценка отношений требует учёта давления на обе стороны.",
        ],
        openTension: "Как разделить принуждение роли и добровольное участие?",
      },
    },
  };
  clone.investigation.acts.push(secondAct);
  return clone;
}

test("Film 001 SIRIUS reference act validates through the canonical registry and exposes all NONE layers", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  assert.ok(pkg.investigation);
  assert.equal(pkg.investigation.acts.length, 1);
  assert.equal(pkg.investigation.acts[0]?.slug, "sirius");

  const errors = validateFilmPackage(pkg, trumanValidationOptions());
  assert.deepEqual(errors, [], `unexpected validation errors:\n${errors.join("\n")}`);

  const projected = projectFilmInvestigation(pkg, "NONE", {
    stills: true,
    productionDossier: theTrumanShowProductionDossier,
    resolveMeasurementMetadata: trumanMeasurementMetadata,
    resolveMeasurementView: describeTrumanMeasurement,
    resolveIllustrationView: illustrationView,
  });
  assert.ok(projected);
  assert.equal(projected.filmSlug, "the-truman-show");
  assert.equal(projected.spoilerLevel, "NONE");
  assert.equal(projected.activeActSlug, "sirius");
  assert.equal(projected.requestedActStatus, "default");
  assert.equal(projected.visibleActs.length, 1);
  assert.equal(projected.lockedActs.length, 0);

  const sirius = projected.visibleActs[0]!;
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

test("server projection strips stills cleanly when stills are disabled (Decision #43)", () => {
  const pkg = requireFilmPackageBySlug("the-truman-show");
  const projected = projectFilmInvestigation(pkg, "NONE", {
    stills: false,
    productionDossier: theTrumanShowProductionDossier,
    resolveMeasurementMetadata: trumanMeasurementMetadata,
    resolveMeasurementView: describeTrumanMeasurement,
    resolveIllustrationView: illustrationView,
  });
  assert.ok(projected);
  assert.equal(projected.stillsEnabled, false);

  const stillVisual = projected.visibleActs[0]!.visuals.find((v) => v.kind === "timeline-still");
  assert.ok(stillVisual && stillVisual.kind === "timeline-still");
  assert.equal(stillVisual.available, false);
  if (!stillVisual.available) {
    assert.equal(stillVisual.withheldReason, "stills-disabled");
    assert.equal(stillVisual.evidenceId, "truman-ev-light");
    assert.equal(stillVisual.timecode, "00:03:30");
  }

  const serialized = JSON.stringify(projected);
  assert.equal(serialized.includes("truman-light-210.jpg"), false);
  assert.equal(serialized.includes("truman-light-210.avif"), false);
  assert.equal(serialized.includes("14cbc377b9a506e47cdf023fba2ae648fe50b171070db6d7c0751e7b10bc96e6"), false);
});

test("server projection excludes protected acts from client payload and handles direct links safely", () => {
  const multiAct = buildTrumanWithSyntheticSecondAct();
  assert.deepEqual(validateFilmPackage(multiAct, trumanValidationOptions()), []);

  // Direct link to a MAJOR act while on NONE must stay fail-closed and leak zero strings.
  const lockedView = projectFilmInvestigation(multiAct, "NONE", {
    requestedActSlug: "kitchen-test",
    stills: false,
    productionDossier: theTrumanShowProductionDossier,
    resolveMeasurementMetadata: trumanMeasurementMetadata,
    resolveMeasurementView: describeTrumanMeasurement,
    resolveIllustrationView: illustrationView,
  });
  assert.ok(lockedView);
  assert.equal(lockedView.totalActCount, 2);
  assert.equal(lockedView.visibleActs.length, 1);
  assert.equal(lockedView.lockedActs.length, 1);
  assert.equal(lockedView.requestedActStatus, "locked");
  assert.equal(lockedView.activeActSlug, "sirius");
  assert.equal(lockedView.lockedRequest?.slug, "kitchen-test");
  assert.equal(lockedView.lockedRequest?.requiredSpoilerLevel, "MAJOR");
  assert.equal(
    lockedView.lockedRequest?.unlockHref,
    "/films/the-truman-show/dive?act=kitchen-test&spoilers=major",
  );

  const payload = JSON.stringify(lockedView);
  assert.equal(payload.includes("СЕКРЕТНЫЙ ЗАГОЛОВОК"), false);
  assert.equal(payload.includes("СЕКРЕТНЫЙ ПОДЗАГОЛОВОК"), false);
  assert.equal(payload.includes("СЕКРЕТНЫЙ ВОПРОС"), false);
  assert.equal(payload.includes("СЕКРЕТНАЯ ГИПОТЕЗА"), false);
  assert.equal(payload.includes("truman-ev-mococoa"), false);
  assert.equal(payload.includes("truman-ev-knife-tools"), false);

  // Unknown act slug falls back cleanly without breaking navigation.
  const unknownView = projectFilmInvestigation(multiAct, "NONE", {
    requestedActSlug: "nonexistent-act",
  });
  assert.ok(unknownView);
  assert.equal(unknownView.requestedActStatus, "unknown");
  assert.equal(unknownView.activeActSlug, "sirius");

  // Once the reader consents to MAJOR, the requested act becomes active.
  const unlockedView = projectFilmInvestigation(multiAct, "MAJOR", {
    requestedActSlug: "kitchen-test",
    stills: false,
    productionDossier: theTrumanShowProductionDossier,
  });
  assert.ok(unlockedView);
  assert.equal(unlockedView.visibleActs.length, 2);
  assert.equal(unlockedView.lockedActs.length, 0);
  assert.equal(unlockedView.requestedActStatus, "active");
  assert.equal(unlockedView.activeActSlug, "kitchen-test");
  assert.equal(unlockedView.lockedRequest, undefined);
});

test("investigation integrity validator fails closed on spoiler leaks, unverified claims, fake illustrations and prose drift", () => {
  const broken = structuredClone(theTrumanShowCanonicalPackage);
  assert.ok(broken.investigation);
  const act = broken.investigation.acts[0]!;

  // 1. Spoiler leaks in evidence, scene, module, illustration, production context and measurement span.
  act.evidenceIds.push("truman-ev-exit");
  act.sceneIds.push("truman-sc-final-act");
  act.moduleIds?.push("truman-mod-decision");
  act.measurementRefs?.push({
    ref: { table: "silence", id: "silence-01" },
    label: "Слишком ранняя пауза",
    interpretiveNote: "Проверка пересечения ENDING-сцен.",
  });
  // 2. Unverified production claim and tertiary-only/missing resolver.
  act.productionContext?.push({
    claimId: "claim-oscars-win-myth",
    spoilerLevel: "NONE",
    contextNote: "Недопустимая опора на неподтверждённый миф.",
  });
  // 3. Thought experiment citing film evidence.
  const thoughtChannel = act.mechanic.channels.find((c) => c.isThoughtExperiment);
  assert.ok(thoughtChannel);
  thoughtChannel.evidenceIds = ["truman-ev-light"];
  // 4. Hand-typed timecode and measured figure in prose.
  act.subtitle = "Утром в 03:30 обнаруживается 1019 переходов.";

  const errors = validateFilmPackage(broken, trumanValidationOptions()).join("\n");
  assert.match(errors, /evidence "truman-ev-exit" spoiler level "ENDING" exceeds act level "NONE"/);
  assert.match(errors, /scene "truman-sc-final-act" spoiler level "ENDING" exceeds act level "NONE"/);
  assert.match(errors, /module "truman-mod-decision" spoiler level "ENDING" exceeds act level "NONE"/);
  assert.match(errors, /measurement span intersects scene "truman-sc-cue-the-storm" \(ENDING\) exceeding act level "NONE"/);
  assert.match(errors, /UNVERIFIED production claim "claim-oscars-win-myth"/);
  assert.match(errors, /thought-experiment channel must not cite film evidence/);
  assert.match(errors, /prose contains clock reading "03:30"/);
  assert.match(errors, /prose embeds measured value "1019"/);

  // 5. Rejects a non-generated visual passed off as an illustration.
  const fakeIllu = structuredClone(theTrumanShowCanonicalPackage);
  const fakeIlluErrors = validateFilmPackage(fakeIllu, {
    ...trumanValidationOptions(),
    resolveIllustration: () => ({ alt: "frame", sourceKind: "film-still", role: "still" }),
  }).join("\n");
  assert.match(fakeIlluErrors, /is not an original generated illustration/);

  // 6. Rejects non-monotone act spoiler levels.
  const nonMonotone = buildTrumanWithSyntheticSecondAct();
  nonMonotone.investigation!.acts[0]!.spoilerLevel = "MINOR";
  nonMonotone.investigation!.acts[1]!.spoilerLevel = "NONE";
  const nonMonotoneErrors = validateFilmPackage(nonMonotone, trumanValidationOptions()).join("\n");
  assert.match(nonMonotoneErrors, /spoiler level "NONE" may not drop below previous act level "MINOR"/);
});

test("local research state persists, recovers safely, respects spoiler downgrade on Back and never leaks to URLs", () => {
  const storage = createMemoryStorage();
  const slug = "the-truman-show";
  const now = "2026-11-28T12:00:00.000Z";

  let state = createEmptyInvestigationState(slug, now);
  state = upsertActProgress(
    state,
    {
      actId: "truman-act-sirius",
      actSlug: "sirius",
      recordedSpoilerLevel: "NONE",
      initialHypothesisId: "ordinary-accident",
      addExploredChannelId: "channel-object",
      addInspectedLensKey: "craft",
      classifyCard: { cardId: "card-sirius-label", kind: "OBSERVATION" },
      addInspectedEvidenceId: "truman-ev-light",
      personalNote: "Локальная заметка по Sirius",
    },
    now,
  );
  state = upsertActProgress(
    state,
    {
      actId: "truman-act-sirius",
      actSlug: "sirius",
      recordedSpoilerLevel: "NONE",
      revisedHypothesisId: "insufficient-grounds",
      markCompleted: true,
    },
    "2026-11-28T12:05:00.000Z",
  );
  // Simulate reader unlocking MAJOR and recording higher-level notes.
  state = upsertActProgress(
    state,
    {
      actId: "truman-act-kitchen-test",
      actSlug: "kitchen-test",
      recordedSpoilerLevel: "MAJOR",
      initialHypothesisId: "h-role",
      personalNote: "Секретная заметка уровня MAJOR о кухне",
    },
    "2026-11-28T12:10:00.000Z",
  );

  assert.equal(saveInvestigationState(storage, state).ok, true);
  assert.ok(investigationStorageKey(slug) in storage.dump());

  // Reload from storage preserves both acts identically.
  const reloaded = loadInvestigationState(storage, slug, now);
  assert.equal(reloaded.recoveredFromError, false);
  assert.equal(reloaded.state.acts["truman-act-sirius"]?.revisedHypothesisId, "insufficient-grounds");
  assert.equal(reloaded.state.acts["truman-act-kitchen-test"]?.personalNote, "Секретная заметка уровня MAJOR о кухне");

  // Navigating Back / lowering spoiler level to NONE hides MAJOR progress without deleting it.
  const projectedNone = projectSessionStateForSpoilerLevel(reloaded.state, "NONE", [
    { id: "truman-act-sirius", slug: "sirius" },
  ]);
  assert.equal(Object.keys(projectedNone.visibleActs).length, 1);
  assert.ok(projectedNone.visibleActs["truman-act-sirius"]);
  assert.equal(projectedNone.visibleActs["truman-act-kitchen-test"], undefined);
  assert.equal(projectedNone.hiddenHigherLevelActCount, 1);
  assert.equal(projectedNone.lastVisibleActSlug, undefined);
  assert.equal(JSON.stringify(projectedNone).includes("Секретная заметка уровня MAJOR"), false);

  // Returning to MAJOR restores the saved higher-level work.
  const projectedMajor = projectSessionStateForSpoilerLevel(reloaded.state, "MAJOR", [
    { id: "truman-act-sirius", slug: "sirius" },
    { id: "truman-act-kitchen-test", slug: "kitchen-test" },
  ]);
  assert.equal(Object.keys(projectedMajor.visibleActs).length, 2);
  assert.equal(projectedMajor.hiddenHigherLevelActCount, 0);
  assert.equal(projectedMajor.lastVisibleActSlug, "kitchen-test");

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
  const afterReset = resetActProgress(reloaded.state, "truman-act-kitchen-test", now);
  assert.equal(afterReset.acts["truman-act-kitchen-test"], undefined);
  assert.ok(afterReset.acts["truman-act-sirius"]);
  assert.equal(clearInvestigationState(storage, slug).ok, true);
  assert.equal(Object.keys(storage.dump()).length, 0);

  // URL helper keeps only act & spoilers, deduplicates query params and never serializes notes.
  assert.equal(
    withInvestigationQuery("/films/the-truman-show/dive?spoilers=full&act=old#top", "NONE", "sirius"),
    "/films/the-truman-show/dive?act=sirius#top",
  );
  assert.equal(
    withInvestigationQuery("/films/the-truman-show/dive?spoilers=minor", "ENDING", "sirius"),
    "/films/the-truman-show/dive?act=sirius&spoilers=ending",
  );
});

test("FilmInvestigation contract scales to Film 002 (the-fast-and-the-furious) with zero film-specific hardcoding", () => {
  const ff = structuredClone(theFastAndTheFuriousDraftPackage);
  const noneScenes = (ff.scenes ?? []).filter((scene) => scene.spoilerLevel === "NONE");
  const noneEvidence = (ff.evidence ?? []).filter((record) => record.spoilerLevel === "NONE");
  assert.ok(noneScenes.length >= 1 && noneEvidence.length >= 2);

  ff.investigation = {
    schemaVersion: 1,
    id: "ff-investigation",
    title: "Исследование «Форсажа»: привлекательность риска и граница верности",
    lead: "Черновой исследовательский акт поверх вторичной базы источников до фиксации viewing master.",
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
    ],
  };

  assert.deepEqual(validateFilmPackage(ff), []);
  const projected = projectFilmInvestigation(ff, "NONE");
  assert.ok(projected);
  assert.equal(projected.filmSlug, "the-fast-and-the-furious");
  assert.equal(projected.filmStatus, "draft");
  assert.equal(projected.activeActSlug, "opening-heist");
  assert.equal(projected.contextNavigation.articleHref, "/films/the-fast-and-the-furious");
  assert.equal(projected.contextNavigation.diveHref, "/films/the-fast-and-the-furious/dive?act=opening-heist");
  assert.equal(projected.contextNavigation.makingHref, undefined);
});
