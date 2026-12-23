import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/game/constants";
import { GameEngine } from "../src/game/engine";
import { resolveVisit } from "../src/game/neighbors";
import { advanceStory, currentChapter, isChapterComplete } from "../src/game/story";
import { withBuilt, withResources } from "./helpers";

describe("story chapters", () => {
  it("opens on the empty plot and waits for a cottage frame", () => {
    const state = createInitialState();
    expect(currentChapter(state)?.id).toBe("arrival");
    expect(isChapterComplete(state)).toBe(false);
  });

  it("advances after the frame is raised and grants a small timber reward", () => {
    const built = withBuilt({ frame: true });
    const next = advanceStory(built);
    expect(next.completedChapters).toContain("arrival");
    expect(currentChapter(next)?.id).toBe("dark-evening");
    expect(next.resources.timber).toBe(17);
  });

  it("does not skip later chapters just because a module exists", () => {
    const state = withBuilt({ frame: true, solarRoof: true });
    const next = advanceStory(state);
    expect(currentChapter(next)?.id).toBe("dark-evening");
    expect(isChapterComplete(next)).toBe(false);
  });

  it("starts Juniper's visit when the neighbor chapter opens", () => {
    const ready = withBuilt(
      {
        frame: true,
        solarRoof: true,
        cistern: true,
        compostBay: true,
        verticalGarden: true,
      },
      withResources({ food: 5, water: 24, timber: 4 }),
    );
    ready.chapterIndex = 3;
    ready.completedChapters = ["arrival", "dark-evening", "dry-spell"];
    ready.flags.survivedDarkEvening = true;
    ready.paused = false;

    const opened = new GameEngine({ state: advanceStory(ready), rng: () => 0 });
    expect(opened.state.chapterIndex).toBe(4);
    expect(opened.state.neighborVisit?.neighborId).toBe("juniper");
  });

  it("lets a neighbor visit change trust and stores", () => {
    const visiting = {
      ...createInitialState(),
      neighborVisit: { neighborId: "juniper" as const, arrivedOnDay: 1 },
      resources: { ...createInitialState().resources, water: 20 },
    };
    const result = resolveVisit(visiting, "shareWater");
    expect(result.ok).toBe(true);
    expect(result.state.resources.water).toBe(10);
    expect(result.state.resources.trust).toBeGreaterThan(visiting.resources.trust);
    expect(result.state.flags.neighborResolved).toBe(true);
    expect(result.state.neighborVisit).toBeNull();
  });

  it("blocks a generous choice the cottage cannot afford", () => {
    const visiting = {
      ...createInitialState(),
      neighborVisit: { neighborId: "juniper" as const, arrivedOnDay: 1 },
      resources: { ...createInitialState().resources, water: 2 },
    };
    const result = resolveVisit(visiting, "shareWater");
    expect(result.ok).toBe(false);
    expect(result.state.neighborVisit).not.toBeNull();
  });
});
