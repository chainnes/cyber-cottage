import { MODULES, RESOURCE_CAPS } from "./constants";
import type {
  ActionResult,
  GameState,
  ModuleId,
  ResourceId,
  Resources,
} from "./types";

export function cloneResources(resources: Resources): Resources {
  return { ...resources };
}

export function clampResource(id: ResourceId, value: number): number {
  const cap = RESOURCE_CAPS[id];
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(cap, round2(value)));
}

export function clampResources(resources: Resources): Resources {
  return {
    energy: clampResource("energy", resources.energy),
    water: clampResource("water", resources.water),
    soil: clampResource("soil", resources.soil),
    timber: clampResource("timber", resources.timber),
    food: clampResource("food", resources.food),
    trust: clampResource("trust", resources.trust),
    biodiversity: clampResource("biodiversity", resources.biodiversity),
  };
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function canAfford(resources: Resources, cost: Partial<Resources>): boolean {
  return (Object.keys(cost) as ResourceId[]).every((id) => {
    const need = cost[id] ?? 0;
    return resources[id] + 1e-9 >= need;
  });
}

export function applyDelta(resources: Resources, delta: Partial<Resources>): Resources {
  const next = cloneResources(resources);
  for (const id of Object.keys(delta) as ResourceId[]) {
    next[id] = next[id] + (delta[id] ?? 0);
  }
  return clampResources(next);
}

export function missingCost(resources: Resources, cost: Partial<Resources>): Partial<Resources> {
  const missing: Partial<Resources> = {};
  for (const id of Object.keys(cost) as ResourceId[]) {
    const need = cost[id] ?? 0;
    if (resources[id] < need) {
      missing[id] = round2(need - resources[id]);
    }
  }
  return missing;
}

export function formatCost(cost: Partial<Resources>): string {
  const parts = (Object.keys(cost) as ResourceId[])
    .filter((id) => (cost[id] ?? 0) > 0)
    .map((id) => `${cost[id]} ${labelFor(id)}`);
  return parts.length ? parts.join(", ") : "no materials";
}

export function labelFor(id: ResourceId): string {
  switch (id) {
    case "energy":
      return "energy";
    case "water":
      return "water";
    case "soil":
      return "soil";
    case "timber":
      return "timber";
    case "food":
      return "food";
    case "trust":
      return "trust";
    case "biodiversity":
      return "biodiversity";
  }
}

export function missingRequirements(state: GameState, moduleId: ModuleId): ModuleId[] {
  return MODULES[moduleId].requires.filter((required) => !state.built[required]);
}

export function canBuild(state: GameState, moduleId: ModuleId): { ok: boolean; reason: string } {
  if (state.built[moduleId]) {
    return { ok: false, reason: `${MODULES[moduleId].name} is already standing.` };
  }
  const missing = missingRequirements(state, moduleId);
  if (missing.length) {
    const names = missing.map((id) => MODULES[id].name).join(", ");
    return { ok: false, reason: `Build ${names} first.` };
  }
  if (!canAfford(state.resources, MODULES[moduleId].cost)) {
    return {
      ok: false,
      reason: `Need ${formatCost(MODULES[moduleId].cost)}.`,
    };
  }
  return { ok: true, reason: "Ready to build." };
}

export function buildModule(state: GameState, moduleId: ModuleId): ActionResult {
  const check = canBuild(state, moduleId);
  if (!check.ok) {
    return { ok: false, state, message: check.reason };
  }

  const module = MODULES[moduleId];
  const spent: Partial<Resources> = {};
  for (const id of Object.keys(module.cost) as ResourceId[]) {
    spent[id] = -(module.cost[id] ?? 0);
  }

  const next: GameState = {
    ...state,
    resources: applyDelta(state.resources, spent),
    built: { ...state.built, [moduleId]: true },
    log: prependLog(state.log, `Built the ${module.name} using ${formatCost(module.cost)}.`),
  };

  return { ok: true, state: next, message: `${module.name} is in place.` };
}

export function harvestWoodlot(state: GameState): ActionResult {
  if (state.flags.harvestedToday) {
    return { ok: false, state, message: "The woodlot needs a day to recover." };
  }
  if (state.resources.energy < 1) {
    return { ok: false, state, message: "Harvesting takes 1 energy." };
  }

  const timberGain = state.built.compostBay ? 3 : 2;
  const next: GameState = {
    ...state,
    resources: applyDelta(state.resources, { energy: -1, timber: timberGain }),
    flags: { ...state.flags, harvestedToday: true },
    log: prependLog(
      state.log,
      `Gathered ${timberGain} timber from fallen branches in the woodlot.`,
    ),
  };
  return { ok: true, state: next, message: `Gathered ${timberGain} timber.` };
}

export function prependLog(log: string[], entry: string): string[] {
  return [entry, ...log].slice(0, 40);
}
