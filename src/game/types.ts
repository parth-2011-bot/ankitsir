export enum GamePhase {
  MENU = 'MENU',
  INTRO = 'INTRO',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  PUZZLE_ELECTRICAL = 'PUZZLE_ELECTRICAL',
  PUZZLE_MANUAL = 'PUZZLE_MANUAL',
  NOTE_READ = 'NOTE_READ',
  CAPTURE_STING = 'CAPTURE_STING',
  EXAM = 'EXAM',
  ENDING_GATE = 'ENDING_GATE',
  ENDING_SUBMITTED = 'ENDING_SUBMITTED',
  ENDING_FAILURE = 'ENDING_FAILURE',
}

export enum TeacherState {
  PATROL = 'PATROL',
  INVESTIGATE = 'INVESTIGATE',
  SEARCH = 'SEARCH',
  CHASE = 'CHASE',
  CAPTURE = 'CAPTURE',
  RETURN_TO_PATROL = 'RETURN_TO_PATROL',
}

export enum FailureEndingId {
  THE_HALLWAY = 'THE_HALLWAY',
  THE_NOTEBOOK = 'THE_NOTEBOOK',
  THE_PHONE_CALL = 'THE_PHONE_CALL',
  THE_CLASSROOM = 'THE_CLASSROOM',
  THE_MISSING_STUDENT = 'THE_MISSING_STUDENT',
}

export type ItemId =
  | 'crowbar'
  | 'staff_key'
  | 'gate_key_brass'
  | 'gate_key_iron'
  | 'gate_key_master'
  | 'lab_manual_raw'
  | 'isopropyl_alcohol'
  | 'blue_pen'
  | 'lab_manual_ready'
  | 'steel_tiffin';

export interface ItemDef {
  id: ItemId;
  name: string;
  shortName: string;
  description: string;
  route: 'A' | 'B' | 'utility';
  droppable: boolean;
}

export const ITEM_DEFS: Record<ItemId, ItemDef> = {
  crowbar: {
    id: 'crowbar',
    name: 'Heavy Crowbar',
    shortName: 'Crowbar',
    description: 'Rusted steel bar from the Storage Room. Strong enough to pry open nailed doors and panel covers.',
    route: 'utility',
    droppable: false,
  },
  staff_key: {
    id: 'staff_key',
    name: 'Staff Room Brass Key',
    shortName: 'Office Key',
    description: 'Tagged "PRINCIPAL". Opens the Principal’s Office on the Ground Floor.',
    route: 'A',
    droppable: false,
  },
  gate_key_brass: {
    id: 'gate_key_brass',
    name: 'Brass Gate Key',
    shortName: 'Brass Key',
    description: 'One of three keys needed for the collapsible Main Gate padlocks.',
    route: 'A',
    droppable: false,
  },
  gate_key_iron: {
    id: 'gate_key_iron',
    name: 'Iron Gate Key',
    shortName: 'Iron Key',
    description: 'Heavy notched padlock key found in the Computer Lab.',
    route: 'A',
    droppable: false,
  },
  gate_key_master: {
    id: 'gate_key_master',
    name: 'Master Gate Key',
    shortName: 'Master Key',
    description: 'The Principal’s heavy master key for the Main Entrance Gate.',
    route: 'A',
    droppable: false,
  },
  lab_manual_raw: {
    id: 'lab_manual_raw',
    name: "Aarav's Lab Manual",
    shortName: 'Lab Manual',
    description: 'Another student’s completed Class 10 Maths Lab Manual. Covered in dust, with Aarav Sharma’s name taped to the front.',
    route: 'B',
    droppable: false,
  },
  isopropyl_alcohol: {
    id: 'isopropyl_alcohol',
    name: 'Isopropyl Alcohol',
    shortName: 'Solvent',
    description: 'A lab bottle labelled Isopropyl Alcohol. Might help lift old sticker ink cleanly in this puzzle.',
    route: 'B',
    droppable: false,
  },
  blue_pen: {
    id: 'blue_pen',
    name: 'Blue Gel Pen',
    shortName: 'Blue Pen',
    description: 'Standard dark-blue gel pen from the Maths Department desk.',
    route: 'B',
    droppable: false,
  },
  lab_manual_ready: {
    id: 'lab_manual_ready',
    name: 'Your Maths Lab Manual',
    shortName: 'Ready Manual',
    description: 'Completely convincing—your name sits neatly on the cover. Approach the teacher and press E to submit it.',
    route: 'B',
    droppable: false,
  },
  steel_tiffin: {
    id: 'steel_tiffin',
    name: 'Steel Tiffin Box',
    shortName: 'Tiffin Box',
    description: 'Noisy stainless-steel lunchbox. Drop it with G to create a distraction and draw the teacher away.',
    route: 'utility',
    droppable: true,
  },
};

export interface NoteData {
  id: string;
  title: string;
  location: string;
  body: string;
}

export type GraphicsQuality = 'low' | 'medium' | 'high';
export type TouchControlsMode = 'auto' | 'on' | 'off';
export type Difficulty = 'easy' | 'normal' | 'hard' | 'nightmare';

export interface DifficultyConfig {
  label: string;
  tagline: string;
  maxCaptures: number;
  patrolSpeed: number;
  chaseSpeed: number;
  speedPerCapture: number;
  sightDist: number;
  hearingMult: number;
  searchDuration: number;
  pauseBonus: number;
  staminaDrain: number;
  staminaRegenMove: number;
  staminaRegenIdle: number;
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  easy: {
    label: 'Easy',
    tagline: 'Slower teacher · 5 chances · Standard escapes',
    maxCaptures: 5,
    patrolSpeed: 1.9,
    chaseSpeed: 3.1,
    speedPerCapture: 0.2,
    sightDist: 9.2,
    hearingMult: 0.55,
    searchDuration: 2.5,
    pauseBonus: 1.6,
    staminaDrain: 0.13,
    staminaRegenMove: 0.24,
    staminaRegenIdle: 0.38,
  },
  normal: {
    label: 'Normal',
    tagline: 'Balanced dread · 3 chances · Harder escapes',
    maxCaptures: 3,
    patrolSpeed: 2.32,
    chaseSpeed: 3.9,
    speedPerCapture: 0.35,
    sightDist: 12.0,
    hearingMult: 0.85,
    searchDuration: 3.4,
    pauseBonus: 0.65,
    staminaDrain: 0.2,
    staminaRegenMove: 0.19,
    staminaRegenIdle: 0.3,
  },
  hard: {
    label: 'Hard',
    tagline: 'Relentless · 2 chances · Hardest escapes',
    maxCaptures: 2,
    patrolSpeed: 2.9,
    chaseSpeed: 4.9,
    speedPerCapture: 0.55,
    sightDist: 15.8,
    hearingMult: 1.25,
    searchDuration: 4.8,
    pauseBonus: -0.4,
    staminaDrain: 0.27,
    staminaRegenMove: 0.14,
    staminaRegenIdle: 0.22,
  },
  nightmare: {
    label: 'Nightmare',
    tagline: 'Pitch-dark school · 1 chance · Hardest escapes',
    maxCaptures: 1,
    patrolSpeed: 3.15,
    chaseSpeed: 5.2,
    speedPerCapture: 0.6,
    sightDist: 17.8,
    hearingMult: 1.4,
    searchDuration: 5.4,
    pauseBonus: -0.55,
    staminaDrain: 0.29,
    staminaRegenMove: 0.13,
    staminaRegenIdle: 0.2,
  },
};

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  mouseSensitivity: number;
  mobileSensitivity: number;
  graphicsQuality: GraphicsQuality;
  brightness: number;
  touchControls: TouchControlsMode;
  difficulty: Difficulty;
}

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.85,
  musicVolume: 0.65,
  sfxVolume: 0.9,
  mouseSensitivity: 1.0,
  mobileSensitivity: 1.0,
  graphicsQuality: 'medium',
  brightness: 1.05,
  touchControls: 'auto',
  difficulty: 'normal',
};

export interface ProgressSnapshot {
  inventory: ItemId[];
  collectedIds: string[];
  unlockedDoorIds: string[];
  electricalOpened: boolean;
  electricalSolved: boolean;
  gateLocksOpened: number; // 0..3
  captureCount: number;
  studentName: string;
  lastFailureEnding: FailureEndingId | null;
  usedFailureEndings: FailureEndingId[];
  elapsedSeconds: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  floorLabel: string;
  roomLabel: string;
  stamina: number; // 0..1
  flashlightOn: boolean;
  crouching: boolean;
  hiding: boolean;
  hidingSpotLabel: string | null;
  interactPrompt: string | null;
  interactKind: 'pickup' | 'door' | 'hide' | 'puzzle' | 'submit' | 'note' | 'gate' | 'talk' | null;
  inventory: ItemId[];
  activeNote: NoteData | null;
  captureCount: number;
  maxCaptures: number;
  difficulty: Difficulty;
  npcSpeech: { speaker: string; text: string } | null;
  teacherState: TeacherState;
  teacherDistance: number;
  chaseIntensity: number; // 0..1
  subtitle: string | null;
  objectiveHint: string;
  electricalOpened: boolean;
  electricalSolved: boolean;
  gateLocksOpened: number;
  pointerLocked: boolean;
  activeFailureEnding: FailureEndingId | null;
  studentName: string;
  elapsedSeconds: number;
  hasSave: boolean;
}

export interface ExamQuestion {
  id: string;
  difficulty: 1 | 2;
  topic: 'Arithmetic Progressions' | 'Quadratic Equations' | 'Trigonometry';
  questionText: string;
  hintUnit?: string;
  placeholder: string;
  acceptedAnswers: string[];
  canonicalDisplay: string;
  explanation: string;
  unorderedPair?: boolean; // e.g., two roots "2, 3" === "3, 2"
}
