import { describe, expect, it } from "vitest";
import { createInitialState } from "../src/game/constants";
import { sunFactor, tickHour, tickHours } from "../src/game/simulation";
import { withBuilt, withResources } from "./helpers";

const still = () => 0.1;

describe("simulation", () => {
  it("gives more sun at noon than at night", () => {
    expect(sunFactor(12)).toBeGreaterThan(sunFactor(8));
    expect(sunFactor(22)).toBe(0);
    expect(sunFactor(3)).toBe(0);
  });

  it("lets a solar roof charge energy in daylight", () => {
    const start = withBuilt({ frame: true, solarRoof: true }, withResources({ energy: 4 }));
    start.hour = 11;
    start.weather = "sunny";
    const next = tickHour(start, still);
    expect(next.resources.energy).toBeGreaterThan(start.resources.energy);
  });

  it("does not charge solar energy at night", () => {
    const start = withBuilt({ frame: true, solarRoof: true }, withResources({ energy: 8 }));
    start.hour = 21;
    start.weather = "sunny";
    const next = tickHour(start, still);
    expect(next.resources.energy).toBeLessThan(start.resources.energy);
  });

  it("fills the cistern when it rains", () => {
    const start = withBuilt({ frame: true, cistern: true }, withResources({ water: 10 }));
    start.hour = 9;
    start.weather = "rain";
    const next = tickHour(start, still);
    expect(next.resources.water).toBeGreaterThan(10);
  });

  it("makes the vertical garden spend water and soil to grow food", () => {
    const start = withBuilt(
      { frame: true, verticalGarden: true },
      withResources({ water: 20, soil: 8, food: 2 }),
    );
    start.hour = 9;
    const next = tickHour(start, still);
    expect(next.resources.water).toBeLessThan(20);
    expect(next.resources.soil).toBeLessThan(8);
    expect(next.resources.food).toBeGreaterThan(2);
    expect(next.flags.gardenStressed).toBe(false);
  });

  it("stresses the garden when water is gone", () => {
    const start = withBuilt(
      { frame: true, verticalGarden: true },
      withResources({ water: 0.2, soil: 8, food: 2 }),
    );
    const next = tickHour(start, still);
    expect(next.flags.gardenStressed).toBe(true);
    expect(next.resources.food).toBe(2);
  });

  it("rebuilds soil in the compost bay", () => {
    const start = withBuilt({ frame: true, compostBay: true }, withResources({ soil: 5, food: 3 }));
    const next = tickHour(start, still);
    expect(next.resources.soil).toBeGreaterThan(5);
  });

  it("marks a surviving night when the solar roof keeps a reserve", () => {
    let state = withBuilt({ frame: true, solarRoof: true }, withResources({ energy: 10 }));
    state = { ...state, hour: 20, weather: "cloudy" };
    state = tickHour(state, still);
    expect(state.hour).toBe(21);
    expect(state.flags.survivedDarkEvening).toBe(true);
    expect(state.resources.energy).toBeGreaterThanOrEqual(2);
  });

  it("advances the calendar after midnight", () => {
    const start = createInitialState();
    start.hour = 23;
    const next = tickHours(start, 1, still);
    expect(next.day).toBe(2);
    expect(next.hour).toBe(0);
  });
});
