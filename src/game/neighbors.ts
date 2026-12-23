import { NEIGHBOR_ORDER, NEIGHBORS } from "./constants";
import { applyDelta, canAfford, prependLog } from "./resources";
import type {
  ActionResult,
  GameState,
  NeighborChoiceId,
  NeighborId,
  Rng,
} from "./types";

export function maybeStartVisit(state: GameState, rng: Rng = Math.random): GameState {
  if (state.neighborVisit) return state;
  if (!state.built.frame) return state;
  if (state.chapterIndex < 4) return state;
  if (state.hour !== 10 && state.hour !== 16) return state;

  const storyVisitPending = state.chapterIndex === 4 && !state.flags.neighborResolved;
  if (!storyVisitPending && rng() > 0.55) return state;

  const neighborId = pickNeighbor(state, rng);
  return {
    ...state,
    paused: true,
    neighborVisit: { neighborId, arrivedOnDay: state.day },
    log: prependLog(state.log, `${NEIGHBORS[neighborId].name} is at the gate.`),
  };
}

export function forceStoryVisit(state: GameState): GameState {
  if (state.chapterIndex !== 4 || state.flags.neighborResolved || state.neighborVisit) {
    return state;
  }
  if (!state.built.frame) return state;
  return {
    ...state,
    paused: true,
    neighborVisit: { neighborId: "juniper", arrivedOnDay: state.day },
    log: prependLog(state.log, "Juniper is at the gate with empty watering cans."),
  };
}

export function resolveVisit(state: GameState, choiceId: NeighborChoiceId): ActionResult {
  if (!state.neighborVisit) {
    return { ok: false, state, message: "No neighbor is visiting." };
  }

  const neighbor = NEIGHBORS[state.neighborVisit.neighborId];
  const choice = neighbor.choices.find((entry) => entry.id === choiceId);
  if (!choice) {
    return { ok: false, state, message: "That choice is not available." };
  }
  if (choice.cost && !canAfford(state.resources, choice.cost)) {
    return { ok: false, state, message: "You cannot spare that right now." };
  }

  let resources = state.resources;
  if (choice.cost) {
    const spent = Object.fromEntries(
      Object.entries(choice.cost).map(([id, value]) => [id, -(value ?? 0)]),
    );
    resources = applyDelta(resources, spent);
  }
  if (choice.reward) {
    resources = applyDelta(resources, choice.reward);
  }
  resources = applyDelta(resources, { trust: choice.trustDelta });

  const next: GameState = {
    ...state,
    resources,
    neighborVisit: null,
    flags: { ...state.flags, neighborResolved: true },
    log: prependLog(state.log, `${neighbor.name}: ${choice.detail}`),
  };

  return { ok: true, state: next, message: choice.detail };
}

function pickNeighbor(state: GameState, rng: Rng): NeighborId {
  if (!state.flags.neighborResolved) return "juniper";
  const index = Math.floor(rng() * NEIGHBOR_ORDER.length) % NEIGHBOR_ORDER.length;
  return NEIGHBOR_ORDER[index];
}
