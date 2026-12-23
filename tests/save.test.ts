import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/game/constants";
import { GameEngine } from "../src/game/engine";
import { deserializeState, loadGame, saveGame, serializeState } from "../src/game/save";
import { MemoryStorage, withBuilt } from "./helpers";

describe("save and load", () => {
  it("round-trips a cottage through JSON", () => {
    const state = withBuilt({ frame: true, solarRoof: true });
    state.day = 3;
    state.hour = 16;
    state.resources.water = 22.5;
    const restored = deserializeState(serializeState(state));
    expect(restored).not.toBeNull();
    expect(restored?.built.solarRoof).toBe(true);
    expect(restored?.day).toBe(3);
    expect(restored?.resources.water).toBe(22.5);
  });

  it("rejects broken or outdated saves", () => {
    expect(deserializeState("{nope")).toBeNull();
    expect(deserializeState(JSON.stringify({ version: 99 }))).toBeNull();
    expect(deserializeState(JSON.stringify({ ...createInitialState(), hour: 44 }))).toBeNull();
  });

  it("persists through the storage adapter", () => {
    const storage = new MemoryStorage();
    const engine = new GameEngine({ storage, state: withBuilt({ frame: true }) });
    expect(engine.save()).toBe(true);

    const other = new GameEngine({ storage });
    expect(other.load()).toBe(true);
    expect(other.state.built.frame).toBe(true);
  });

  it("returns false when storage is empty", () => {
    const storage = new MemoryStorage();
    expect(loadGame(storage)).toBeNull();
    expect(saveGame(createInitialState(), storage)).toBe(true);
    expect(loadGame(storage)?.day).toBe(1);
  });
});
