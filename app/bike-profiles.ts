import {
  validateBikeSetup,
  type BikeFit,
  type BikeSetup,
} from "./geometry-model";

export type BikeProfile = {
  id: string;
  setup: BikeSetup;
  updatedAt: number;
};

const STORAGE_KEY = "frame-geo:bike-profiles:v1";
const CHANGE_EVENT = "frame-geo:bike-profiles-change";
const STORAGE_UNAVAILABLE = "__frame_geo_storage_unavailable__";
const EMPTY_PROFILES = "[]";

const SETUP_NUMBER_KEYS: Array<Exclude<keyof BikeSetup, "name" | "fit">> = [
  "wheelRadius",
  "bottomBracketDrop",
  "chainStayLength",
  "forkLength",
  "forkRake",
  "headTubeAngle",
  "headTubeLength",
  "headTubeBottomCenterX",
  "headTubeBottomCenterY",
  "headTubeTopToTopTubeCenter",
  "seatTubeAngle",
  "seatTubeTopToTopTubeCenter",
  "topTubeAngle",
  "crankLength",
  "stemAngle",
  "stemLength",
  "stemStack",
  "headsetBottomStack",
  "headsetTopStack",
  "headsetSpacersStack",
  "handlebarAndHoodsReach",
  "handlebarDiameter",
  "saddleLength",
  "saddleFrontToCenter",
  "saddleAngle",
  "saddleStack",
  "seatpostSetback",
  "stemToHoodsAngle",
  "offsetX",
  "offsetY",
];

const FIT_NUMBER_KEYS: Array<keyof BikeFit> = [
  "saddleHeight",
  "saddleSetback",
  "handlebarReach",
  "handlebarStack",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBikeSetup(value: unknown): value is BikeSetup {
  if (!isRecord(value) || typeof value.name !== "string") {
    return false;
  }

  const fit = value.fit;
  if (!isRecord(fit)) return false;

  return (
    SETUP_NUMBER_KEYS.every(
      (key) => typeof value[key] === "number" && Number.isFinite(value[key]),
    ) &&
    FIT_NUMBER_KEYS.every(
      (key) => typeof fit[key] === "number" && Number.isFinite(fit[key]),
    )
  );
}

export function subscribeToBikeProfiles(onChange: () => void) {
  if (typeof window === "undefined") return () => {};

  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function getBikeProfilesSnapshot() {
  if (typeof window === "undefined") return EMPTY_PROFILES;
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? EMPTY_PROFILES;
  } catch {
    return STORAGE_UNAVAILABLE;
  }
}

export function getServerBikeProfilesSnapshot() {
  return EMPTY_PROFILES;
}

export function parseBikeProfiles(snapshot: string) {
  if (snapshot === STORAGE_UNAVAILABLE) {
    return {
      profiles: [] as BikeProfile[],
      error: "Local storage is unavailable in this browser.",
    };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!Array.isArray(parsed)) {
      throw new Error("Saved profiles must be a list.");
    }

    const ids = new Set<string>();
    const profiles = parsed.map((candidate): BikeProfile => {
      if (
        !isRecord(candidate) ||
        typeof candidate.id !== "string" ||
        !candidate.id ||
        typeof candidate.updatedAt !== "number" ||
        !Number.isFinite(candidate.updatedAt) ||
        !isBikeSetup(candidate.setup) ||
        !candidate.setup.name.trim()
      ) {
        throw new Error("A saved profile has invalid data.");
      }

      validateBikeSetup(candidate.setup);
      if (ids.has(candidate.id)) {
        throw new Error("Saved profile IDs must be unique.");
      }
      ids.add(candidate.id);
      return {
        id: candidate.id,
        setup: {
          ...candidate.setup,
          fit: { ...candidate.setup.fit },
        },
        updatedAt: candidate.updatedAt,
      };
    });

    return { profiles, error: null };
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : "The stored data is malformed.";
    return {
      profiles: [] as BikeProfile[],
      error: `Saved profiles could not be loaded: ${detail}`,
    };
  }
}

export function persistBikeProfiles(profiles: BikeProfile[]) {
  if (typeof window === "undefined") {
    throw new Error("Bike profiles can only be saved in the browser.");
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch (error) {
    const detail =
      error instanceof Error ? error.message : "Browser storage failed.";
    throw new Error(`Could not save bike profiles: ${detail}`);
  }
}
