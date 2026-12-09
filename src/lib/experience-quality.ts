export type GraphicsBackend = "unknown" | "webgpu" | "webgl2" | "none";
export type ExperienceTier = "ULTRA" | "HIGH" | "MEDIUM" | "LITE";

export type ExperienceCapabilities = {
  backend: GraphicsBackend;
  dpr: number;
  viewportWidth: number;
  hardwareConcurrency?: number;
  reducedMotion: boolean;
  forcedColors: boolean;
};

export type ExperienceQualityState = ExperienceCapabilities & {
  tier: ExperienceTier;
  downgradeReason?: string;
  documentVisible: boolean;
  /** Save-Data / constrained link; `null` until read on the client. */
  dataSaver: boolean | null;
};

const TIER_ORDER: ExperienceTier[] = ["LITE", "MEDIUM", "HIGH", "ULTRA"];

export function selectInitialTier(capabilities: ExperienceCapabilities): ExperienceTier {
  if (capabilities.backend === "none") return "LITE";
  if (capabilities.forcedColors) return "LITE";

  if (capabilities.backend === "webgl2") {
    return capabilities.viewportWidth < 760 || capabilities.dpr > 2.5 ? "LITE" : "MEDIUM";
  }

  if (capabilities.backend === "webgpu") {
    const cores = capabilities.hardwareConcurrency ?? 4;
    if (capabilities.viewportWidth < 760 || capabilities.dpr > 2.75) return "MEDIUM";
    if (cores >= 8 && capabilities.dpr <= 2.25 && !capabilities.reducedMotion) return "ULTRA";
    return "HIGH";
  }

  return "MEDIUM";
}

export function lowerOfTier(current: ExperienceTier, allowed: ExperienceTier): ExperienceTier {
  return TIER_ORDER.indexOf(current) <= TIER_ORDER.indexOf(allowed) ? current : allowed;
}

export function downgradeTier(tier: ExperienceTier): ExperienceTier {
  const index = TIER_ORDER.indexOf(tier);
  return TIER_ORDER[Math.max(0, index - 1)];
}

export function frameBudgetForTier(tier: ExperienceTier): number {
  switch (tier) {
    case "ULTRA":
      return 22;
    case "HIGH":
      return 26;
    case "MEDIUM":
      return 34;
    case "LITE":
      return Number.POSITIVE_INFINITY;
  }
}

/**
 * Ambient media (the hero depth loop, the cover-reel crossfades, the brand
 * emblem hover clip) is a courtesy, never content: every frame it fetches is
 * optional. One decision owns whether any of it may attach a source.
 */
export type NetworkInformationLike = {
  saveData?: boolean;
  effectiveType?: string;
};

const CONSTRAINED_EFFECTIVE_TYPES = new Set(["slow-2g", "2g"]);

/** True when the reader asked to save data or the link is too slow for
 * optional video. Unknown API (Safari, Firefox) reads as "not constrained":
 * those readers keep the reduced-motion and Lite controls. */
export function readDataSaver(connection: NetworkInformationLike | undefined | null): boolean {
  if (!connection) return false;
  if (connection.saveData === true) return true;
  return CONSTRAINED_EFFECTIVE_TYPES.has(connection.effectiveType ?? "");
}

export type AmbientMediaInputs = {
  reducedMotion: boolean;
  forcedColors: boolean;
  documentVisible: boolean;
  experienceMode: "auto" | "lite";
  /** `null` until the provider has actually read the connection: fail closed. */
  dataSaver: boolean | null;
};

/** The single quality decision for optional video. Any constraint wins; an
 * unmeasured connection is treated as constrained so no loop can fetch bytes
 * in the frames between hydration and the first capability read. */
export function ambientMediaAllowed(inputs: AmbientMediaInputs): boolean {
  if (inputs.dataSaver !== false) return false;
  if (inputs.reducedMotion || inputs.forcedColors) return false;
  if (inputs.experienceMode === "lite") return false;
  return inputs.documentVisible;
}
