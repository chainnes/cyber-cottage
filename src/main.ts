import "./style.css";
import { GameEngine } from "./game/engine";
import { hasSave } from "./game/save";
import { CottageWorld } from "./scene/world";
import { Overlay } from "./ui/overlay";
import type { ModuleId } from "./game/types";

const canvas = document.querySelector<HTMLCanvasElement>("#scene");
if (!canvas) {
  throw new Error("Missing scene canvas");
}

const engine = new GameEngine();
if (hasSave()) {
  engine.load();
}

const overlay = new Overlay({
  onBuild: (moduleId) => applyBuild(moduleId),
  onHarvest: () => {
    const result = engine.harvest();
    overlay.setStatus(result.message);
    refresh();
  },
  onPauseToggle: () => {
    engine.setPaused(!engine.state.paused);
    refresh();
  },
  onSpeed: () => {
    const next = engine.state.speed === 1 ? 2 : engine.state.speed === 2 ? 4 : 1;
    engine.setSpeed(next);
    refresh();
  },
  onSave: () => {
    overlay.setStatus(engine.save() ? "Cottage saved in this browser." : "Save failed.");
  },
  onLoad: () => {
    overlay.setStatus(engine.load() ? "Loaded the saved cottage." : "No valid save found.");
    refresh();
  },
  onReset: () => {
    engine.reset();
    overlay.setStatus("A fresh plot is ready.");
    refresh();
  },
  onStart: () => {
    engine.markIntroSeen();
    overlay.setStatus("Mira: Raise the cottage frame first, then watch every resource you spend.");
    refresh();
  },
  onNeighborChoice: (choiceId) => {
    const result = engine.chooseNeighbor(choiceId);
    overlay.setStatus(result.message);
    refresh();
  },
});

const world = new CottageWorld(canvas, (moduleId) => applyBuild(moduleId));

function applyBuild(moduleId: ModuleId): void {
  const result = engine.build(moduleId);
  overlay.setStatus(result.message);
  refresh();
}

function refresh(): void {
  overlay.render(engine.state);
  world.sync(engine.state);
}

refresh();

const HOUR_MS = 1400;
let accumulator = 0;
let last = performance.now();

function loop(now: number): void {
  const delta = now - last;
  last = now;
  if (!engine.state.paused && !engine.state.neighborVisit && engine.state.flags.introSeen) {
    accumulator += delta * engine.state.speed;
    while (accumulator >= HOUR_MS) {
      accumulator -= HOUR_MS;
      engine.tick();
      refresh();
    }
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
