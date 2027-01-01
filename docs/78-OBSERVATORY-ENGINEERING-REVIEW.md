> **Архив MOVIE.** Сохраняем устройство исследования и проверенные приёмы. Состав команд, названия версий и назначение исполнителей устарели. Проверяй показ, статью и прежнее исследование отдельно. [Действующие правила](README.md) · [Что делать дальше](07-ROADMAP.md).

# Observatory: engineering and visual intake

> Evidence storage update: `assets/previews/*` references below are historical capture locations, no longer tracked. New runs write to ignored `browser-audit/` and CI publishes `investigation-<exact SHA>` artifacts. See docs/81-TEAM-REVIEW-INTEGRATION.md.

## Source and scope

PR #153 HEAD was rechecked using `gh pr view`: `d14a00e5cb8d7c655b0b04f160b6f8ad368ef324`. Integrated unchanged into the current engineering branch alongside ARCHITECT contract `aab4088`. Old engineering prototype preserved in historical commit `96f039e` and reverted before integration; it is not the runtime UI.

Inspected `ObservatoryHero`, `SiteHeader`, `observatory.css`, artwork manifests, experience provider and all four requested assets. No hero, emblem, artwork, animation or homepage content modified in this intake. Local-only opt-in embedded development configuration is separate; production anti-framing remains enforced.

## What was actually viewed and executed

This environment exposes still images, not continuous video perception. Therefore **no claim of personally watching every frame in motion** is made. Both Observatory clips were played uninterrupted for 12 seconds in real headless Chromium, exceeding their 9.25-second duration and observing the wrap. Playback was sampled once per second (`playback-report.json`), without seeking. The emblem was played on real desktop pointer hover for over its 10.72-second duration and paused on pointer leave. FFmpeg decoded each entire clip without reported errors. Extracted frames at 1, 4 and 8 seconds for each of the three videos were visually inspected, together with the PNG emblem and actual live browser screenshots.

- Desktop: H.264, 1280×720, 24fps, 9.25s, 1,697,319 bytes.
- Mobile: H.264, 404×720, 24fps, 9.25s, 529,866 bytes.
- Emblem: H.264, 144×144, 18fps, 10.72s, 45,221 bytes; PNG poster remains available.
- Real first-screen screenshots: 320×568, 390×844, 430×932, 768×1024, 1280×800, 1440×900, 1920×1080. No horizontal document overflow measured. These are Observatory-only checks, **not** complete film journeys or SIRIUS acceptance.
- Desktop and mobile correct MP4 source chosen; playback readyState 4; pause/resume works; no pageerror recorded in those playback sessions.
- Mobile menu Escape returns focus to the menu button; choose-film CTA navigates to `#films`, not to a mandatory Truman dive.
- No-JS: no MP4 request, decoded responsive artwork, semantic choose-film link available.
- Failed video request: responsive artwork survives; video-ready remains false.
- Reduced motion: still artwork and video-ready false, **but a mobile MP4 request was observed**. This is not a clean no-download PASS.

Evidence: `assets/previews/observatory/` contains screenshots plus raw playback and viewport reports. Chromium Linux is not native Safari/iOS or VoiceOver acceptance.

## Visual identity to preserve

The scene is not a generic blue background: a seated observer, enormous round window, whale crossing from right to left, shafts from the surface, suspended particles and reflected water create depth. Warm reading lamps, books and the film reel anchor the cold water in an editorial interior. The brass emblem repeats the circular aperture and film/light motif at a much smaller, quieter scale. Serif display typography, ivory copy and restrained warm-metal edges connect the scene to the journal.

Desktop keeps text to the left while the whale and seated observer occupy the open central/right field. Mobile is a deliberate portrait source: observer low and central, the whale traversing the narrow upper/middle opening. It must not be treated as a disposable desktop background crop.

Subsequent SIRIUS/QUESTS/BATTLE surfaces should read as instruments *inside this observatory*: depth through layered dark surfaces, restrained brass structure, light revealing the selected evidence, generous quiet space, deliberate editorial typography. Do not repeat a whale video behind long analytical text, substitute a neon game HUD, or turn every card into another animated hero. Original film-specific art remains distinguishable from actual film evidence. Semantic evidence and no-motion reading must remain useful independently of effects.

## Findings to carry forward, not silently patch shared files

1. Reduced-motion first-load MP4 request: `ExperienceQualityProvider` starts from `reducedMotion:false`, while `useHydrated` can enable the hero before capability detection settles. CSS hides the video and eventual state stops it, but resource selection may already have happened. Reproduced once; guard actual media preference at playback/source assignment and test cold request interception before declaring fixed. Coordinate with SUPER before editing the hero/provider.
2. At 320×568 the text and CTA consume much of the scene and partially cover the observer; the whale's mobile passage is partly behind the copy/CTA at normal phone sizes. This is an art-direction tradeoff, not a claim of fully unobstructed composition. Preserve source and discuss quieter mobile copy/layout with SUPER rather than replacing the art.
3. Current source deliberately fades the video to artwork near the wrap (0.45s head / 1.15s tail); this is a masked transition, not a genuinely seamless encoded loop. Preserve the distinction in acceptance wording.
4. Dev screenshots include the existing experience diagnostic badge. It is not part of the desired production art direction; do not confuse development evidence with production chrome acceptance.

## Native CI remains open

Annotations from run 46202884347 were retrieved through GitHub API when signed log download failed (EOF). macOS VoiceOver reached the article and failed at the corrections-table-name scenario deadline. iOS reported unstable/occluded native target and an independently attempted XCUITest SIGTERM timeout. These observations do not justify assigning either failure exclusively to product or infrastructure. No timeouts inflated, checks bypassed or native PASS claimed.
