import { WEATHER_SOLAR } from "./constants";
import { applyDelta, prependLog, round2 } from "./resources";
import type { GameState, Rng, Weather } from "./types";

export function sunFactor(hour: number): number {
  if (hour < 6 || hour >= 19) return 0;
  if (hour < 8) return 0.35 + (hour - 6) * 0.2;
  if (hour < 11) return 0.75 + (hour - 8) * 0.08;
  if (hour <= 14) return 1;
  if (hour < 17) return 1 - (hour - 14) * 0.12;
  return 0.4 - (hour - 17) * 0.18;
}

export function isNight(hour: number): boolean {
  return hour < 6 || hour >= 19;
}

export function weatherForSlot(day: number, hour: number, rng: Rng = Math.random): Weather {
  const slot = Math.floor(hour / 6);
  const roll = hash01(day * 17 + slot * 31) * 0.65 + rng() * 0.35;
  if (roll > 0.78) return "rain";
  if (roll > 0.48) return "cloudy";
  return "sunny";
}

export function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

export function tickHour(state: GameState, rng: Rng = Math.random): GameState {
  let hour = state.hour + 1;
  let day = state.day;
  let weather = state.weather;
  let harvestedToday = state.flags.harvestedToday;
  const notes: string[] = [];

  if (hour >= 24) {
    hour = 0;
    day += 1;
    harvestedToday = false;
    notes.push(`Dawn of day ${day}.`);
  }

  if (hour % 6 === 0) {
    weather = weatherForSlot(day, hour, rng);
  }

  const sun = sunFactor(hour);
  const solarWeather = WEATHER_SOLAR[weather];
  let delta = {
    energy: 0,
    water: 0,
    soil: 0,
    timber: 0,
    food: 0,
    trust: 0,
    biodiversity: 0,
  };

  if (state.built.solarRoof && sun > 0) {
    delta.energy += round2(1.55 * sun * solarWeather);
  }

  if (state.built.cistern) {
    if (weather === "rain") delta.water += 5.5;
    else if (weather === "cloudy") delta.water += 0.35;
  }

  if (state.built.compostBay) {
    delta.soil += 0.4;
    if (state.resources.food >= 0.2) {
      delta.food -= 0.05;
      delta.soil += 0.15;
    }
  }

  let gardenStressed = false;
  if (state.built.verticalGarden) {
    if (state.resources.water >= 1.1 && state.resources.soil >= 0.12) {
      delta.water -= 1.1;
      delta.soil -= 0.12;
      delta.food += 0.55;
      delta.biodiversity += 0.06;
    } else {
      gardenStressed = true;
      notes.push("The vertical garden is stressed and needs water or soil.");
    }
  }

  if (state.built.greenhouse) {
    if (state.resources.energy + delta.energy >= 0.45 && state.resources.water + delta.water >= 1.4) {
      delta.energy -= 0.45;
      delta.water -= 1.4;
      delta.food += 1.05;
      delta.biodiversity += 0.08;
    } else {
      notes.push("The greenhouse idles without enough energy or water.");
    }
  }

  let cottageDark = false;
  if (state.built.frame && isNight(hour)) {
    if (state.resources.energy + delta.energy >= 0.45) {
      delta.energy -= 0.45;
    } else {
      cottageDark = true;
      notes.push("Night falls and the cottage stays dark.");
    }
  }

  if (hour % 6 === 0) {
    if (state.resources.food + delta.food >= 0.35) {
      delta.food -= 0.35;
    } else {
      delta.trust -= 0.4;
      notes.push("The pantry is thin. Trust slips a little.");
    }
  }

  const resources = applyDelta(state.resources, delta);
  const survivedDarkEvening =
    state.flags.survivedDarkEvening ||
    (state.built.solarRoof && hour === 21 && resources.energy >= 2);

  const timeLabel = `Day ${day}, ${String(hour).padStart(2, "0")}:00`;
  const logLine =
    notes.length > 0
      ? `${timeLabel}. ${notes[0]}`
      : `${timeLabel}. ${weatherLog(weather, hour)}`;

  return {
    ...state,
    day,
    hour,
    weather,
    resources,
    flags: {
      ...state.flags,
      harvestedToday,
      gardenStressed,
      cottageDark,
      survivedDarkEvening,
    },
    log: prependLog(state.log, logLine),
  };
}

export function tickHours(state: GameState, hours: number, rng: Rng = Math.random): GameState {
  let next = state;
  for (let i = 0; i < hours; i += 1) {
    next = tickHour(next, rng);
  }
  return next;
}

export function formatClock(day: number, hour: number): string {
  return `Day ${day} · ${String(hour).padStart(2, "0")}:00`;
}

export function weatherLog(weather: GameState["weather"], hour: number): string {
  const night = isNight(hour);
  if (weather === "rain") return night ? "Night rain is falling." : "Rain is falling.";
  if (weather === "cloudy") return night ? "The night is cloudy." : "Clouds cover the hollow.";
  return night ? "The night sky is clear." : "The sun is clear.";
}
