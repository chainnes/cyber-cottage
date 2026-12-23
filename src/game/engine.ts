import { createInitialState } from "./constants";
import { forceStoryVisit, maybeStartVisit, resolveVisit } from "./neighbors";
import { buildModule, harvestWoodlot } from "./resources";
import { loadGame, saveGame, type StorageLike } from "./save";
import { tickHour } from "./simulation";
import { advanceStory } from "./story";
import type { ActionResult, GameState, ModuleId, NeighborChoiceId, Rng } from "./types";

export class GameEngine {
  state: GameState;
  private rng: Rng;
  private storage?: StorageLike;

  constructor(options?: { state?: GameState; rng?: Rng; storage?: StorageLike }) {
    this.state = this.afterChange(options?.state ?? createInitialState());
    this.rng = options?.rng ?? Math.random;
    this.storage = options?.storage;
  }

  reset(): GameState {
    this.state = createInitialState();
    return this.state;
  }

  setPaused(paused: boolean): GameState {
    this.state = { ...this.state, paused };
    return this.state;
  }

  setSpeed(speed: 1 | 2 | 4): GameState {
    this.state = { ...this.state, speed };
    return this.state;
  }

  markIntroSeen(): GameState {
    this.state = {
      ...this.state,
      flags: { ...this.state.flags, introSeen: true },
      paused: false,
    };
    return this.state;
  }

  build(moduleId: ModuleId): ActionResult {
    const result = buildModule(this.state, moduleId);
    this.state = this.afterChange(result.state);
    return { ...result, state: this.state };
  }

  harvest(): ActionResult {
    const result = harvestWoodlot(this.state);
    this.state = this.afterChange(result.state);
    return { ...result, state: this.state };
  }

  chooseNeighbor(choiceId: NeighborChoiceId): ActionResult {
    const result = resolveVisit(this.state, choiceId);
    this.state = this.afterChange(result.state);
    return { ...result, state: this.state };
  }

  tick(): GameState {
    if (this.state.paused || this.state.neighborVisit) return this.state;
    let next = tickHour(this.state, this.rng);
    next = maybeStartVisit(next, this.rng);
    this.state = this.afterChange(next);
    return this.state;
  }

  save(): boolean {
    return this.storage ? saveGame(this.state, this.storage) : saveGame(this.state);
  }

  load(): boolean {
    const loaded = this.storage ? loadGame(this.storage) : loadGame();
    if (!loaded) return false;
    this.state = this.afterChange(loaded);
    return true;
  }

  private afterChange(state: GameState): GameState {
    let next = advanceStory(state);
    next = forceStoryVisit(next);
    return next;
  }
}
