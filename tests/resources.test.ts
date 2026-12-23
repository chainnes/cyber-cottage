import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/game/constants";
import { buildModule, canAfford, canBuild, harvestWoodlot } from "../src/game/resources";

describe("resource spending", () => {
  it("starts with limited stores that cannot raise every module at once", () => {
    const state = createInitialState();
    expect(state.resources.timber).toBe(16);
    expect(state.resources.energy).toBe(6);
    expect(state.resources.water).toBe(28);
    expect(state.resources.soil).toBe(8);

    const framed = buildModule(state, "frame").state;
    const powered = buildModule(framed, "solarRoof").state;
    const watered = buildModule(powered, "cistern").state;
    expect(watered.resources.timber).toBe(0);
    expect(canBuild(watered, "compostBay").ok).toBe(false);
    expect(canBuild(watered, "verticalGarden").ok).toBe(false);
    expect(canBuild(watered, "greenhouse").ok).toBe(false);
  });

  it("refuses a build the player cannot afford", () => {
    const state = createInitialState();
    state.resources.timber = 2;
    const result = buildModule(state, "frame");
    expect(result.ok).toBe(false);
    expect(result.state.built.frame).toBe(false);
    expect(result.state.resources.timber).toBe(2);
  });

  it("deducts the listed cost when a module is built", () => {
    const result = buildModule(createInitialState(), "frame");
    expect(result.ok).toBe(true);
    expect(result.state.built.frame).toBe(true);
    expect(result.state.resources.timber).toBe(9);
  });

  it("requires earlier modules before later ones", () => {
    const check = canBuild(createInitialState(), "solarRoof");
    expect(check.ok).toBe(false);
    expect(check.reason).toMatch(/Cottage Frame/);
  });

  it("lets the woodlot restore timber once per day", () => {
    const first = harvestWoodlot(createInitialState());
    expect(first.ok).toBe(true);
    expect(first.state.resources.timber).toBe(18);
    expect(first.state.resources.energy).toBe(5);

    const second = harvestWoodlot(first.state);
    expect(second.ok).toBe(false);
    expect(second.state.resources.timber).toBe(18);
  });

  it("detects missing costs without mutating stores", () => {
    expect(canAfford({ ...createInitialState().resources, water: 3 }, { water: 8 })).toBe(false);
  });
});
