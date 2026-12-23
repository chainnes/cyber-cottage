import { MODULE_ORDER, MODULES, NEIGHBORS, RESOURCE_CAPS } from "../game/constants";
import { canBuild, formatCost } from "../game/resources";
import { formatClock } from "../game/simulation";
import { CHAPTERS, chapterProgress, currentChapter, storyComplete } from "../game/story";
import type { GameState, ModuleId, NeighborChoiceId, ResourceId } from "../game/types";

const RESOURCE_LABELS: Record<ResourceId, string> = {
  energy: "Energy",
  water: "Water",
  soil: "Soil",
  timber: "Timber",
  food: "Food",
  trust: "Trust",
  biodiversity: "Life",
};

export interface OverlayHandlers {
  onBuild: (moduleId: ModuleId) => void;
  onHarvest: () => void;
  onPauseToggle: () => void;
  onSpeed: () => void;
  onSave: () => void;
  onLoad: () => void;
  onReset: () => void;
  onStart: () => void;
  onNeighborChoice: (choiceId: NeighborChoiceId) => void;
}

export class Overlay {
  private readonly resourcesEl = must("#resources");
  private readonly clockEl = must("#clock");
  private readonly weatherEl = must("#weather");
  private readonly chapterKicker = must("#chapter-kicker");
  private readonly chapterTitle = must("#chapter-title");
  private readonly chapterProblem = must("#chapter-problem");
  private readonly chapterGuide = must("#chapter-guide");
  private readonly chapterHint = must("#chapter-hint");
  private readonly objectivesEl = must("#objectives");
  private readonly buildList = must("#build-list");
  private readonly statusLine = must("#status-line");
  private readonly logEl = must("#log");
  private readonly pauseBtn = must<HTMLButtonElement>("#pause-btn");
  private readonly speedBtn = must<HTMLButtonElement>("#speed-btn");
  private readonly introModal = must("#intro-modal");
  private readonly neighborModal = must("#neighbor-modal");
  private readonly neighborRole = must("#neighbor-role");
  private readonly neighborTitle = must("#neighbor-title");
  private readonly neighborGreeting = must("#neighbor-greeting");
  private readonly neighborChoices = must("#neighbor-choices");

  constructor(private readonly handlers: OverlayHandlers) {
    must("#harvest-btn").addEventListener("click", () => handlers.onHarvest());
    this.pauseBtn.addEventListener("click", () => handlers.onPauseToggle());
    this.speedBtn.addEventListener("click", () => handlers.onSpeed());
    must("#save-btn").addEventListener("click", () => handlers.onSave());
    must("#load-btn").addEventListener("click", () => handlers.onLoad());
    must("#reset-btn").addEventListener("click", () => handlers.onReset());
    must("#start-btn").addEventListener("click", () => handlers.onStart());
    must("#toggle-story").addEventListener("click", () => this.togglePanel("story"));
    must("#toggle-build").addEventListener("click", () => this.togglePanel("build"));
  }

  private togglePanel(which: "story" | "build"): void {
    const story = must("#story-panel");
    const build = must("#build-panel");
    if (which === "story") {
      story.classList.toggle("open");
      build.classList.remove("open");
    } else {
      build.classList.toggle("open");
      story.classList.remove("open");
    }
  }

  setStatus(message: string): void {
    this.statusLine.textContent = message;
  }

  render(state: GameState): void {
    this.clockEl.textContent = formatClock(state.day, state.hour);
    this.weatherEl.textContent = weatherLabel(state.weather, state.hour);
    this.pauseBtn.textContent = state.paused ? "Resume" : "Pause";
    this.speedBtn.textContent = `Speed ${state.speed}x`;
    this.renderResources(state);
    this.renderStory(state);
    this.renderBuild(state);
    this.renderLog(state);
    this.introModal.classList.toggle("hidden", state.flags.introSeen);
    this.renderNeighbor(state);
  }

  private renderResources(state: GameState): void {
    const ids = Object.keys(RESOURCE_LABELS) as ResourceId[];
    this.resourcesEl.innerHTML = ids
      .map((id) => {
        const value = state.resources[id];
        const cap = RESOURCE_CAPS[id];
        const pct = Math.max(0, Math.min(100, (value / cap) * 100));
        return `<li><span>${RESOURCE_LABELS[id]}</span><strong>${formatNumber(value)}</strong><div class="meter"><i style="width:${pct}%"></i></div></li>`;
      })
      .join("");
  }

  private renderStory(state: GameState): void {
    if (storyComplete(state)) {
      this.chapterKicker.textContent = "Cottage complete";
      this.chapterTitle.textContent = "A Living Hollow";
      this.chapterProblem.textContent =
        "The loops are running: sun to energy, rain to water, scraps to soil, and neighbors to trust.";
      this.chapterGuide.textContent =
        "Mira: Keep tending the cottage. Save if you want to return, or start a new game and try a thriftier path.";
      this.chapterHint.textContent = "You can still harvest, host visitors, and watch the day cycle.";
      this.objectivesEl.innerHTML = "<li class='done'>All story chapters complete</li>";
      return;
    }

    const chapter = currentChapter(state);
    if (!chapter) return;
    const progress = chapterProgress(state);
    this.chapterKicker.textContent = `Chapter ${state.chapterIndex + 1} of ${CHAPTERS.length} · ${progress.done}/${progress.total}`;
    this.chapterTitle.textContent = chapter.title;
    this.chapterProblem.textContent = chapter.problem;
    this.chapterGuide.textContent = `Mira: ${chapter.guide}`;
    this.chapterHint.textContent = chapter.hint;
    this.objectivesEl.innerHTML = chapter.objectives
      .map((objective) => {
        const done = objective.check(state);
        return `<li class="${done ? "done" : ""}">${objective.label}</li>`;
      })
      .join("");
  }

  private renderBuild(state: GameState): void {
    this.buildList.innerHTML = "";
    for (const id of MODULE_ORDER) {
      const module = MODULES[id];
      const check = canBuild(state, id);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `build-card${check.ok ? " ready" : ""}`;
      button.disabled = state.built[id] || !check.ok;
      button.innerHTML = `<strong>${module.name}</strong><small>${module.summary}</small><small>${
        state.built[id] ? "Already built" : `${formatCost(module.cost)} · ${check.reason}`
      }</small>`;
      button.addEventListener("click", () => this.handlers.onBuild(id));
      this.buildList.append(button);
    }
  }

  private renderLog(state: GameState): void {
    this.logEl.innerHTML = state.log.slice(0, 5).map((line) => `<li>${escapeHtml(line)}</li>`).join("");
  }

  private renderNeighbor(state: GameState): void {
    if (!state.neighborVisit) {
      this.neighborModal.classList.add("hidden");
      return;
    }
    const neighbor = NEIGHBORS[state.neighborVisit.neighborId];
    this.neighborModal.classList.remove("hidden");
    this.neighborRole.textContent = neighbor.role;
    this.neighborTitle.textContent = `${neighbor.name} is visiting`;
    this.neighborGreeting.textContent = neighbor.greeting;
    this.neighborChoices.innerHTML = "";
    for (const choice of neighbor.choices) {
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = `<strong>${choice.label}</strong><small>${choice.detail}</small>`;
      button.addEventListener("click", () => this.handlers.onNeighborChoice(choice.id));
      this.neighborChoices.append(button);
    }
  }
}

function weatherLabel(weather: GameState["weather"], hour: number): string {
  const night = hour < 6 || hour >= 19;
  if (weather === "rain") return night ? "Night rain over the hollow" : "Rain over the hollow";
  if (weather === "cloudy") return night ? "Cloudy night" : "Clouds holding the heat";
  return night ? "Clear night" : "Clear sun";
}

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function must<T extends HTMLElement = HTMLElement>(selector: string): T {
  const el = document.querySelector(selector);
  if (!el) throw new Error(`Missing element ${selector}`);
  return el as T;
}
