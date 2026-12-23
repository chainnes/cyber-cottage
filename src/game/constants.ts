import type {
  BuiltModules,
  GameFlags,
  GameState,
  ModuleDefinition,
  ModuleId,
  NeighborDefinition,
  Resources,
  Weather,
} from "./types";

export const RESOURCE_CAPS: Resources = {
  energy: 24,
  water: 80,
  soil: 40,
  timber: 40,
  food: 30,
  trust: 20,
  biodiversity: 40,
};

export const STARTING_RESOURCES: Resources = {
  energy: 6,
  water: 28,
  soil: 8,
  timber: 16,
  food: 3,
  trust: 1,
  biodiversity: 8,
};

export const EMPTY_BUILT: BuiltModules = {
  frame: false,
  solarRoof: false,
  cistern: false,
  verticalGarden: false,
  compostBay: false,
  greenhouse: false,
};

export const STARTING_FLAGS: GameFlags = {
  survivedDarkEvening: false,
  gardenStressed: false,
  cottageDark: false,
  neighborResolved: false,
  harvestedToday: false,
  introSeen: false,
};

export const MODULES: Record<ModuleId, ModuleDefinition> = {
  frame: {
    id: "frame",
    name: "Cottage Frame",
    summary: "Raise a timber shell so later systems have a home.",
    cost: { timber: 7 },
    requires: [],
    plotLabel: "Cottage plot",
  },
  solarRoof: {
    id: "solarRoof",
    name: "Solar Roof",
    summary: "Catch daylight and store it as cottage energy.",
    cost: { timber: 5, energy: 2 },
    requires: ["frame"],
    plotLabel: "Roof",
  },
  cistern: {
    id: "cistern",
    name: "Rainwater Cistern",
    summary: "Hold rain for dry hours and thirsty plants.",
    cost: { timber: 4 },
    requires: ["frame"],
    plotLabel: "South plot",
  },
  verticalGarden: {
    id: "verticalGarden",
    name: "Vertical Garden",
    summary: "Grow food upward. Needs water and living soil.",
    cost: { timber: 3, soil: 4 },
    requires: ["frame"],
    plotLabel: "West plot",
  },
  compostBay: {
    id: "compostBay",
    name: "Compost Bay",
    summary: "Turn kitchen scraps into fresh soil over time.",
    cost: { timber: 4 },
    requires: ["frame"],
    plotLabel: "East plot",
  },
  greenhouse: {
    id: "greenhouse",
    name: "Greenhouse",
    summary: "A glass room that trades energy and water for food.",
    cost: { timber: 6, energy: 2, water: 8 },
    requires: ["frame", "solarRoof", "cistern"],
    plotLabel: "North plot",
  },
};

export const MODULE_ORDER: ModuleId[] = [
  "frame",
  "solarRoof",
  "cistern",
  "verticalGarden",
  "compostBay",
  "greenhouse",
];

export const WEATHER_SOLAR: Record<Weather, number> = {
  sunny: 1,
  cloudy: 0.55,
  rain: 0.25,
};

export const NEIGHBORS: Record<string, NeighborDefinition> = {
  juniper: {
    id: "juniper",
    name: "Juniper",
    role: "Hillside gardener",
    greeting:
      "Juniper arrives with empty watering cans. The south beds went dry overnight, and the lane still smells like dust.",
    choices: [
      {
        id: "shareWater",
        label: "Share 10 L of rainwater",
        detail: "Help the dry beds. Juniper leaves rich compost in thanks.",
        cost: { water: 10 },
        reward: { soil: 4, biodiversity: 2 },
        trustDelta: 2,
      },
      {
        id: "shareFood",
        label: "Share 2 portions of food",
        detail: "A meal keeps the visit warm, though the garden still thirsts.",
        cost: { food: 2 },
        reward: { soil: 2 },
        trustDelta: 1,
      },
      {
        id: "decline",
        label: "Keep every drop for the cottage",
        detail: "The cistern stays full. Trust cools a little.",
        trustDelta: -1,
      },
    ],
  },
  oak: {
    id: "oak",
    name: "Oak",
    role: "Timber neighbor",
    greeting:
      "Oak leans on the gate with a measuring tape. A storm loosened the community footbridge, and spare timber is scarce.",
    choices: [
      {
        id: "shareTimber",
        label: "Share 3 timber",
        detail: "The bridge gets patched. Oak returns with extra boards.",
        cost: { timber: 3 },
        reward: { timber: 5, trust: 0 },
        trustDelta: 2,
      },
      {
        id: "shareFood",
        label: "Share 2 portions of food",
        detail: "Oak eats, then offers a smaller bundle of offcuts.",
        cost: { food: 2 },
        reward: { timber: 2 },
        trustDelta: 1,
      },
      {
        id: "decline",
        label: "Hold timber for later builds",
        detail: "The cottage stock stays put. Oak nods and walks on.",
        trustDelta: -1,
      },
    ],
  },
  sol: {
    id: "sol",
    name: "Sol",
    role: "Rooftop tinkerer",
    greeting:
      "Sol squints at the sky and asks whether the cottage can spare a little stored energy for a shared lantern circuit.",
    choices: [
      {
        id: "shareWater",
        label: "Offer 6 L of water for the workshop",
        detail: "Sol cools a hot inverter and leaves a coil of wiring advice... and a battery cell.",
        cost: { water: 6 },
        reward: { energy: 4 },
        trustDelta: 1,
      },
      {
        id: "shareFood",
        label: "Share 2 portions of food",
        detail: "Sol stays for lunch and tops up your cells from a spare pack.",
        cost: { food: 2 },
        reward: { energy: 3 },
        trustDelta: 1,
      },
      {
        id: "decline",
        label: "Save energy for the night",
        detail: "The lantern circuit waits. Sol understands, mostly.",
        trustDelta: -1,
      },
    ],
  },
};

export const NEIGHBOR_ORDER = ["juniper", "oak", "sol"] as const;

export function createInitialState(): GameState {
  return {
    version: 1,
    day: 1,
    hour: 8,
    weather: "sunny",
    resources: { ...STARTING_RESOURCES },
    built: { ...EMPTY_BUILT },
    chapterIndex: 0,
    completedChapters: [],
    flags: { ...STARTING_FLAGS },
    neighborVisit: null,
    log: [
      "Day 1, 08:00. You arrive at an empty plot in Chainnes Hollow with a small kit of sun, rain, soil, and timber.",
    ],
    paused: true,
    speed: 1,
  };
}
