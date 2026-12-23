import { applyDelta, prependLog } from "./resources";
import type { GameState, StoryChapter } from "./types";

export const CHAPTERS: StoryChapter[] = [
  {
    id: "arrival",
    title: "The Empty Plot",
    problem:
      "Chainnes Hollow gave you a bare slope, a crate of mixed timber, and a promise: the cottage has to earn its keep from sun, rain, and soil.",
    guide:
      "I am Mira, your guide. Start with a cottage frame. Every later system hangs on that first shelter, and timber spent too early will stall the rest.",
    hint: "Open the build list and raise the Cottage Frame on the center plot.",
    objectives: [
      {
        id: "build-frame",
        label: "Raise the cottage frame",
        check: (state) => state.built.frame,
      },
    ],
    reward: { timber: 1 },
    completeNote: "The frame stands. Mira marks the roof line for solar panels.",
  },
  {
    id: "dark-evening",
    title: "A Dark Evening",
    problem:
      "The valley grid is a rumor. When night comes, the cottage will drink stored energy for light. Without a solar roof, the rooms go dark.",
    guide:
      "Place the solar roof while the sun is useful. Watch the energy meter after dusk. Wise use means keeping a night reserve, not spending every watt at noon.",
    hint: "Build the Solar Roof, then let time run until 21:00 with at least 2 energy left.",
    objectives: [
      {
        id: "build-solar",
        label: "Install the solar roof",
        check: (state) => state.built.solarRoof,
      },
      {
        id: "survive-night",
        label: "Keep 2 energy at 21:00",
        check: (state) => state.flags.survivedDarkEvening,
      },
    ],
    reward: { energy: 2 },
    completeNote: "The roof held a night reserve. The hollow sees a lit window.",
  },
  {
    id: "dry-spell",
    title: "The Dry Garden",
    problem:
      "A dry wind crosses the slope. Stored rain is the only honest water here. If the cistern is missing, every later planting will fail.",
    guide:
      "Build the rainwater cistern and keep the tank above 18 L. Rain is a gift with a schedule. Spend water as if the next cloud might skip you.",
    hint: "Build the Rainwater Cistern and hold at least 18 L of water.",
    objectives: [
      {
        id: "build-cistern",
        label: "Build the rainwater cistern",
        check: (state) => state.built.cistern,
      },
      {
        id: "hold-water",
        label: "Keep at least 18 L of water",
        check: (state) => state.resources.water >= 18,
      },
    ],
    reward: { water: 6 },
    completeNote: "Rain has a home now. The dry beds can wait for a plan, not a panic.",
  },
  {
    id: "tired-soil",
    title: "Tired Soil",
    problem:
      "The plot soil is pale and thin. Food will not last unless compost returns nutrients and a vertical garden uses the little ground you have.",
    guide:
      "The compost bay slowly rebuilds soil. The vertical garden spends water and soil to grow food. Build both, then keep the garden from stressing.",
    hint: "Build the Compost Bay and Vertical Garden, then hold 4 food.",
    objectives: [
      {
        id: "build-compost",
        label: "Build the compost bay",
        check: (state) => state.built.compostBay,
      },
      {
        id: "build-garden",
        label: "Build the vertical garden",
        check: (state) => state.built.verticalGarden,
      },
      {
        id: "grow-food",
        label: "Store at least 4 food",
        check: (state) => state.resources.food >= 4,
      },
    ],
    reward: { soil: 3, timber: 2 },
    completeNote: "Soil is cycling again. Mira hears footsteps on the lane.",
  },
  {
    id: "neighbor-visit",
    title: "A Neighbor Knocks",
    problem:
      "A living cottage is also a neighbor. Visitors will ask for water, food, or timber. Sharing can cost you a reserve. Refusing can cost trust.",
    guide:
      "When someone arrives, read what they need and what you can spare. Community trust is a resource too, and it grows when help is real.",
    hint: "Resolve the neighbor visit with a choice you can live with.",
    objectives: [
      {
        id: "host-neighbor",
        label: "Host a neighbor and make a choice",
        check: (state) => state.flags.neighborResolved,
      },
    ],
    reward: { trust: 1 },
    completeNote: "The visit is over. The hollow is starting to treat this plot as part of itself.",
  },
  {
    id: "greenhouse-pact",
    title: "The Greenhouse Pact",
    problem:
      "The last system is a greenhouse: glass, warmth, and a steady trade of energy and water for food. It only belongs here if the earlier loops already work.",
    guide:
      "Raise the greenhouse, keep biodiversity at 16 or higher, and hold community trust at 3. This is the cottage as a small ecosystem, not a pile of gadgets.",
    hint: "Build the Greenhouse, reach 16 biodiversity, and 3 trust.",
    objectives: [
      {
        id: "build-greenhouse",
        label: "Build the greenhouse",
        check: (state) => state.built.greenhouse,
      },
      {
        id: "life",
        label: "Reach 16 biodiversity",
        check: (state) => state.resources.biodiversity >= 16,
      },
      {
        id: "trust",
        label: "Reach 3 community trust",
        check: (state) => state.resources.trust >= 3,
      },
    ],
    reward: { food: 3, biodiversity: 2 },
    completeNote: "The Cyber Cottage is alive. Mira leaves the next page blank for you.",
  },
];

export function currentChapter(state: GameState): StoryChapter | null {
  return CHAPTERS[state.chapterIndex] ?? null;
}

export function chapterProgress(state: GameState): { done: number; total: number } {
  const chapter = currentChapter(state);
  if (!chapter) return { done: 1, total: 1 };
  const done = chapter.objectives.filter((objective) => objective.check(state)).length;
  return { done, total: chapter.objectives.length };
}

export function isChapterComplete(state: GameState): boolean {
  const chapter = currentChapter(state);
  if (!chapter) return true;
  return chapter.objectives.every((objective) => objective.check(state));
}

export function advanceStory(state: GameState): GameState {
  let next = state;
  while (isChapterComplete(next) && next.chapterIndex < CHAPTERS.length) {
    const chapter = CHAPTERS[next.chapterIndex];
    const rewarded = chapter.reward ? applyDelta(next.resources, chapter.reward) : next.resources;
    next = {
      ...next,
      resources: rewarded,
      chapterIndex: next.chapterIndex + 1,
      completedChapters: [...next.completedChapters, chapter.id],
      log: prependLog(next.log, chapter.completeNote),
    };
  }
  return next;
}

export function storyComplete(state: GameState): boolean {
  return state.chapterIndex >= CHAPTERS.length;
}
