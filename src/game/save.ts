import { EMPTY_BUILT, STARTING_FLAGS, STARTING_RESOURCES, createInitialState } from "./constants";
import { clampResources } from "./resources";
import { SAVE_KEY, SAVE_VERSION, type BuiltModules, type GameFlags, type GameState, type Resources, type Weather } from "./types";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function serializeState(state: GameState): string {
  return JSON.stringify(state);
}

export function deserializeState(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return validateState(parsed);
  } catch {
    return null;
  }
}

export function saveGame(state: GameState, storage: StorageLike = localStorage): boolean {
  try {
    storage.setItem(SAVE_KEY, serializeState(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(storage: StorageLike = localStorage): GameState | null {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    return deserializeState(raw);
  } catch {
    return null;
  }
}

export function clearSave(storage: StorageLike = localStorage): void {
  storage.removeItem(SAVE_KEY);
}

export function hasSave(storage: StorageLike = localStorage): boolean {
  return Boolean(storage.getItem(SAVE_KEY));
}

export function validateState(value: unknown): GameState | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<GameState>;
  if (data.version !== SAVE_VERSION) return null;
  if (!isFiniteNumber(data.day) || data.day < 1) return null;
  if (!isFiniteNumber(data.hour) || data.hour < 0 || data.hour > 23) return null;
  if (!isWeather(data.weather)) return null;
  if (!isFiniteNumber(data.chapterIndex) || data.chapterIndex < 0) return null;

  const resources = readResources(data.resources);
  const built = readBuilt(data.built);
  const flags = readFlags(data.flags);
  if (!resources || !built || !flags) return null;

  const fallback = createInitialState();
  return {
    version: SAVE_VERSION,
    day: Math.floor(data.day),
    hour: Math.floor(data.hour),
    weather: data.weather,
    resources: clampResources(resources),
    built,
    chapterIndex: Math.floor(data.chapterIndex),
    completedChapters: Array.isArray(data.completedChapters)
      ? data.completedChapters.filter((id): id is string => typeof id === "string")
      : [],
    flags,
    neighborVisit: readVisit(data.neighborVisit),
    log: Array.isArray(data.log)
      ? data.log.filter((line): line is string => typeof line === "string").slice(0, 40)
      : fallback.log,
    paused: Boolean(data.paused),
    speed: data.speed === 2 || data.speed === 4 ? data.speed : 1,
  };
}

function readResources(value: unknown): Resources | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<Resources>;
  const keys = Object.keys(STARTING_RESOURCES) as (keyof Resources)[];
  const next = { ...STARTING_RESOURCES };
  for (const key of keys) {
    if (!isFiniteNumber(data[key])) return null;
    next[key] = data[key] as number;
  }
  return next;
}

function readBuilt(value: unknown): BuiltModules | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<BuiltModules>;
  const next = { ...EMPTY_BUILT };
  for (const key of Object.keys(EMPTY_BUILT) as (keyof BuiltModules)[]) {
    if (typeof data[key] !== "boolean") return null;
    next[key] = data[key] as boolean;
  }
  return next;
}

function readFlags(value: unknown): GameFlags | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Partial<GameFlags>;
  const next = { ...STARTING_FLAGS };
  for (const key of Object.keys(STARTING_FLAGS) as (keyof GameFlags)[]) {
    if (typeof data[key] !== "boolean") return null;
    next[key] = data[key] as boolean;
  }
  return next;
}

function readVisit(value: unknown): GameState["neighborVisit"] {
  if (!value || typeof value !== "object") return null;
  const data = value as { neighborId?: unknown; arrivedOnDay?: unknown };
  if (data.neighborId !== "juniper" && data.neighborId !== "oak" && data.neighborId !== "sol") {
    return null;
  }
  if (!isFiniteNumber(data.arrivedOnDay)) return null;
  return { neighborId: data.neighborId, arrivedOnDay: data.arrivedOnDay };
}

function isWeather(value: unknown): value is Weather {
  return value === "sunny" || value === "cloudy" || value === "rain";
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}
