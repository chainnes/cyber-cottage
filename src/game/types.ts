export const SAVE_VERSION = 1;
export const SAVE_KEY = "cyber-cottage-save-v1";

export type ResourceId =
  | "energy"
  | "water"
  | "soil"
  | "timber"
  | "food"
  | "trust"
  | "biodiversity";

export type ModuleId =
  | "frame"
  | "solarRoof"
  | "cistern"
  | "verticalGarden"
  | "compostBay"
  | "greenhouse";

export type Weather = "sunny" | "cloudy" | "rain";

export type NeighborId = "juniper" | "oak" | "sol";

export type NeighborChoiceId = "shareWater" | "shareFood" | "shareTimber" | "decline";

export interface Resources {
  energy: number;
  water: number;
  soil: number;
  timber: number;
  food: number;
  trust: number;
  biodiversity: number;
}

export interface BuiltModules {
  frame: boolean;
  solarRoof: boolean;
  cistern: boolean;
  verticalGarden: boolean;
  compostBay: boolean;
  greenhouse: boolean;
}

export interface NeighborVisit {
  neighborId: NeighborId;
  arrivedOnDay: number;
}

export interface GameFlags {
  survivedDarkEvening: boolean;
  gardenStressed: boolean;
  cottageDark: boolean;
  neighborResolved: boolean;
  harvestedToday: boolean;
  introSeen: boolean;
}

export interface GameState {
  version: number;
  day: number;
  hour: number;
  weather: Weather;
  resources: Resources;
  built: BuiltModules;
  chapterIndex: number;
  completedChapters: string[];
  flags: GameFlags;
  neighborVisit: NeighborVisit | null;
  log: string[];
  paused: boolean;
  speed: 1 | 2 | 4;
}

export interface ModuleDefinition {
  id: ModuleId;
  name: string;
  summary: string;
  cost: Partial<Resources>;
  requires: ModuleId[];
  plotLabel: string;
}

export interface StoryObjective {
  id: string;
  label: string;
  check: (state: GameState) => boolean;
}

export interface StoryChapter {
  id: string;
  title: string;
  problem: string;
  guide: string;
  hint: string;
  objectives: StoryObjective[];
  reward?: Partial<Resources>;
  completeNote: string;
}

export interface NeighborDefinition {
  id: NeighborId;
  name: string;
  role: string;
  greeting: string;
  choices: NeighborChoice[];
}

export interface NeighborChoice {
  id: NeighborChoiceId;
  label: string;
  detail: string;
  cost?: Partial<Resources>;
  reward?: Partial<Resources>;
  trustDelta: number;
}

export interface ActionResult {
  ok: boolean;
  state: GameState;
  message: string;
}

export type Rng = () => number;
