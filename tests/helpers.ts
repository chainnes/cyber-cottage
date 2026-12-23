import { createInitialState } from "../src/game/constants";
import type { GameState } from "../src/game/types";

export function withBuilt(
  partial: Partial<GameState["built"]>,
  state: GameState = createInitialState(),
): GameState {
  return {
    ...state,
    built: { ...state.built, ...partial },
  };
}

export function withResources(
  partial: Partial<GameState["resources"]>,
  state: GameState = createInitialState(),
): GameState {
  return {
    ...state,
    resources: { ...state.resources, ...partial },
  };
}

export class MemoryStorage {
  private data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}
