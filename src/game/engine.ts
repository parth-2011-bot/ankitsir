import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SchoolAudioEngine } from './audio';
import { PlayerInputController } from './controls';
import {
  buildStructuralWalls,
  buildWaypoints,
  CORRIDOR_HALF_Z,
  DOORS,
  ELECTRICAL_PANEL_POS,
  FLOOR_H,
  getFloorHeightAt,
  getFloorIndex,
  getRoomAt,
  HALF_W,
  HIDING_SPOTS,
  HidingSpotSpec,
  ITEM_SPAWNS,
  MAIN_GATE_POS,
  NOTE_SPAWNS,
  OUTER_Z,
  ROOMS,
  SCHOOL_LIGHTS,
  WALL_H,
  WaypointNode,
} from './schoolLayout';
import { createSchoolTextures, SchoolTextureLibrary } from './textures';
import {
  DEFAULT_SETTINGS,
  DIFFICULTY_CONFIG,
  FailureEndingId,
  GamePhase,
  GameSettings,
  HudSnapshot,
  ITEM_DEFS,
  ItemId,
  NoteData,
  ProgressSnapshot,
  TeacherState,
} from './types';

const TEACHER_PNG_URL = '/assets/aistudio/ankit_b3a86eab.png';
const SAVE_KEY = 'missing_lab_manual_save_v1';
const SETTINGS_KEY = 'missing_lab_manual_settings_v1';

// Pre-allocated math helpers to avoid per-frame GC
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _targetPos = new THREE.Vector3();

interface DoorRuntime {
  id: string;
  floor: number;
  cx: number;
  cz: number;
  width: number;
  hingeSign: 1 | -1;
  label: string;
  lockedBy?: 'staff_key' | 'crowbar_boards';
  unlocked: boolean;
  open: boolean;
  angle: number;
  targetAngle: number;
  pivot: THREE.Group;
  boardsGroup?: THREE.Group;
}

interface ItemPickupRuntime {
  id: string;
  itemId: ItemId;
  floor: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  collected: boolean;
}

interface NoteRuntime {
  note: NoteData;
  floor: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
}

interface FixtureRuntime {
  baseIntensity: number;
  color: number;
  distance: number;
  bulbMat?: THREE.MeshBasicMaterial;
  worldPos: THREE.Vector3;
  flicker: boolean;
  emergency: boolean;
  phase: number;
  currentIntensity: number;
}

interface NoiseTrapRuntime {
  floor: number;
  x: number;
  z: number;
  kind: 'bucket' | 'creak';
  cooldown: number;
}

interface ColliderBox {
  floor: number; // -1 = all
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  isWall?: boolean;
  doorId?: string;
  hidingSpotId?: string;
}

interface ActiveNoise {
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class MissingLabManualEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: SchoolTextureLibrary;
  private audio = new SchoolAudioEngine();
  private isSoftwareGl = false;

  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private hudTimer = 0;

  // Game State
  private phase: GamePhase = GamePhase.MENU;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private elapsedSeconds = 0;
  private captureCount = 0;
  private studentName = 'You (Class X-A)';
  private lastFailureEnding: FailureEndingId | null = null;
  private usedFailureEndings: FailureEndingId[] = [];
  private activeFailureEnding: FailureEndingId | null = null;

  // Player
  private playerPos = new THREE.Vector3(0, 0, 7.6);
  private playerVelX = 0;
  private playerVelZ = 0;
  private currentEyeH = 1.62;
  private baseFov = 64;
  private currentFov = 64;
  private playerYaw = 0; // 0 looks toward -Z (North down the corridor!)
  private playerPitch = 0;
  private stamina = 1;
  private flashlightOn = true;
  private crouching = false;
  private hidingSpot: HidingSpotSpec | null = null;
  private hidingEnterTime = 0;
  private wasSeenEnteringHiding = false;
  private headBobPhase = 0;
  private stepAccum = 0;
  private pointerLocked = false;
  private externalPause = false;
  private controls!: PlayerInputController;
  private lastHudKey = '';
  private lastHudStamina = -1;
  private lastHudPhase: GamePhase | null = null;

  // Well-lit school with flickering overhead fluorescent lights (NO SpotLight for maximum FPS!)
  private ambientHemi!: THREE.HemisphereLight;
  private ambientBase!: THREE.AmbientLight;
  private pooledTubeLight!: THREE.PointLight;
  private pooledEmergLight!: THREE.PointLight;
  private fixtures: FixtureRuntime[] = [];
  private noiseTraps: NoiseTrapRuntime[] = [];
  private trapCooldown = 0;
  private baseHemiIntensity = 1.12;
  private baseAmbientIntensity = 0.48;
  private powerDipFactor = 1.0;

  // World collections (floor-bucketed colliders + O(1) door lookup!)
  private colliders: ColliderBox[] = [];
  private collidersByFloor: ColliderBox[][] = [[], [], []];
  private doors: DoorRuntime[] = [];
  private doorMap = new Map<string, DoorRuntime>();
  private items: ItemPickupRuntime[] = [];
  private notes: NoteRuntime[] = [];
  private waypoints: WaypointNode[] = [];
  private ceilingFans: THREE.Group[] = [];
  private screenShake = 0;

  // Special interactive props
  private electricalOpened = false;
  private electricalSolved = false;
  private electricalCover!: THREE.Mesh;
  private electricalLedMat!: THREE.MeshBasicMaterial;
  private gateLocksOpened = 0;
  private gateLeftPanel!: THREE.Group;
  private gateRightPanel!: THREE.Group;
  private gateLockMeshes: THREE.Mesh[] = [];
  private gateOpenAnim = 0;

  // Inventory & Progression
  private inventory: ItemId[] = [];
  private collectedIds = new Set<string>();
  private activeNote: NoteData | null = null;

  // Teacher Antagonist (2D Billboard Sprite in 3D World!)
  private teacherGroup!: THREE.Group;
  private teacherMesh!: THREE.Mesh;
  private teacherMat!: THREE.MeshLambertMaterial;
  private teacherExamMesh!: THREE.Mesh;
  private teacherBloodDecal!: THREE.Mesh;
  private teacherExamBloodDecal!: THREE.Mesh;
  private teacherPos = new THREE.Vector3(0, 0, -10.5);
  private teacherState: TeacherState = TeacherState.PATROL;
  private teacherPath: WaypointNode[] = [];
  private teacherPauseTimer = 0;
  private teacherSearchTimer = 0;
  private teacherLastSeenPlayer = new THREE.Vector3();
  private teacherFootstepTimer = 0;
  private teacherStuckTimer = 0;
  private teacherLastCheckPos = new THREE.Vector3();
  private teacherWhisperTimer = 28;
  private teacherScale = 2.12;
  private teacherYOffset = 1.08;
  private teacherExamStage = new THREE.Group();
  private teacherMenuPhase = 0;

  // Nightmare gore layer & cutscene props
  private nightmareGoreGroup = new THREE.Group();
  private cutsceneManualProp: THREE.Group | null = null;
  private cutscenePhoneGlow: THREE.MeshBasicMaterial | null = null;

  // Class 10-A Student NPC
  private npcGroup: THREE.Group | null = null;
  private npcHead: THREE.Group | null = null;
  private npcPos = new THREE.Vector3(-7.6, 0, 9.8);
  private npcSpeech: { speaker: string; text: string } | null = null;
  private npcSpeechTimer = 0;
  private lastNpcLineIdx = -1;

  // Ambient sound timers
  private ambientStingTimer = 12;
  private subtitleText: string | null = null;
  private subtitleTimer = 0;
  private endingTimer = 0;
  private captureStingTimer = 0;

  // Dynamic raycast target info
  private currentInteractPrompt: string | null = null;
  private currentInteractKind: HudSnapshot['interactKind'] = null;
  private currentInteractAction: (() => void) | null = null;

  // Bound event listeners
  private onResizeBound = () => this.handleResize();
  private onContextLostBound = (e: Event) => {
    e.preventDefault();
  };

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.loadSettings();
    this.isSoftwareGl = detectSoftwareGl();
    this.initRendererAndScene();
    this.waypoints = buildWaypoints();
    this.buildSchoolWorld();
    this.buildExamStage();
    this.buildTeacherBillboard();
    this.attachEvents();
    this.applySettings(this.settings);
    this.resetTeacherForMenu();
    this.lastTime = performance.now();
    this.pushHud();
    this.scheduleNextFrame();
  }

  private loadSettings(): void {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<GameSettings>;
        this.settings = { ...DEFAULT_SETTINGS, ...parsed };
      }
    } catch {
      // ignore storage errors
    }
  }

  public saveSettings(next: GameSettings): void {
    this.settings = { ...next };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // ignore
    }
    this.applySettings(this.settings);
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public hasSave(): boolean {
    try {
      return Boolean(localStorage.getItem(SAVE_KEY));
    } catch {
      return false;
    }
  }

  private saveProgress(): void {
    if (
      this.phase === GamePhase.MENU ||
      this.phase === GamePhase.ENDING_FAILURE ||
      this.phase === GamePhase.ENDING_GATE ||
      this.phase === GamePhase.ENDING_SUBMITTED
    ) {
      return;
    }
    const data: ProgressSnapshot = {
      inventory: [...this.inventory],
      collectedIds: Array.from(this.collectedIds),
      unlockedDoorIds: this.doors.filter((d) => d.unlocked).map((d) => d.id),
      electricalOpened: this.electricalOpened,
      electricalSolved: this.electricalSolved,
      gateLocksOpened: this.gateLocksOpened,
      captureCount: this.captureCount,
      studentName: this.studentName,
      lastFailureEnding: this.lastFailureEnding,
      usedFailureEndings: [...this.usedFailureEndings],
      elapsedSeconds: this.elapsedSeconds,
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // ignore
    }
  }

  private clearSave(): void {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      // ignore
    }
  }

  private applySettings(s: GameSettings): void {
    this.audio.applySettings(s);
    const isNightmare = s.difficulty === 'nightmare';
    if (this.renderer) {
      const cap = this.isSoftwareGl
        ? 0.72
        : s.graphicsQuality === 'low'
        ? 0.72
        : s.graphicsQuality === 'medium'
        ? Math.min(window.devicePixelRatio || 1, 1.0)
        : Math.min(window.devicePixelRatio || 1, 1.5);
      this.renderer.setPixelRatio(cap);
      this.renderer.toneMappingExposure = (isNightmare ? 0.82 : 0.85) + 0.30 * s.brightness;
      this.renderer.shadowMap.enabled = false;
    }
    if (this.scene) {
      const bgHex = isNightmare ? 0x0d0b0c : 0x11171a;
      this.scene.background = new THREE.Color(bgHex);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(bgHex);
        this.scene.fog.density = isNightmare ? 0.030 : 0.028;
      }
    }
    this.baseHemiIntensity = (isNightmare ? 0.88 : 1.05) * s.brightness;
    this.baseAmbientIntensity = (isNightmare ? 0.36 : 0.44) * s.brightness;
    if (this.ambientHemi) {
      this.ambientHemi.color.setHex(isNightmare ? 0xc2b2b4 : 0xc8d6c9);
      this.ambientHemi.groundColor.setHex(isNightmare ? 0x3b2c2d : 0x464e49);
      this.ambientHemi.intensity = this.baseHemiIntensity;
    }
    if (this.ambientBase) {
      this.ambientBase.color.setHex(isNightmare ? 0x7a6869 : 0x7c8a82);
      this.ambientBase.intensity = this.baseAmbientIntensity;
    }
    this.nightmareGoreGroup.visible = isNightmare;
    if (this.teacherBloodDecal) this.teacherBloodDecal.visible = isNightmare;
    if (this.teacherExamBloodDecal) this.teacherExamBloodDecal.visible = isNightmare;
  }

  private initRendererAndScene(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.LinearToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.7 : 0.9);
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x11171a);
    // Eerie cold fluorescent corridor mist — properly visible, still creepy far down halls
    this.scene.fog = new THREE.FogExp2(0x11171a, 0.028);

    const aspect = w / Math.max(1, h);
    this.baseFov = this.computeBaseFov(aspect);
    this.currentFov = this.baseFov;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.1, 56);
    this.scene.add(this.camera);

    // Properly lit after-hours school: cool sterile fluorescent wash (zero torch needed!)
    this.ambientHemi = new THREE.HemisphereLight(0xc8d6c9, 0x464e49, this.baseHemiIntensity);
    this.scene.add(this.ambientHemi);

    this.ambientBase = new THREE.AmbientLight(0x7c8a82, this.baseAmbientIntensity);
    this.scene.add(this.ambientBase);

    // Only 2 pooled dynamic point lights that track the closest ceiling/emergency fixtures
    this.pooledTubeLight = new THREE.PointLight(0xdce8d5, 10, 18, 1.5);
    this.scene.add(this.pooledTubeLight);
    this.pooledEmergLight = new THREE.PointLight(0xb02822, 6, 13, 1.7);
    this.scene.add(this.pooledEmergLight);

    this.textures = createSchoolTextures(this.renderer);
  }

  private addBoxCollider(
    floor: number,
    cx: number,
    cz: number,
    w: number,
    d: number,
    height = WALL_H,
    yOffset = 0,
    isWall = true,
    doorId?: string,
    hidingSpotId?: string
  ): void {
    const baseY = floor < 0 ? 0 : floor * FLOOR_H;
    const box: ColliderBox = {
      floor,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      minY: baseY + yOffset,
      maxY: floor < 0 ? FLOOR_H * 3 : baseY + yOffset + height,
      isWall,
      doorId,
      hidingSpotId,
    };
    this.colliders.push(box);
    if (floor >= 0 && floor < 3) {
      this.collidersByFloor[floor].push(box);
    } else {
      for (let f = 0; f < 3; f++) this.collidersByFloor[f].push(box);
    }
  }

  private buildSchoolWorld(): void {
    const mats = {
      corridorWall: new THREE.MeshLambertMaterial({ map: this.textures.wallCorridor }),
      classroomWall: new THREE.MeshLambertMaterial({ map: this.textures.wallClassroom }),
      labWall: new THREE.MeshLambertMaterial({ map: this.textures.wallLab }),
      washroomWall: new THREE.MeshLambertMaterial({ map: this.textures.wallWashroom }),
      railing: new THREE.MeshLambertMaterial({ color: 0x262d2a }),
      boarded: new THREE.MeshLambertMaterial({ map: this.textures.woodDesk }),
      floorTerrazzo: new THREE.MeshLambertMaterial({ map: this.textures.floorTerrazzo }),
      floorClassroom: new THREE.MeshLambertMaterial({ map: this.textures.floorClassroom }),
      floorWashroom: new THREE.MeshLambertMaterial({ map: this.textures.floorWashroom }),
      floorOutdoor: new THREE.MeshLambertMaterial({ map: this.textures.floorOutdoor }),
      ceiling: new THREE.MeshLambertMaterial({ map: this.textures.ceilingPlaster }),
      woodDesk: new THREE.MeshLambertMaterial({ map: this.textures.woodDesk }),
      metalLeg: new THREE.MeshLambertMaterial({ color: 0x1e2224 }),
      doorWood: new THREE.MeshLambertMaterial({ map: this.textures.woodDoor }),
      locker: new THREE.MeshLambertMaterial({ map: this.textures.lockerSteel }),
      chalkboard: new THREE.MeshLambertMaterial({ map: this.textures.chalkboard }),
      noticeBoard: new THREE.MeshLambertMaterial({ map: this.textures.noticeBoard }),
      posterPeriodic: new THREE.MeshLambertMaterial({ map: this.textures.posterPeriodic }),
      posterTrig: new THREE.MeshLambertMaterial({ map: this.textures.posterTrig }),
      posterDiscipline: new THREE.MeshLambertMaterial({ map: this.textures.posterDiscipline }),
      posterTimetable: new THREE.MeshLambertMaterial({ map: this.textures.posterTimetable }),
      bookshelf: new THREE.MeshLambertMaterial({ map: this.textures.bookshelf }),
      windowNight: new THREE.MeshBasicMaterial({ map: this.textures.windowNight }),
      wallClock: new THREE.MeshLambertMaterial({ map: this.textures.wallClock, transparent: true, alphaTest: 0.2 }),
      trophyCase: new THREE.MeshLambertMaterial({ map: this.textures.trophyCase }),
      brass: new THREE.MeshLambertMaterial({ color: 0xb89648, emissive: 0x1c1404 }),
      iron: new THREE.MeshLambertMaterial({ color: 0x2b3034 }),
      concrete: new THREE.MeshLambertMaterial({ color: 0x454742 }),
      trimDark: new THREE.MeshLambertMaterial({ color: 0x1b211f }),
      steel: new THREE.MeshLambertMaterial({ color: 0x9aa4ab }),
      fireRed: new THREE.MeshLambertMaterial({ color: 0x7e1e1a }),
    };

    // ---- 1. Structural Floors & Ceilings ----
    for (let f = 0; f < 3; f++) {
      const y = f * FLOOR_H;

      // Central corridor slab spanning full width including stair landings [-21, 21]
      const corrGeo = new THREE.BoxGeometry(42.2, 0.14, CORRIDOR_HALF_Z * 2 + 0.15);
      const corrFloor = new THREE.Mesh(corrGeo, mats.floorTerrazzo);
      corrFloor.position.set(0, y - 0.07, 0);
      this.scene.add(corrFloor);

      // Room bay slabs (main building X in [-15, 15])
      for (const r of ROOMS.filter((rm) => rm.floor === f)) {
        const w = r.x2 - r.x1;
        const d = r.z2 - r.z1;
        const mat = r.floorStyle === 'terrazzo' ? mats.floorTerrazzo : r.floorStyle === 'washroom' ? mats.floorWashroom : mats.floorClassroom;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), mat);
        slab.position.set((r.x1 + r.x2) / 2, y - 0.07, (r.z1 + r.z2) / 2);
        this.scene.add(slab);
      }

      // Ground floor concrete floor under south unused stair wells + 2F top corridor cover
      if (f === 0) {
        for (const sx of [-18, 18]) {
          const cap = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.14, 10.8), mats.floorClassroom);
          cap.position.set(sx, -0.07, 7.6);
          this.scene.add(cap);
        }
      }

      // Ceilings above main building & corridor (leave stairwells open between floors!)
      const ceilCorridor = new THREE.Mesh(new THREE.BoxGeometry(42.2, 0.12, CORRIDOR_HALF_Z * 2 + 0.2), mats.ceiling);
      ceilCorridor.position.set(0, y + WALL_H, 0);
      this.scene.add(ceilCorridor);

      const ceilNorth = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, 0.12, 10.9), mats.ceiling);
      ceilNorth.position.set(0, y + WALL_H, -7.6);
      this.scene.add(ceilNorth);
      const ceilSouth = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2, 0.12, 10.9), mats.ceiling);
      ceilSouth.position.set(0, y + WALL_H, 7.6);
      this.scene.add(ceilSouth);

      if (f === 2) {
        // Roof over stairwells at top floor
        for (const sx of [-18, 18]) {
          for (const sz of [-7.6, 7.6]) {
            const roof = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.16, 10.9), mats.ceiling);
            roof.position.set(sx, y + WALL_H, sz);
            this.scene.add(roof);
          }
        }
      }
    }

    // ---- 2. Structural Walls (merged per material for massive draw-call reduction!) & Colliders ----
    const wallList = buildStructuralWalls();
    const wallBuckets: Record<string, THREE.BufferGeometry[]> = {
      corridor: [],
      classroom: [],
      lab: [],
      washroom: [],
      railing: [],
    };
    const wallMatMap: Record<string, THREE.Material> = {
      corridor: mats.corridorWall,
      classroom: mats.classroomWall,
      lab: mats.labWall,
      washroom: mats.washroomWall,
      railing: mats.railing,
    };

    for (const w of wallList) {
      const baseY = w.floor < 0 ? 0 : w.floor * FLOOR_H;
      const h = w.height ?? WALL_H;
      const yOff = w.yOffset ?? 0;
      const key =
        w.style === 'classroom' || w.style === 'lab' || w.style === 'washroom' || w.style === 'railing'
          ? w.style
          : 'corridor';

      const geo = new THREE.BoxGeometry(w.w, h, w.d);
      geo.translate(w.cx, baseY + yOff + h / 2, w.cz);
      wallBuckets[key].push(geo);

      if (w.isCollider !== false) {
        this.addBoxCollider(w.floor, w.cx, w.cz, w.w, w.d, h, yOff, true);
      }
    }

    for (const key of Object.keys(wallBuckets)) {
      const list = wallBuckets[key];
      if (list.length === 0) continue;
      const merged = mergeGeometries(list, false);
      if (merged) {
        this.scene.add(new THREE.Mesh(merged, wallMatMap[key]));
        for (const g of list) g.dispose();
      }
    }

    // ---- 3. Optimized Concrete Staircase Ramps (dramatically fewer draw calls!) ----
    const buildStairSet = (side: -1 | 1, floorFrom: 0 | 1) => {
      const baseY = floorFrom * FLOOR_H;
      const isNorth = floorFrom === 0;
      const dirZ = isNorth ? -1 : 1;
      const xOuter = side * 19.2;
      const xInner = side * 16.5;
      const rampLen = Math.hypot(7.2, 1.9);
      const slopeAngle = Math.atan2(1.9, 7.2);

      // Flight A sloped concrete ramp
      const rampA = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, rampLen), mats.concrete);
      rampA.position.set(xOuter, baseY + 0.95 - 0.14, dirZ * 5.8);
      rampA.rotation.x = isNorth ? slopeAngle : -slopeAngle;
      this.scene.add(rampA);

      // Mid-landing slab
      const midSlab = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.24, 3.6), mats.concrete);
      midSlab.position.set(side * 18.0, baseY + 1.9 - 0.12, dirZ * 11.15);
      this.scene.add(midSlab);

      // Flight B sloped concrete ramp
      const rampB = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, rampLen), mats.concrete);
      rampB.position.set(xInner, baseY + 2.85 - 0.14, dirZ * 5.8);
      rampB.rotation.x = isNorth ? -slopeAngle : slopeAngle;
      this.scene.add(rampB);

      // Floor signage plates on stairwell wall
      const labelTex = this.textures.makeSignTexture(
        floorFrom === 0 ? 'TO 1ST FLOOR ▲' : 'TO 2ND FLOOR ▲',
        side < 0 ? 'WEST STAIRS' : 'EAST STAIRS'
      );
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshLambertMaterial({ map: labelTex }));
      sign.position.set(xOuter, baseY + 2.35, dirZ * 12.8);
      sign.rotation.y = isNorth ? 0 : Math.PI;
      this.scene.add(sign);
    };

    buildStairSet(-1, 0);
    buildStairSet(1, 0);
    buildStairSet(-1, 1);
    buildStairSet(1, 1);

    // ---- 4. Doors & Signs above every Room ----
    for (const spec of DOORS) {
      const baseY = spec.floor * FLOOR_H;
      const pivot = new THREE.Group();
      pivot.position.set(spec.cx - spec.width / 2, baseY, spec.cz);

      const leaf = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 2.36, 0.09), mats.doorWood);
      leaf.position.set(spec.width / 2, 1.18, 0);
      pivot.add(leaf);

      // Brass door knob
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), mats.brass);
      knob.position.set(spec.width - 0.16, 1.05, 0.075);
      pivot.add(knob);
      const knob2 = knob.clone();
      knob2.position.z = -0.075;
      pivot.add(knob2);

      // Boarded wooden planks for Archive Store (crowbar required!)
      let boardsGroup: THREE.Group | undefined;
      if (spec.lockedBy === 'crowbar_boards') {
        boardsGroup = new THREE.Group();
        for (let i = 0; i < 3; i++) {
          const plank = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 0.06), mats.woodDesk);
          plank.position.set(spec.width / 2, 0.72 + i * 0.56, -0.08);
          plank.rotation.z = (i - 1) * 0.09;
          boardsGroup.add(plank);
        }
        pivot.add(boardsGroup);
      }

      const startOpen = Boolean(spec.startsOpen);
      const openAngle = spec.hingeSign * (Math.PI * 0.48);
      pivot.rotation.y = startOpen ? openAngle : 0;
      this.scene.add(pivot);

      const doorObj: DoorRuntime = {
        id: spec.id,
        floor: spec.floor,
        cx: spec.cx,
        cz: spec.cz,
        width: spec.width,
        hingeSign: spec.hingeSign,
        label: spec.label,
        lockedBy: spec.lockedBy,
        unlocked: !spec.lockedBy,
        open: startOpen,
        angle: startOpen ? openAngle : 0,
        targetAngle: startOpen ? openAngle : 0,
        pivot,
        boardsGroup,
      };
      this.doors.push(doorObj);
      this.doorMap.set(doorObj.id, doorObj);

      // Door collider (removed/bypassed when door.open is true)
      this.addBoxCollider(spec.floor, spec.cx, spec.cz, spec.width, 0.24, 2.36, 0, true, spec.id);
    }

    // Room Signage Plates facing the corridor
    for (const r of ROOMS) {
      const y = r.floor * FLOOR_H + 2.86;
      const z = r.doorX === 0 ? r.doorZ + (r.facing === 'north' ? 0.18 : -0.18) : r.doorZ + (r.facing === 'north' ? 0.18 : -0.18);
      const tex = this.textures.makeSignTexture(r.shortSign, r.subSign);
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(1.72, 0.44),
        new THREE.MeshLambertMaterial({ map: tex })
      );
      plate.position.set(r.doorX, y, z);
      if (r.facing === 'south') plate.rotation.y = Math.PI;
      this.scene.add(plate);
    }

    // Corridor Noticeboards & School Posters
    for (let f = 0; f < 3; f++) {
      const y = f * FLOOR_H;
      const nb1 = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), mats.noticeBoard);
      nb1.position.set(-5.0, y + 1.65, -2.02);
      this.scene.add(nb1);

      const nb2 = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), mats.noticeBoard);
      nb2.position.set(5.0, y + 1.65, 2.02);
      nb2.rotation.y = Math.PI;
      this.scene.add(nb2);

      // Floor indicator signs at corridor ends
      const fTex = this.textures.makeSignTexture(
        f === 0 ? 'GROUND FLOOR' : f === 1 ? 'FIRST FLOOR' : 'SECOND FLOOR',
        'DELHI PUBLIC SCHOOL'
      );
      const endSign = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshLambertMaterial({ map: fTex }));
      endSign.position.set(-20.82, y + 2.1, 0);
      endSign.rotation.y = Math.PI / 2;
      this.scene.add(endSign);
      const endSignR = endSign.clone();
      endSignR.position.set(20.82, y + 2.1, 0);
      endSignR.rotation.y = -Math.PI / 2;
      this.scene.add(endSignR);

      // Posters
      const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.4), mats.posterDiscipline);
      p1.position.set(-14.8, y + 1.65, 0.6);
      p1.rotation.y = Math.PI / 2;
      this.scene.add(p1);
      const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.4), mats.posterTrig);
      p2.position.set(14.8, y + 1.65, -0.6);
      p2.rotation.y = -Math.PI / 2;
      this.scene.add(p2);
    }

    // ---- 5. Main Entrance & Exit Gate + Outdoor Moonlit Courtyard ----
    this.buildMainGateAndCourtyard(mats);

    // ---- 6. Electrical Security Panel (Ground Floor Reception) ----
    this.buildElectricalPanel(mats);

    // ---- 7. Furnish All Rooms with Authentic Indian School Props ----
    this.furnishRooms(mats);

    // ---- 8. Hiding Spots (Lockers, Steel Almirahs, Desks) ----
    this.buildHidingSpots(mats);

    // ---- 9. Interactive Pickups & Clue Notes ----
    this.buildItemPickups(mats);
    this.buildNotePickups();

    // ---- 10. Pooled School Lighting (FAST + DARK!) ----
    this.buildSchoolLights();

    // ---- 11. Granny-style Corridor Noise Traps (Steel Buckets & Loose Boards) ----
    this.buildNoiseTraps();

    // ---- 12. Merged Architectural School Details (Beams, Pilasters, Windows, Clocks, Fire Boxes, Water Cooler) ----
    this.buildSchoolDetails(mats);

    // ---- 13. Class 10-A Student NPC ----
    this.buildClass10ANpc();

    // ---- 14. Nightmare Mode Gore, Blood Pools, Drag Trails & Dripping Warnings ----
    this.buildNightmareGore();
  }

  private buildNightmareGore(): void {
    this.nightmareGoreGroup.name = 'nightmareGoreGroup';

    const poolMat = new THREE.MeshLambertMaterial({
      map: this.textures.bloodPool,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const trailMat = new THREE.MeshLambertMaterial({
      map: this.textures.bloodTrail,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const handMat = new THREE.MeshLambertMaterial({
      map: this.textures.bloodHandprints,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const addPool = (floor: number, x: number, z: number, size: number, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), poolMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rotY;
      m.position.set(x, floor * FLOOR_H + 0.014, z);
      this.nightmareGoreGroup.add(m);
    };

    const addTrail = (floor: number, x: number, z: number, len: number, width: number, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, width), trailMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rotY;
      m.position.set(x, floor * FLOOR_H + 0.016, z);
      this.nightmareGoreGroup.add(m);
    };

    const addHands = (floor: number, x: number, y: number, z: number, size: number, rotY: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), handMat);
      m.position.set(x, floor * FLOOR_H + y, z);
      m.rotation.y = rotY;
      this.nightmareGoreGroup.add(m);
    };

    const textMats: Record<string, THREE.MeshLambertMaterial> = {};
    const addWarning = (floor: number, text: string, x: number, y: number, z: number, w: number, rotY: number) => {
      if (!textMats[text]) {
        const tex = this.textures.makeBloodTextTexture(text);
        textMats[text] = new THREE.MeshLambertMaterial({
          map: tex,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          emissive: 0x380505,
          emissiveMap: tex,
          emissiveIntensity: 0.42,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
      }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.5), textMats[text]);
      m.position.set(x, floor * FLOOR_H + y, z);
      m.rotation.y = rotY;
      this.nightmareGoreGroup.add(m);
    };

    // ---- Ground Floor (visible right from player spawn & along every corridor) ----
    addPool(0, 0.25, 5.2, 2.15, 0.4);
    addPool(0, -1.1, 11.4, 2.0, 1.3);
    addPool(0, 0.85, 0.15, 2.35, 2.1);
    addPool(0, -8.4, -0.35, 2.05, 0.9);
    addPool(0, 6.2, 0.55, 1.85, 1.8);
    addPool(0, -10.2, 6.2, 2.1, 0.3); // Class X-A
    addPool(0, -9.5, -7.8, 2.0, 2.5); // Principal's Office
    addPool(0, 9.8, 6.5, 1.85, 0.7); // Washroom

    addTrail(0, 0.15, 2.6, 5.6, 1.45, Math.PI / 2); // Reception -> main corridor
    addTrail(0, -4.6, -0.25, 6.2, 1.35, 0.08);
    addTrail(0, 3.8, 0.22, 5.4, 1.3, -0.06);
    addTrail(0, -10.0, 3.8, 4.4, 1.25, Math.PI / 2); // Drag out of Class X-A

    addHands(0, -12.6, 1.48, -2.01, 1.45, 0);
    addHands(0, -7.4, 1.35, -2.01, 1.3, 0);
    addHands(0, 2.8, 1.42, -2.01, 1.4, 0);
    addHands(0, 12.6, 1.5, -2.01, 1.35, 0);
    addHands(0, -2.8, 1.45, 2.01, 1.35, Math.PI);
    addHands(0, 7.6, 1.4, 2.01, 1.45, Math.PI);
    addHands(0, -12.4, 1.38, 2.01, 1.25, Math.PI);
    addHands(0, -2.5, 1.48, 12.78, 1.5, Math.PI); // Beside Exit Gate
    addHands(0, 2.5, 1.52, 12.78, 1.45, Math.PI);

    addWarning(0, 'SUBMIT IT', -2.7, 1.82, -2.00, 2.65, 0);
    addWarning(0, 'NO EXIT', -7.3, 1.8, 2.00, 2.5, Math.PI);
    addWarning(0, "DON'T RUN", -3.35, 2.05, 12.77, 2.35, Math.PI);
    addWarning(0, 'ZERO', 3.45, 1.98, 12.77, 1.95, Math.PI);
    addWarning(0, 'SUBMIT IT', -10.0, 2.05, 12.74, 3.0, Math.PI); // Class X-A above chalkboard

    // ---- First Floor ----
    addPool(1, -2.4, 0.25, 2.2, 1.1);
    addPool(1, 6.8, -0.35, 2.1, 0.4);
    addPool(1, -10.0, -6.2, 2.0, 1.9); // Maths Dept
    addPool(1, 9.8, -5.8, 1.95, 0.6); // Science Lab

    addTrail(1, -6.2, 0.12, 6.4, 1.4, 0.05);
    addTrail(1, 2.6, -0.18, 6.0, 1.3, -0.04);

    addHands(1, -12.5, 1.44, -2.01, 1.4, 0);
    addHands(1, 2.7, 1.48, -2.01, 1.4, 0);
    addHands(1, -7.6, 1.42, 2.01, 1.35, Math.PI);
    addHands(1, 12.5, 1.5, 2.01, 1.4, Math.PI);
    addHands(1, -20.78, 1.45, 0.0, 1.5, Math.PI / 2);

    addWarning(1, 'SUBMIT IT', 7.4, 1.82, -2.00, 2.65, 0);
    addWarning(1, "DON'T RUN", -2.6, 1.8, 2.00, 2.6, Math.PI);

    // ---- Second Floor ----
    addPool(2, 0.2, 0.1, 2.35, 0.8);
    addPool(2, -7.6, -0.2, 2.0, 2.2);
    addPool(2, 8.6, 6.4, 1.95, 1.4);

    addTrail(2, -3.5, -0.15, 6.0, 1.4, -0.05);
    addTrail(2, 5.2, 0.22, 5.8, 1.35, 0.04);

    addHands(2, -12.5, 1.46, -2.01, 1.4, 0);
    addHands(2, 7.6, 1.45, -2.01, 1.35, 0);
    addHands(2, -2.6, 1.4, 2.01, 1.4, Math.PI);
    addHands(2, 12.6, 1.48, 2.01, 1.4, Math.PI);
    addHands(2, 20.78, 1.45, 0.0, 1.5, -Math.PI / 2);

    addWarning(2, 'ZERO', -7.2, 1.82, -2.00, 2.3, 0);
    addWarning(2, 'NO EXIT', 2.8, 1.8, 2.00, 2.55, Math.PI);

    this.nightmareGoreGroup.visible = this.settings.difficulty === 'nightmare';
    this.scene.add(this.nightmareGoreGroup);
  }

  private buildSchoolDetails(mats: Record<string, THREE.Material>): void {
    const pipeGeos: THREE.BufferGeometry[] = [];
    const addPipe = (x: number, y: number, z: number, w: number, h: number, d: number) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      pipeGeos.push(g);
    };

    for (let f = 0; f < 3; f++) {
      const y = f * FLOOR_H;

      // Subtle electrical conduit pipe along corridor ceiling edges (zero doorway overlap!)
      addPipe(0, y + WALL_H - 0.14, -1.98, 29.8, 0.04, 0.04);
      addPipe(0, y + WALL_H - 0.14, 1.98, 29.8, 0.04, 0.04);

      // Outer corridor/stairwell moonlight windows with iron security grilles
      for (const wx of [-12.5, -7.5, 7.5, 12.5]) {
        const winN = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.55), mats.windowNight);
        winN.position.set(wx, y + 2.05, -OUTER_Z + 0.16);
        this.scene.add(winN);
        if (f > 0) {
          const winS = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.55), mats.windowNight);
          winS.position.set(wx, y + 2.05, OUTER_Z - 0.16);
          winS.rotation.y = Math.PI;
          this.scene.add(winS);
        }
      }
      // Stairwell tall window silhouettes
      for (const sx of [-20.84, 20.84]) {
        const stWin = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.1), mats.windowNight);
        stWin.position.set(sx, y + 2.15, f === 0 ? -10.6 : 10.6);
        stWin.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
        this.scene.add(stWin);
      }

      // Classic frozen school wall clock (11:47 PM) centered in corridor
      const clock = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), mats.wallClock);
      clock.position.set(0, y + 2.86, -2.02);
      this.scene.add(clock);

      // Crimson Fire Extinguisher Box on corridor wall
      const fx = f % 2 === 0 ? -13.2 : 13.2;
      const fz = f % 2 === 0 ? -1.96 : 1.96;
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.22), mats.fireRed);
      box.position.set(fx, y + 1.15, fz);
      this.scene.add(box);
      const glassStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.03), mats.windowNight);
      glassStrip.position.set(fx, y + 1.18, fz + (fz < 0 ? 0.11 : -0.11));
      this.scene.add(glassStrip);
    }

    // Ground floor Indian school stainless-steel Water Cooler near east washroom corridor
    const wcX = 13.4;
    const wcZ = -1.65;
    const wcBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.38, 0.58), mats.steel);
    wcBody.position.set(wcX, 0.69, wcZ);
    this.scene.add(wcBody);
    const wcTop = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.62), mats.iron);
    wcTop.position.set(wcX, 1.42, wcZ);
    this.scene.add(wcTop);
    const wcBasin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.28), mats.iron);
    wcBasin.position.set(wcX, 0.94, wcZ + 0.26);
    this.scene.add(wcBasin);
    this.addBoxCollider(0, wcX, wcZ, 0.92, 0.66, 1.46, 0, false);

    // 1st Floor Trophy Gallery Cabinet (iconic DPS corridor feature!)
    const tc1 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.35, 0.55), mats.woodDesk);
    tc1.position.set(-4.35, FLOOR_H + 1.175, 7.6);
    this.scene.add(tc1);
    const tcFace = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 2.18), mats.trophyCase);
    tcFace.position.set(-4.35, FLOOR_H + 1.2, 7.89);
    this.scene.add(tcFace);
    this.addBoxCollider(1, -4.35, 7.6, 1.85, 0.62, 2.35, 0, true);

    const mergedPipes = mergeGeometries(pipeGeos, false);
    if (mergedPipes) {
      this.scene.add(new THREE.Mesh(mergedPipes, mats.trimDark));
      pipeGeos.forEach((g) => g.dispose());
    }
  }

  private buildClass10ANpc(): void {
    const g = new THREE.Group();
    g.position.copy(this.npcPos);
    // Face toward room center / doorway so player instantly notices him upon entering 10-A
    g.rotation.y = Math.PI + 0.52;

    const trouserMat = new THREE.MeshLambertMaterial({ color: 0x262b33 });
    const shirtMat = new THREE.MeshLambertMaterial({ color: 0xc2c8cc });
    const tieMat = new THREE.MeshLambertMaterial({ color: 0x6e1f1c });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xa67c5c });
    const hairMat = new THREE.MeshLambertMaterial({ color: 0x161412 });
    const shoeMat = new THREE.MeshLambertMaterial({ color: 0x151515 });
    const bagMat = new THREE.MeshLambertMaterial({ color: 0x293b32 });

    // Legs & shoes
    for (const lx of [-0.12, 0.12]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.78, 0.17), trouserMat);
      leg.position.set(lx, 0.42, 0);
      g.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.08, 0.27), shoeMat);
      shoe.position.set(lx, 0.04, 0.05);
      g.add(shoe);
    }

    // Torso (DPS white uniform shirt + maroon tie + blazer vest tint)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.24), shirtMat);
    torso.position.set(0, 1.12, 0);
    g.add(torso);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.36, 0.04), tieMat);
    tie.position.set(0, 1.16, 0.13);
    g.add(tie);

    // Arms hanging tiredly at sides
    for (const ax of [-0.29, 0.29]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.14), shirtMat);
      arm.position.set(ax, 1.08, 0);
      arm.rotation.z = ax < 0 ? 0.08 : -0.08;
      g.add(arm);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.1), skinMat);
      hand.position.set(ax * 1.08, 0.77, 0.01);
      g.add(hand);
    }

    // Head group (animated subtle sway!)
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 1.48, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 6), skinMat);
    neck.position.y = 0.03;
    headGrp.add(neck);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), skinMat);
    head.position.y = 0.2;
    headGrp.add(head);
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.3), hairMat);
    hair.position.set(0, 0.34, -0.01);
    headGrp.add(hair);
    // Subtle dark sleepy eyes
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0e0e0e });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.02), eyeMat);
    eyeL.position.set(-0.06, 0.21, 0.145);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.06;
    headGrp.add(eyeL, eyeR);
    g.add(headGrp);

    // School bag slumped at his feet
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.18), bagMat);
    bag.position.set(0.34, 0.21, -0.05);
    bag.rotation.z = -0.14;
    g.add(bag);

    // Soft contact shadow disc
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 1.0),
      new THREE.MeshBasicMaterial({ map: this.textures.shadowDisc, transparent: true, depthWrite: false, opacity: 0.68 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    g.add(sh);

    this.scene.add(g);
    this.npcGroup = g;
    this.npcHead = headGrp;

    // Solid collider so player never clips inside him
    this.addBoxCollider(0, this.npcPos.x, this.npcPos.z, 0.68, 0.64, 1.9, 0, false);
  }

  private buildNoiseTraps(): void {
    const trapSpecs: Array<{ floor: number; x: number; z: number; kind: 'bucket' | 'creak' }> = [
      { floor: 0, x: -6.2, z: 0.6, kind: 'bucket' },
      { floor: 0, x: 5.8, z: -0.7, kind: 'creak' },
      { floor: 0, x: -11.4, z: 6.4, kind: 'bucket' },
      { floor: 1, x: -3.2, z: -0.4, kind: 'bucket' },
      { floor: 1, x: 6.4, z: 0.5, kind: 'creak' },
      { floor: 1, x: 10.2, z: -5.4, kind: 'bucket' },
      { floor: 2, x: -5.4, z: 0.3, kind: 'creak' },
      { floor: 2, x: 4.8, z: -0.5, kind: 'bucket' },
      { floor: 2, x: 8.6, z: 6.2, kind: 'bucket' },
    ];
    const bucketMat = new THREE.MeshLambertMaterial({ color: 0x5c6469 });
    const creakMat = new THREE.MeshLambertMaterial({ color: 0x2b241c });
    for (const ts of trapSpecs) {
      const y = ts.floor * FLOOR_H;
      if (ts.kind === 'bucket') {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 8), bucketMat);
        b.position.set(ts.x, y + 0.14, ts.z);
        this.scene.add(b);
      } else {
        const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.025, 0.7), creakMat);
        board.position.set(ts.x, y + 0.012, ts.z);
        this.scene.add(board);
      }
      this.noiseTraps.push({ ...ts, cooldown: 0 });
    }
  }

  private buildMainGateAndCourtyard(mats: Record<string, THREE.Material>): void {
    // Collapsible iron gate doors across Z = 12.95, X ∈ [-2, 2]
    const gateMat = new THREE.MeshLambertMaterial({
      map: this.textures.ironGate,
      transparent: true,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
    });

    this.gateLeftPanel = new THREE.Group();
    this.gateLeftPanel.position.set(-2.0, 0, 12.95);
    const glMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.85), gateMat);
    glMesh.position.set(1.0, 1.425, 0);
    this.gateLeftPanel.add(glMesh);
    this.scene.add(this.gateLeftPanel);

    this.gateRightPanel = new THREE.Group();
    this.gateRightPanel.position.set(2.0, 0, 12.95);
    const grMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.85), gateMat);
    grMesh.position.set(-1.0, 1.425, 0);
    this.gateRightPanel.add(grMesh);
    this.scene.add(this.gateRightPanel);

    // 3 visible padlock clasps on the gate center bar
    const lockColors = [0xc9a552, 0x5c646b, 0x8f2828];
    for (let i = 0; i < 3; i++) {
      const padlock = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.24, 0.12),
        new THREE.MeshLambertMaterial({ color: lockColors[i] })
      );
      padlock.position.set((i - 1) * 0.34, 1.32, 12.84);
      this.scene.add(padlock);
      this.gateLockMeshes.push(padlock);
    }

    // EXIT sign dimly glowing above gate
    const exitTex = this.textures.makeSignTexture('EXIT GATE', 'MAGNETIC LOCK');
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.9, 0.46),
      new THREE.MeshBasicMaterial({ map: exitTex, color: 0xe6a8a8 })
    );
    exitSign.position.set(0, 3.05, 12.82);
    exitSign.rotation.y = Math.PI;
    this.scene.add(exitSign);

    // Gate collider (stays active until all locks + electrical opened & gate opened)
    this.addBoxCollider(0, 0, 12.95, 4.1, 0.35, 2.9, 0, true, 'main_gate');

    // Outdoor Courtyard beyond the gate (Ending A moonlit view)
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), mats.floorOutdoor);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, 36);
    this.scene.add(ground);

    // Courtyard compound walls & boundary tree silhouettes
    const compLeft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.4, 34), mats.concrete);
    compLeft.position.set(-16, 1.2, 29);
    this.scene.add(compLeft);
    const compRight = compLeft.clone();
    compRight.position.set(16, 1.2, 29);
    this.scene.add(compRight);

    // Gate pillar trees
    const canopyMat = new THREE.MeshLambertMaterial({ color: 0x16241a });
    for (const tx of [-9, -6, 6, 9, -12, 12]) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 3.4, 6), mats.woodDesk);
      trunk.position.y = 1.7;
      tree.add(trunk);
      const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), canopyMat);
      canopy.position.y = 4.4;
      tree.add(canopy);
      tree.position.set(tx, 0, 22 + Math.abs(tx) * 0.4);
      this.scene.add(tree);
    }

    // Moon orb in night sky beyond courtyard
    const moon = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xcfe0f5 })
    );
    moon.position.set(-12, 17, 52);
    this.scene.add(moon);
  }

  private buildElectricalPanel(mats: Record<string, THREE.Material>): void {
    const p = ELECTRICAL_PANEL_POS;
    const panel = new THREE.Group();
    panel.position.set(p.x, p.y, p.z);

    // Gray steel box mounted on west wall of Reception
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.05, 0.78), mats.iron);
    panel.add(body);

    // Interior breaker switches
    for (let i = 0; i < 3; i++) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.08), mats.brass);
      sw.position.set(0.14, 0.14, (i - 1) * 0.19);
      panel.add(sw);
    }

    // Hinged cover door (swings open when pried with crowbar)
    this.electricalCover = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.74), mats.locker);
    this.electricalCover.position.set(0.18, 0, 0);
    panel.add(this.electricalCover);

    // Status LED (red = locked, green = disabled)
    this.electricalLedMat = new THREE.MeshBasicMaterial({ color: 0xcc2b2b });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), this.electricalLedMat);
    led.position.set(0.2, 0.36, 0.24);
    panel.add(led);

    // Small sign beside panel
    const labelTex = this.textures.makeSignTexture('GATE POWER', 'PANEL');
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.18), new THREE.MeshLambertMaterial({ map: labelTex }));
    lbl.position.set(0.16, 0.65, 0);
    lbl.rotation.y = Math.PI / 2;
    panel.add(lbl);

    this.scene.add(panel);
  }

  private createSchoolDesk(mats: Record<string, THREE.Material>): THREE.Group {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.62), mats.woodDesk);
    top.position.y = 0.74;
    g.add(top);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.68, 0.44), mats.metalLeg);
    frame.position.y = 0.34;
    g.add(frame);

    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.32), mats.woodDesk);
    bench.position.set(0, 0.44, 0.56);
    g.add(bench);
    return g;
  }

  private createCeilingFan(mats: Record<string, THREE.Material>): THREE.Group {
    const g = new THREE.Group();
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5), mats.metalLeg);
    rod.position.y = -0.27;
    g.add(rod);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 6), mats.metalLeg);
    hub.position.y = -0.55;
    g.add(hub);
    const bladeMat = new THREE.MeshLambertMaterial({ color: 0x26221c });
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.02, 0.14), bladeMat);
      const angle = (i / 3) * Math.PI * 2;
      blade.position.set(Math.cos(angle) * 0.44, -0.55, Math.sin(angle) * 0.44);
      blade.rotation.y = -angle;
      g.add(blade);
    }
    return g;
  }

  private furnishRooms(mats: Record<string, THREE.Material>): void {
    for (const r of ROOMS) {
      const y = r.floor * FLOOR_H;
      const cx = (r.x1 + r.x2) / 2;
      const cz = (r.z1 + r.z2) / 2;
      const backZ = r.facing === 'north' ? r.z1 + 0.18 : r.z2 - 0.18;
      const frontRot = r.facing === 'north' ? 0 : Math.PI;

      if (r.kind !== 'washroom' && r.kind !== 'storage') {
        const fan = this.createCeilingFan(mats);
        fan.position.set(cx, y + WALL_H, cz);
        this.scene.add(fan);
        this.ceilingFans.push(fan);
      }

      if (r.kind === 'classroom' || r.kind === 'maths_dept') {
        const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.8), mats.chalkboard);
        board.position.set(cx, y + 1.85, backZ);
        board.rotation.y = frontRot;
        this.scene.add(board);

        // Wooden chalk ledge + duster + tiny chalk stubs
        const tray = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.08, 0.16), mats.woodDesk);
        tray.position.set(cx, y + 0.94, backZ + (r.facing === 'north' ? 0.08 : -0.08));
        this.scene.add(tray);
        const duster = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.08), mats.iron);
        duster.position.set(cx + 0.8, y + 1.01, backZ + (r.facing === 'north' ? 0.08 : -0.08));
        this.scene.add(duster);

        // Wall clock inside classroom
        const rClock = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), mats.wallClock);
        rClock.position.set(r.x2 - 0.18, y + 2.55, cz);
        rClock.rotation.y = -Math.PI / 2;
        this.scene.add(rClock);

        const tDesk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 0.9), mats.woodDesk);
        tDesk.position.set(cx, y + 0.4, r.facing === 'north' ? -9.8 : 9.8);
        this.scene.add(tDesk);
        this.addBoxCollider(r.floor, cx, r.facing === 'north' ? -9.8 : 9.8, 2.04, 0.96, 0.85, 0, false);

        for (let row = 0; row < 2; row++) {
          for (const ox of [-2.4, 2.4]) {
            const desk = this.createSchoolDesk(mats);
            const dz = r.facing === 'north' ? -4.8 - row * 2.2 : 4.8 + row * 2.2;
            desk.position.set(cx + ox, y, dz);
            if (r.facing === 'south') desk.rotation.y = Math.PI;
            this.scene.add(desk);
            // Full footprint including bench seat!
            const benchOff = r.facing === 'south' ? -0.18 : 0.18;
            this.addBoxCollider(r.floor, cx + ox, dz + benchOff, 1.44, 1.04, 0.8, 0, false);
          }
        }

        const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.55), r.kind === 'maths_dept' ? mats.posterTrig : mats.posterTimetable);
        poster.position.set(r.x1 + 0.18, y + 1.75, cz);
        poster.rotation.y = Math.PI / 2;
        this.scene.add(poster);
      }

      if (r.kind === 'reception') {
        const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 0.9), mats.woodDesk);
        counter.position.set(2.2, y + 0.5, 8.6);
        this.scene.add(counter);
        this.addBoxCollider(r.floor, 2.2, 8.6, 3.46, 0.96, 1.05, 0, false);

        // Reception glass divider strip
        const glassDiv = new THREE.Mesh(
          new THREE.BoxGeometry(3.35, 0.45, 0.04),
          new THREE.MeshBasicMaterial({ color: 0x628082, transparent: true, opacity: 0.24 })
        );
        glassDiv.position.set(2.2, y + 1.24, 8.22);
        this.scene.add(glassDiv);

        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.9, 2.6), mats.woodDesk);
        shelf.position.set(4.5, y + 0.95, 5.2);
        this.scene.add(shelf);
        this.addBoxCollider(r.floor, 4.5, 5.2, 0.68, 2.66, 1.95, 0, true);
        for (let i = 0; i < 3; i++) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.05, 0.28, 7), mats.brass);
          cup.position.set(4.28, y + 1.2 + (i % 2) * 0.45, 4.5 + i * 0.65);
          this.scene.add(cup);
        }
      }

      if (r.kind === 'principal') {
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.84, 1.15), mats.woodDesk);
        desk.position.set(cx, y + 0.42, -9.8);
        this.scene.add(desk);
        this.addBoxCollider(r.floor, cx, -9.8, 2.66, 1.22, 0.86, 0, false);

        // Nameplate on Principal desk
        const plateTex = this.textures.makeSignTexture('PRINCIPAL', 'DPS');
        const np = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.08), new THREE.MeshLambertMaterial({ map: plateTex }));
        np.position.set(cx - 0.55, y + 0.92, -9.35);
        this.scene.add(np);

        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, 0.6), new THREE.MeshLambertMaterial({ color: 0x261412 }));
        chair.position.set(cx, y + 0.6, -10.9);
        this.scene.add(chair);
        this.addBoxCollider(r.floor, cx, -10.9, 0.76, 0.66, 1.22, 0, false);

        const phone = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), new THREE.MeshLambertMaterial({ color: 0x181a1c }));
        phone.position.set(cx + 0.75, y + 0.91, -9.7);
        this.scene.add(phone);
        const handset = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.08), new THREE.MeshLambertMaterial({ color: 0x101214 }));
        handset.position.set(cx + 0.75, y + 1.0, -9.72);
        this.scene.add(handset);
        this.cutscenePhoneGlow = new THREE.MeshBasicMaterial({ color: 0x551212 });
        const phoneLed = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.032, 0.025), this.cutscenePhoneGlow);
        phoneLed.position.set(cx + 0.75, y + 0.955, -9.585);
        this.scene.add(phoneLed);

        // Trophy cabinet in Principal office
        const pCase = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.0), mats.trophyCase);
        pCase.position.set(r.x2 - 0.18, y + 1.5, -7.8);
        pCase.rotation.y = -Math.PI / 2;
        this.scene.add(pCase);

        const crest = new THREE.Mesh(
          new THREE.PlaneGeometry(2.4, 0.7),
          new THREE.MeshLambertMaterial({ map: this.textures.makeSignTexture('DELHI PUBLIC SCHOOL', 'EST. 1968') })
        );
        crest.position.set(cx, y + 2.1, backZ);
        this.scene.add(crest);
      }

      if (r.kind === 'science_lab') {
        const tableMat = new THREE.MeshLambertMaterial({ color: 0x1e2629 });
        const flaskMat = new THREE.MeshBasicMaterial({ color: 0x456e69, transparent: true, opacity: 0.75 });
        const amberMat = new THREE.MeshBasicMaterial({ color: 0x7a5424, transparent: true, opacity: 0.78 });
        for (const ox of [-1.8, 1.8]) {
          const table = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.92, 5.2), tableMat);
          table.position.set(cx + ox, y + 0.46, -8.2);
          this.scene.add(table);
          this.addBoxCollider(r.floor, cx + ox, -8.2, 1.18, 5.26, 0.95, 0, false);

          for (let b = 0; b < 4; b++) {
            const flask = new THREE.Mesh(
              b % 2 === 0 ? new THREE.ConeGeometry(0.11, 0.28, 7) : new THREE.CylinderGeometry(0.06, 0.06, 0.26, 7),
              b % 2 === 0 ? flaskMat : amberMat
            );
            flask.position.set(cx + ox + (b % 2 === 0 ? -0.22 : 0.22), y + 1.06, -6.2 - b * 1.15);
            this.scene.add(flask);
          }
          // Sink faucet stem at north end of bench
          const tap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.14), mats.steel);
          tap.position.set(cx + ox, y + 1.04, -10.55);
          this.scene.add(tap);
        }
        const pt = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.0), mats.posterPeriodic);
        pt.position.set(cx, y + 1.9, backZ);
        this.scene.add(pt);
      }

      if (r.kind === 'staff_room') {
        const bigTable = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.82, 2.2), mats.woodDesk);
        bigTable.position.set(cx, y + 0.41, -9.2);
        this.scene.add(bigTable);
        this.addBoxCollider(r.floor, cx, -9.2, 4.28, 2.28, 0.85, 0, false);

        // Staff register books & notice wall poster
        const reg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.34), mats.fireRed);
        reg.position.set(cx - 1.1, y + 0.85, -8.8);
        this.scene.add(reg);
        const sNotice = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), mats.noticeBoard);
        sNotice.position.set(cx, y + 1.85, backZ);
        this.scene.add(sNotice);
      }

      if (r.kind === 'library') {
        for (let row = 0; row < 2; row++) {
          const sx = cx + (row === 0 ? -2.2 : 2.2);
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, 4.4), mats.bookshelf);
          shelf.position.set(sx, y + 1.2, 6.8);
          this.scene.add(shelf);
          this.addBoxCollider(r.floor, sx, 6.8, 0.82, 4.48, 2.42, 0, true);
        }
        const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.82, 1.1), mats.woodDesk);
        desk.position.set(cx - 2.0, y + 0.41, 10.8);
        this.scene.add(desk);
        this.addBoxCollider(r.floor, cx - 2.0, 10.8, 2.66, 1.18, 0.85, 0, false);
        const libBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), mats.posterDiscipline);
        libBanner.position.set(r.x1 + 0.18, y + 1.85, 6.8);
        libBanner.rotation.y = Math.PI / 2;
        this.scene.add(libBanner);
      }

      if (r.kind === 'computer_lab') {
        const monMat = new THREE.MeshLambertMaterial({ color: 0x1b1e20 });
        const screenMat = new THREE.MeshBasicMaterial({ color: 0x1f5c35 });
        for (let row = 0; row < 2; row++) {
          for (const ox of [-2.0, 2.0]) {
            const dz = -5.6 - row * 2.8;
            const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.78, 0.85), mats.woodDesk);
            table.position.set(cx + ox, y + 0.39, dz);
            this.scene.add(table);
            this.addBoxCollider(r.floor, cx + ox, dz, 2.26, 0.92, 0.82, 0, false);

            for (const mx of [-0.55, 0.55]) {
              const mon = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.36), monMat);
              mon.position.set(cx + ox + mx, y + 0.96, dz);
              this.scene.add(mon);
              const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.28), screenMat);
              screen.position.set(cx + ox + mx, y + 0.96, dz + 0.185);
              this.scene.add(screen);
              const kb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.15), monMat);
              kb.position.set(cx + ox + mx, y + 0.79, dz + 0.29);
              this.scene.add(kb);
            }
          }
        }
        const inst = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.82, 1.0), mats.woodDesk);
        inst.position.set(cx + 1.4, y + 0.41, -10.8);
        this.scene.add(inst);
        this.addBoxCollider(r.floor, cx + 1.4, -10.8, 2.26, 1.08, 0.85, 0, false);
      }

      if (r.kind === 'washroom') {
        const basin = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.7), new THREE.MeshLambertMaterial({ color: 0x8e9695 }));
        basin.position.set(cx - 2.0, y + 0.42, 11.8);
        this.scene.add(basin);
        this.addBoxCollider(r.floor, cx - 2.0, 11.8, 3.46, 0.76, 0.88, 0, false);
        const mirror = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.1), new THREE.MeshLambertMaterial({ color: 0x4b585c }));
        mirror.position.set(cx - 2.0, y + 1.55, 12.78);
        mirror.rotation.y = Math.PI;
        this.scene.add(mirror);

        for (let s = 0; s < 2; s++) {
          const part = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.1, 0.14), mats.washroomWall);
          part.position.set(r.x2 - 1.3, y + 1.05, 6.2 + s * 2.8);
          this.scene.add(part);
          this.addBoxCollider(r.floor, r.x2 - 1.3, 6.2 + s * 2.8, 2.46, 0.22, 2.12, 0, true);
        }
      }

      if (r.kind === 'storage' || r.kind === 'archive') {
        const rackZ = r.facing === 'north' ? -11.4 : 11.4;
        const rack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.85), mats.metalLeg);
        rack.position.set(cx - 1.8, y + 1.1, rackZ);
        this.scene.add(rack);
        this.addBoxCollider(r.floor, cx - 1.8, rackZ, 3.26, 0.92, 2.22, 0, true);

        const table = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.86, 1.1), mats.woodDesk);
        table.position.set(cx + (r.kind === 'archive' ? -0.6 : -2.2), y + 0.43, r.facing === 'north' ? -10.2 : 9.8);
        this.scene.add(table);
        this.addBoxCollider(r.floor, table.position.x, table.position.z, 2.26, 1.16, 0.88, 0, false);

        const crateMat = new THREE.MeshLambertMaterial({ color: 0x4a3a26 });
        for (let b = 0; b < 4; b++) {
          const crateX = cx + (b % 2) * 0.85 - 0.6;
          const crateZ = r.facing === 'north' ? -8.4 : 7.6;
          const crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.65), crateMat);
          crate.position.set(crateX, y + 0.275 + (b >= 2 ? 0.55 : 0), crateZ);
          this.scene.add(crate);
          if (b < 2) {
            this.addBoxCollider(r.floor, crateX, crateZ, 0.72, 0.72, 1.15, 0, false);
          }
        }
      }

      if (r.kind === 'overlook') {
        const winFrame = new THREE.Mesh(
          new THREE.PlaneGeometry(3.4, 2.2),
          mats.windowNight
        );
        winFrame.position.set(cx, y + 1.9, backZ);
        winFrame.rotation.y = frontRot;
        this.scene.add(winFrame);

        if (r.floor === 2) {
          const desk = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.84, 0.9), mats.woodDesk);
          desk.position.set(cx, y + 0.42, -9.8);
          this.scene.add(desk);
          this.addBoxCollider(r.floor, cx, -9.8, 2.08, 0.98, 0.86, 0, false);
        }
      }
    }
  }

  private buildHidingSpots(mats: Record<string, THREE.Material>): void {
    for (const h of HIDING_SPOTS) {
      const y = h.floor * FLOOR_H;
      if (h.kind === 'locker' || h.kind === 'cupboard') {
        const w = h.kind === 'cupboard' ? 1.1 : 0.78;
        const d = 0.75;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 2.15, d), mats.locker);
        mesh.position.set(h.x, y + 1.075, h.z);
        mesh.rotation.y = h.lookYaw;
        this.scene.add(mesh);
        // Solid footprint rotated to match mesh orientation so player never clips inside almirahs/lockers!
        const cos = Math.abs(Math.cos(h.lookYaw));
        const sin = Math.abs(Math.sin(h.lookYaw));
        const cw = w * cos + d * sin;
        const cd = w * sin + d * cos;
        this.addBoxCollider(h.floor, h.x, h.z, cw + 0.04, cd + 0.04, 2.18, 0, true, undefined, h.id);
      } else {
        const rugDesk = this.createSchoolDesk(mats);
        rugDesk.position.set(h.x, y, h.z);
        this.scene.add(rugDesk);
        // Solid footprint so player never clips through hiding desks!
        this.addBoxCollider(h.floor, h.x, h.z + 0.16, 1.44, 1.02, 0.82, 0, false, undefined, h.id);
      }
    }
  }

  private buildItemPickups(mats: Record<string, THREE.Material>): void {
    for (const sp of ITEM_SPAWNS) {
      const g = new THREE.Group();
      const baseY = sp.floor * FLOOR_H;

      switch (sp.itemId) {
        case 'crowbar': {
          const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 6), new THREE.MeshLambertMaterial({ color: 0x993535, emissive: 0x2a0c0c }));
          shaft.rotation.z = Math.PI / 2;
          g.add(shaft);
          const hook = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 5, 10, Math.PI), mats.iron);
          hook.position.set(0.36, 0.05, 0);
          g.add(hook);
          break;
        }
        case 'staff_key':
        case 'gate_key_brass':
        case 'gate_key_iron':
        case 'gate_key_master': {
          const keyMat =
            sp.itemId === 'gate_key_iron'
              ? new THREE.MeshLambertMaterial({ color: 0x808c96, emissive: 0x161c20 })
              : sp.itemId === 'gate_key_master'
              ? new THREE.MeshLambertMaterial({ color: 0xe6ad45, emissive: 0x422a08 })
              : mats.brass;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12), keyMat);
          ring.position.x = -0.1;
          g.add(ring);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 6), keyMat);
          stem.rotation.z = Math.PI / 2;
          stem.position.x = 0.08;
          g.add(stem);
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.02), keyMat);
          tooth.position.set(0.16, -0.04, 0);
          g.add(tooth);
          g.rotation.x = Math.PI / 2;
          break;
        }
        case 'lab_manual_raw': {
          const cover = new THREE.Mesh(
            new THREE.BoxGeometry(0.34, 0.05, 0.46),
            new THREE.MeshLambertMaterial({ color: 0x8f6630, emissive: 0x261a06 })
          );
          g.add(cover);
          const label = new THREE.Mesh(
            new THREE.PlaneGeometry(0.22, 0.12),
            new THREE.MeshBasicMaterial({ color: 0xebe4d1 })
          );
          label.rotation.x = -Math.PI / 2;
          label.position.y = 0.028;
          g.add(label);
          break;
        }
        case 'isopropyl_alcohol': {
          const body = new THREE.Mesh(
            new THREE.CylinderGeometry(0.09, 0.09, 0.28, 8),
            new THREE.MeshLambertMaterial({ color: 0xd8e2e8, emissive: 0x1a3038 })
          );
          body.position.y = 0.09;
          g.add(body);
          const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.06, 8), new THREE.MeshLambertMaterial({ color: 0x2a6c9e }));
          cap.position.y = 0.25;
          g.add(cap);
          break;
        }
        case 'blue_pen': {
          const barrel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.016, 0.014, 0.28, 6),
            new THREE.MeshLambertMaterial({ color: 0x2a66b3, emissive: 0x0b1f3b })
          );
          barrel.rotation.z = Math.PI / 2;
          g.add(barrel);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 6), mats.brass);
          tip.rotation.z = -Math.PI / 2;
          tip.position.x = 0.16;
          g.add(tip);
          break;
        }
        case 'steel_tiffin': {
          const box = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10),
            new THREE.MeshLambertMaterial({ color: 0xadb8bf, emissive: 0x1d2226 })
          );
          box.position.y = 0.06;
          g.add(box);
          break;
        }
      }

      g.position.set(sp.x, baseY + sp.y, sp.z);
      this.scene.add(g);

      this.items.push({
        id: sp.id,
        itemId: sp.itemId,
        floor: sp.floor,
        x: sp.x,
        y: baseY + sp.y,
        z: sp.z,
        mesh: g,
        collected: false,
      });
    }
  }

  private buildNotePickups(): void {
    const paperMat = new THREE.MeshLambertMaterial({
      color: 0xe6dcc2,
      emissive: 0x262014,
    });
    for (const ns of NOTE_SPAWNS) {
      const g = new THREE.Group();
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.34), paperMat);
      g.add(sheet);
      g.position.set(ns.x, ns.floor * FLOOR_H + ns.y, ns.z);
      g.rotation.y = (Math.random() - 0.5) * 0.6;
      this.scene.add(g);
      this.notes.push({
        note: ns.note,
        floor: ns.floor,
        x: ns.x,
        y: ns.floor * FLOOR_H + ns.y,
        z: ns.z,
        mesh: g,
      });
    }
  }

  private buildSchoolLights(): void {
    // ZERO extra PointLights here! All 14 fixtures use glowing emissive tubes + 2 pooled lights dynamically track closest fixtures.
    const fixtureMat = new THREE.MeshLambertMaterial({ color: 0x262928 });
    for (const ls of SCHOOL_LIGHTS) {
      const y = ls.floor * FLOOR_H + ls.y;

      let bulbMat: THREE.MeshBasicMaterial | undefined;
      if (ls.tubeMesh) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.06, 0.14), fixtureMat);
        housing.position.set(ls.x, ls.floor * FLOOR_H + WALL_H - 0.09, ls.z);
        this.scene.add(housing);

        bulbMat = new THREE.MeshBasicMaterial({ color: ls.color });
        const tube = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.045, 0.045), bulbMat);
        tube.position.set(ls.x, ls.floor * FLOOR_H + WALL_H - 0.14, ls.z);
        this.scene.add(tube);
      } else if (ls.emergency) {
        bulbMat = new THREE.MeshBasicMaterial({ color: 0x9b2220 });
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.1), bulbMat);
        lamp.position.set(ls.x, y + 0.2, ls.z);
        this.scene.add(lamp);
      }

      this.fixtures.push({
        baseIntensity: ls.intensity * 1.15,
        color: ls.color,
        distance: ls.distance,
        bulbMat,
        worldPos: new THREE.Vector3(ls.x, y, ls.z),
        flicker: Boolean(ls.flicker),
        emergency: Boolean(ls.emergency),
        phase: Math.random() * 100,
        currentIntensity: ls.intensity,
      });
    }
  }

  // Dedicated 3D Classroom Stage for Examination & Ending B
  private buildExamStage(): void {
    this.teacherExamStage.position.set(120, 0, 0);
    this.scene.add(this.teacherExamStage);

    const wallMat = new THREE.MeshLambertMaterial({ map: this.textures.wallClassroom });
    const floorMat = new THREE.MeshLambertMaterial({ map: this.textures.floorClassroom });
    const boardMat = new THREE.MeshLambertMaterial({ map: this.textures.chalkboardExam });
    const deskMat = new THREE.MeshLambertMaterial({ map: this.textures.woodDesk });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.1, 10), floorMat);
    floor.position.set(0, -0.05, 0);
    this.teacherExamStage.add(floor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 0.2), wallMat);
    backWall.position.set(0, 2.1, -3.8);
    this.teacherExamStage.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 10), wallMat);
    leftWall.position.set(-5, 2.1, 0);
    this.teacherExamStage.add(leftWall);

    const rightWall = leftWall.clone();
    rightWall.position.set(5, 2.1, 0);
    this.teacherExamStage.add(rightWall);

    const board = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.2), boardMat);
    board.position.set(0, 2.05, -3.68);
    this.teacherExamStage.add(board);

    const desk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.2), deskMat);
    desk.position.set(0, 0.75, 1.1);
    this.teacherExamStage.add(desk);

    // 3D Maths Lab Manual prop that physically slides across the desk in ENDING_SUBMITTED & shows in THE_NOTEBOOK
    const manualGroup = new THREE.Group();
    const coverMat = new THREE.MeshLambertMaterial({ color: 0x6e3124 });
    const pagesMat = new THREE.MeshLambertMaterial({ color: 0xe6dec8 });
    const spineMat = new THREE.MeshLambertMaterial({ color: 0x3b1812 });
    const labelTex = this.textures.makeSignTexture('MATHS LAB', 'MANUAL X-A');
    const labelMat = new THREE.MeshLambertMaterial({ map: labelTex });
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.042, 0.72), pagesMat);
    manualGroup.add(pages);
    const coverTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.014, 0.74), coverMat);
    coverTop.position.y = 0.026;
    manualGroup.add(coverTop);
    const coverBot = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.014, 0.74), coverMat);
    coverBot.position.y = -0.026;
    manualGroup.add(coverBot);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.068, 0.74), spineMat);
    spine.position.x = -0.28;
    manualGroup.add(spine);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.16), labelMat);
    label.rotation.x = -Math.PI / 2;
    label.position.set(0.02, 0.035, -0.06);
    manualGroup.add(label);
    manualGroup.position.set(0, 0.835, 1.0);
    manualGroup.rotation.y = 0.08;
    this.cutsceneManualProp = manualGroup;
    this.teacherExamStage.add(manualGroup);
  }

  private buildTeacherBillboard(): void {
    this.teacherGroup = new THREE.Group();
    this.teacherGroup.position.copy(this.teacherPos);

    const fallbackCanvas = document.createElement('canvas');
    fallbackCanvas.width = 256;
    fallbackCanvas.height = 256;
    const fctx = fallbackCanvas.getContext('2d')!;
    fctx.fillStyle = '#181c1e';
    fctx.beginPath();
    fctx.arc(128, 128, 118, 0, Math.PI * 2);
    fctx.fill();
    fctx.fillStyle = '#c4bbb0';
    fctx.font = 'bold 28px Georgia, serif';
    fctx.textAlign = 'center';
    fctx.fillText('TEACHER', 128, 138);
    const fallbackTex = new THREE.CanvasTexture(fallbackCanvas);
    fallbackTex.colorSpace = THREE.SRGBColorSpace;

    // Crisp eerie fluorescent-lit teacher billboard (fast Lambert material)
    this.teacherMat = new THREE.MeshLambertMaterial({
      map: fallbackTex,
      color: 0xc2cbc4,
      transparent: true,
      alphaTest: 0.12,
      emissive: 0x161c19,
      emissiveMap: fallbackTex,
      emissiveIntensity: 0.24,
      side: THREE.DoubleSide,
    });

    const planeGeo = new THREE.PlaneGeometry(this.teacherScale, this.teacherScale);
    this.teacherMesh = new THREE.Mesh(planeGeo, this.teacherMat);
    this.teacherMesh.position.y = this.teacherYOffset;
    this.teacherGroup.add(this.teacherMesh);

    const bloodDecalMat = new THREE.MeshBasicMaterial({
      map: this.textures.bloodPool,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      color: 0xb01a16,
    });
    this.teacherBloodDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(this.teacherScale * 0.62, this.teacherScale * 0.56),
      bloodDecalMat
    );
    this.teacherBloodDecal.position.set(0.08, -0.32, 0.025);
    this.teacherBloodDecal.visible = this.settings.difficulty === 'nightmare';
    this.teacherMesh.add(this.teacherBloodDecal);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({ map: this.textures.shadowDisc, transparent: true, depthWrite: false, opacity: 0.78 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.teacherGroup.add(shadow);

    this.scene.add(this.teacherGroup);

    this.teacherExamMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 1.95), this.teacherMat);
    this.teacherExamMesh.position.set(2.55, 1.55, -2.55);
    this.teacherExamBloodDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 1.05),
      bloodDecalMat
    );
    this.teacherExamBloodDecal.position.set(0.08, -0.28, 0.025);
    this.teacherExamBloodDecal.visible = this.settings.difficulty === 'nightmare';
    this.teacherExamMesh.add(this.teacherExamBloodDecal);
    this.teacherExamStage.add(this.teacherExamMesh);

    const loader = new THREE.TextureLoader();
    loader.load(
      TEACHER_PNG_URL,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
        this.teacherMat.map = tex;
        this.teacherMat.emissiveMap = tex;
        this.teacherMat.needsUpdate = true;

        const img = tex.image as HTMLImageElement | undefined;
        if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
          const aspect = img.naturalWidth / img.naturalHeight;
          this.teacherMesh.scale.set(aspect >= 1 ? 1 : aspect, aspect >= 1 ? 1 / aspect : 1, 1);
          this.teacherExamMesh.scale.set(aspect >= 1 ? 1 : aspect, aspect >= 1 ? 1 / aspect : 1, 1);
        }
      },
      undefined,
      () => {}
    );
  }

  private resetTeacherForMenu(): void {
    this.teacherPos.set(0, 0, -9.2);
    this.teacherGroup.position.copy(this.teacherPos);
    this.camera.position.set(0, 1.62, 6.4);
    this.camera.lookAt(0, 1.45, -9.0);
  }

  // ===========================================================
  // PUBLIC GAME LIFECYCLE API
  // ===========================================================
  public startNewGame(): void {
    this.audio.unlock();
    this.clearSave();

    this.inventory = [];
    this.collectedIds.clear();
    this.electricalOpened = false;
    this.electricalSolved = false;
    this.gateLocksOpened = 0;
    this.gateOpenAnim = 0;
    this.captureCount = 0;
    this.elapsedSeconds = 0;
    this.activeFailureEnding = null;
    this.activeNote = null;
    this.crouching = false;
    this.hidingSpot = null;
    this.npcSpeech = null;
    this.npcSpeechTimer = 0;
    this.stamina = 1;
    this.flashlightOn = true;
    this.subtitleText = null;

    // Reset doors
    for (const d of this.doors) {
      d.unlocked = !d.lockedBy;
      const spec = DOORS.find((s) => s.id === d.id);
      d.open = Boolean(spec?.startsOpen);
      d.angle = d.open ? d.hingeSign * (Math.PI * 0.48) : 0;
      d.targetAngle = d.angle;
      d.pivot.rotation.y = d.angle;
      if (d.boardsGroup) d.boardsGroup.visible = true;
    }

    // Reset pickups
    this.items.forEach((it) => {
      it.collected = false;
      it.mesh.visible = true;
      const orig = ITEM_SPAWNS.find((s) => s.id === it.id);
      if (orig) {
        it.floor = orig.floor;
        it.x = orig.x;
        it.y = orig.floor * FLOOR_H + orig.y;
        it.z = orig.z;
        it.mesh.position.set(it.x, it.y, it.z);
      }
    });

    // Reset gate & electrical panel
    this.electricalCover.position.set(0.18, 0, 0);
    this.electricalCover.rotation.y = 0;
    this.electricalLedMat.color.setHex(0xcc2b2b);
    this.playerVelX = 0;
    this.playerVelZ = 0;
    this.currentEyeH = 1.62;
    this.externalPause = false;
    this.controls?.clearKeysAndMotion();
    this.gateLeftPanel.rotation.y = 0;
    this.gateRightPanel.rotation.y = 0;
    this.gateLockMeshes.forEach((m) => (m.visible = true));
    if (this.cutsceneManualProp) {
      this.cutsceneManualProp.position.set(0, 0.835, 1.0);
      this.cutsceneManualProp.rotation.set(0, 0.08, 0);
    }
    this.teacherExamMesh.position.set(2.55, 1.55, -2.55);
    if (this.cutscenePhoneGlow) this.cutscenePhoneGlow.color.setHex(0x551212);
    this.currentFov = this.baseFov;
    this.camera.fov = this.baseFov;
    this.camera.updateProjectionMatrix();

    // Spawn player in Reception looking North down the main corridor
    this.playerPos.set(0, 0, 7.6);
    this.playerYaw = 0;
    this.playerPitch = 0;

    // Teacher starts far away on Second Floor (also re-enforced when exiting Intro)
    this.spawnTeacherAwayFromPlayer(2);
    this.teacherWhisperTimer = 9;

    this.phase = GamePhase.INTRO;
    this.saveProgress();
    this.pushHud();
  }

  public continueGame(): void {
    this.audio.unlock();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) {
        this.startNewGame();
        return;
      }
      const save = JSON.parse(raw) as ProgressSnapshot;
      this.startNewGame();

      this.inventory = save.inventory ?? [];
      this.collectedIds = new Set(save.collectedIds ?? []);
      this.electricalOpened = Boolean(save.electricalOpened);
      this.electricalSolved = Boolean(save.electricalSolved);
      this.gateLocksOpened = save.gateLocksOpened ?? 0;
      this.captureCount = save.captureCount ?? 0;
      this.studentName = save.studentName || 'You (Class X-A)';
      this.lastFailureEnding = save.lastFailureEnding ?? null;
      this.usedFailureEndings = save.usedFailureEndings ?? [];
      this.elapsedSeconds = save.elapsedSeconds ?? 0;

      // Sync doors
      for (const d of this.doors) {
        if (save.unlockedDoorIds?.includes(d.id)) {
          d.unlocked = true;
          if (d.boardsGroup) d.boardsGroup.visible = false;
        }
      }
      // Sync pickups
      for (const it of this.items) {
        if (this.collectedIds.has(it.id)) {
          it.collected = true;
          it.mesh.visible = false;
        }
      }
      // Sync electrical panel
      if (this.electricalOpened) {
        this.electricalCover.position.set(0.32, 0, -0.35);
        this.electricalCover.rotation.y = Math.PI * 0.65;
      }
      if (this.electricalSolved) {
        this.electricalLedMat.color.setHex(0x3ad165);
      }
      // Sync gate padlocks
      this.gateLockMeshes.forEach((m, idx) => {
        m.visible = idx >= this.gateLocksOpened;
      });

      this.phase = GamePhase.PLAYING;
      this.requestLock();
      this.pushHud();
    } catch {
      this.startNewGame();
    }
  }

  public beginFromIntro(): void {
    this.audio.unlock();
    // Re-spawn teacher on Second Floor because INTRO uses the menu corridor showcase camera
    this.spawnTeacherAwayFromPlayer(2);
    this.phase = GamePhase.PLAYING;
    this.showSubtitle('Find a way out.', 2.8);
    this.requestLock();
    this.pushHud();
  }

  public resumeGame(): void {
    this.audio.unlock();
    this.activeNote = null;
    this.phase = GamePhase.PLAYING;
    this.requestLock();
    this.pushHud();
  }

  public pauseGame(): void {
    if (this.phase === GamePhase.PLAYING) {
      this.phase = GamePhase.PAUSED;
      this.controls.clearKeysAndMotion();
      this.playerVelX = 0;
      this.playerVelZ = 0;
      this.releaseLock();
      this.audio.setChaseMode(false);
      this.pushHud(true);
    }
  }

  public setExternalPause(paused: boolean): void {
    this.externalPause = paused;
    if (paused) {
      this.controls.clearKeysAndMotion();
      this.playerVelX = 0;
      this.playerVelZ = 0;
      this.releaseLock();
      this.audio.setChaseMode(false);
    } else if (this.phase === GamePhase.PLAYING) {
      this.requestLock();
    }
  }

  public returnToMenu(): void {
    this.controls?.clearKeysAndMotion();
    this.releaseLock();
    this.audio.setChaseMode(false);
    this.externalPause = false;
    this.phase = GamePhase.MENU;
    this.hidingSpot = null;
    this.resetTeacherForMenu();
    this.pushHud(true);
  }

  public completeElectricalPuzzle(): void {
    this.electricalSolved = true;
    this.electricalLedMat.color.setHex(0x3ad165);
    this.audio.playBreakerClunk();
    this.emitNoise(ELECTRICAL_PANEL_POS.x, 0, ELECTRICAL_PANEL_POS.z, 21);
    this.showSubtitle('Power cut. Three padlocks left.');
    this.saveProgress();
    this.phase = GamePhase.PLAYING;
    this.requestLock();
    this.pushHud();
  }

  public openManualPuzzle(): void {
    if (!this.inventory.includes('lab_manual_raw')) return;
    if (!this.inventory.includes('isopropyl_alcohol') || !this.inventory.includes('blue_pen')) {
      this.showSubtitle('Need solvent and a blue pen.');
      return;
    }
    this.releaseLock();
    this.phase = GamePhase.PUZZLE_MANUAL;
    this.pushHud();
  }

  public completeManualPuzzle(customName: string): void {
    this.studentName = customName.trim() || 'You (Class X-A)';
    this.inventory = this.inventory.filter(
      (id) => id !== 'lab_manual_raw' && id !== 'isopropyl_alcohol' && id !== 'blue_pen'
    );
    if (!this.inventory.includes('lab_manual_ready')) {
      this.inventory.push('lab_manual_ready');
    }
    this.audio.playPickup();
    this.showSubtitle('Find him. Hand it over.');
    this.saveProgress();
    this.phase = GamePhase.PLAYING;
    this.requestLock();
    this.pushHud();
  }

  public closeOverlay(): void {
    if (
      this.phase === GamePhase.PUZZLE_ELECTRICAL ||
      this.phase === GamePhase.PUZZLE_MANUAL ||
      this.phase === GamePhase.NOTE_READ
    ) {
      this.activeNote = null;
      this.phase = GamePhase.PLAYING;
      this.requestLock();
      this.pushHud();
    }
  }

  public dropItem(itemId: ItemId): void {
    if (!ITEM_DEFS[itemId].droppable) return;
    const idx = this.inventory.indexOf(itemId);
    if (idx === -1) return;
    this.inventory.splice(idx, 1);

    const floor = getFloorIndex(this.playerPos.y);
    const dropObj = this.items.find((it) => it.itemId === itemId);
    if (dropObj) {
      dropObj.collected = false;
      dropObj.floor = floor;
      dropObj.x = this.playerPos.x - Math.sin(this.playerYaw) * 0.7;
      dropObj.z = this.playerPos.z - Math.cos(this.playerYaw) * 0.7;
      dropObj.y = this.playerPos.y + 0.08;
      dropObj.mesh.position.set(dropObj.x, dropObj.y, dropObj.z);
      dropObj.mesh.visible = true;
    }

    this.audio.playDropClatter();
    this.emitNoise(this.playerPos.x, this.playerPos.y, this.playerPos.z, 22);
    this.showSubtitle('He heard that.', 2.2);
    this.pushHud();
  }

  public handleExamResult(passed: boolean): void {
    if (passed) {
      // Release back into the school! Preserve ALL items & unlocked doors! Teacher becomes more aggressive.
      this.hidingSpot = null;
      this.crouching = false;
      this.playerPos.set(0, 0, 7.2);
      this.playerYaw = 0;
      this.playerPitch = 0;
      this.stamina = 1;
      this.flashlightOn = true;
      const diff = DIFFICULTY_CONFIG[this.settings.difficulty];
      const remaining = Math.max(0, diff.maxCaptures - this.captureCount);
      this.spawnTeacherAwayFromPlayer(this.captureCount % 2 === 1 ? 1 : 2);
      this.phase = GamePhase.PLAYING;
      this.showSubtitle(
        remaining <= 1 ? 'Last chance left.' : `${remaining} chances remaining.`
      );
      this.saveProgress();
      this.requestLock();
      this.pushHud();
    } else {
      this.triggerRandomFailureEnding();
    }
  }

  public triggerPuzzleNoise(): void {
    this.emitNoise(this.playerPos.x, this.playerPos.y, this.playerPos.z, 26);
    this.screenShake = Math.max(this.screenShake, 0.08);
    this.showSubtitle('He heard that.', 2.0);
  }

  private triggerRandomFailureEnding(): void {
    this.controls?.clearKeysAndMotion();
    this.releaseLock();
    this.audio.setChaseMode(false);
    this.audio.playEndingChime('fail');
    this.clearSave();

    const pool: FailureEndingId[] = [
      FailureEndingId.THE_HALLWAY,
      FailureEndingId.THE_NOTEBOOK,
      FailureEndingId.THE_PHONE_CALL,
      FailureEndingId.THE_CLASSROOM,
      FailureEndingId.THE_MISSING_STUDENT,
    ];
    let available = pool.filter((e) => !this.usedFailureEndings.includes(e) && e !== this.lastFailureEnding);
    if (available.length === 0) {
      available = pool.filter((e) => e !== this.lastFailureEnding);
    }
    const chosen = available[Math.floor(Math.random() * available.length)];
    this.activeFailureEnding = chosen;
    this.lastFailureEnding = chosen;
    this.usedFailureEndings.push(chosen);
    this.endingTimer = 0;
    this.phase = GamePhase.ENDING_FAILURE;
    this.pushHud(true);
  }

  // Mobile Control Hooks
  public setTouchMove(x: number, y: number): void {
    this.controls.setTouchMove(x, y);
  }

  public addTouchLook(dx: number, dy: number): void {
    this.controls.addTouchLook(dx, dy);
  }

  public dismissNpcSpeech(): void {
    this.npcSpeech = null;
    this.npcSpeechTimer = 0;
    this.pushHud(true);
  }

  public toggleCrouch(): void {
    if (this.hidingSpot) return;
    this.crouching = !this.crouching;
    this.pushHud(true);
  }

  public setTouchSprint(active: boolean): void {
    this.controls.setTouchSprint(active);
  }

  public toggleFlashlight(): void {
    this.audio.unlock();
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick(this.flashlightOn);
    this.pushHud();
  }

  public triggerInteract(): void {
    this.audio.unlock();
    if (this.phase !== GamePhase.PLAYING) return;
    if (this.hidingSpot) {
      this.exitHiding();
      return;
    }
    if (this.currentInteractAction) {
      this.currentInteractAction();
    }
  }

  private exitHiding(): void {
    if (!this.hidingSpot) return;
    this.audio.playLockerClank();
    const safe = this.findSafeExitPosition(
      this.hidingSpot.exitX,
      this.hidingSpot.floor * FLOOR_H,
      this.hidingSpot.exitZ,
      0.34
    );
    this.playerPos.set(safe.x, this.hidingSpot.floor * FLOOR_H, safe.z);
    this.playerVelX = 0;
    this.playerVelZ = 0;
    this.hidingSpot = null;
    this.resolvePlayerCollisions(0.34);
    this.emitNoise(this.playerPos.x, this.playerPos.y, this.playerPos.z, 6);
    this.pushHud();
  }

  private findSafeExitPosition(tx: number, ty: number, tz: number, radius: number): { x: number; z: number } {
    if (!this.isBlocked(tx, ty, tz, radius)) {
      return { x: tx, z: tz };
    }
    for (let r = 0.25; r <= 1.8; r += 0.25) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        const cx = tx + Math.cos(ang) * r;
        const cz = tz + Math.sin(ang) * r;
        if (!this.isBlocked(cx, ty, cz, radius)) {
          return { x: cx, z: cz };
        }
      }
    }
    return { x: tx, z: tz };
  }

  private spawnTeacherAwayFromPlayer(preferredFloor: number): void {
    const pFloor = getFloorIndex(this.playerPos.y);
    let candidates = this.waypoints.filter(
      (w) =>
        w.floor === preferredFloor &&
        w.floor !== pFloor &&
        !w.roomId?.includes('archive') &&
        Math.hypot(w.x - this.playerPos.x, w.z - this.playerPos.z) > 12
    );
    if (candidates.length === 0) {
      candidates = this.waypoints.filter(
        (w) => w.floor === preferredFloor && !w.roomId?.includes('archive')
      );
    }
    const pick = candidates[Math.floor(Math.random() * candidates.length)] || this.waypoints[0];
    this.teacherPos.set(pick.x, pick.y, pick.z);
    this.teacherGroup.position.copy(this.teacherPos);
    this.teacherState = TeacherState.PATROL;
    this.teacherPath = [];
    this.teacherPauseTimer = 3.2;
    this.teacherStuckTimer = 0;
    this.teacherSearchTimer = 0;
    this.teacherLastSeenPlayer.set(pick.x, pick.y, pick.z);
  }

  private emitNoise(x: number, y: number, z: number, radius: number): void {
    const diff = DIFFICULTY_CONFIG[this.settings.difficulty];
    const noise: ActiveNoise = { x, y, z, radius };
    const dist = this.teacherPos.distanceTo(_vecA.set(noise.x, noise.y, noise.z));
    const hearingBoost = diff.hearingMult * (1 + this.captureCount * 0.18);
    if (dist <= noise.radius * hearingBoost && this.teacherState !== TeacherState.CHASE && this.teacherState !== TeacherState.CAPTURE) {
      this.teacherState = TeacherState.INVESTIGATE;
      this.teacherLastSeenPlayer.set(x, y, z);
      const nearest = this.findNearestWaypoint(x, y, z);
      this.setTeacherPathTo(nearest);
    }
  }

  private showSubtitle(text: string, duration = 3.8): void {
    this.subtitleText = text;
    this.subtitleTimer = duration;
  }

  // ===========================================================
  // INPUT & POINTER LOCK (delegated to PlayerInputController)
  // ===========================================================
  private attachEvents(): void {
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('orientationchange', this.onResizeBound);
    window.visualViewport?.addEventListener('resize', this.onResizeBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.controls = new PlayerInputController(this.renderer.domElement, {
      onInteract: () => this.triggerInteract(),
      onToggleCrouch: () => this.toggleCrouch(),
      onDropTiffin: () => {
        if (this.inventory.includes('steel_tiffin')) this.dropItem('steel_tiffin');
      },
      onOpenManual: () => {
        if (this.inventory.includes('lab_manual_raw')) this.openManualPuzzle();
      },
      onEscape: () => {
        if (this.phase === GamePhase.PLAYING) {
          this.pauseGame();
        } else if (this.phase === GamePhase.PAUSED) {
          this.resumeGame();
        } else if (
          this.phase === GamePhase.PUZZLE_ELECTRICAL ||
          this.phase === GamePhase.PUZZLE_MANUAL ||
          this.phase === GamePhase.NOTE_READ
        ) {
          this.closeOverlay();
        }
      },
      onUnlockAudio: () => this.audio.unlock(),
      onPointerLockChange: (locked) => {
        this.pointerLocked = locked;
        this.pushHud(true);
      },
      canAcceptGameplayInput: () => this.phase === GamePhase.PLAYING && !this.externalPause,
      isActiveLookAllowed: () => this.phase === GamePhase.PLAYING && !this.externalPause,
      isPlaying: () => this.phase === GamePhase.PLAYING,
    });
  }

  private requestLock(): void {
    this.controls?.requestPointerLock();
  }

  private releaseLock(): void {
    this.controls?.releasePointerLock();
  }

  private computeBaseFov(aspect: number): number {
    // Keep horizontal framing consistent across phones (portrait/landscape), tablets (4:3), and laptops (16:9)
    if (aspect < 1.0) return 80;
    if (aspect < 1.35) return 72;
    if (aspect < 1.6) return 68;
    return 64;
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    this.baseFov = this.computeBaseFov(aspect);
    this.camera.aspect = aspect;
    if (
      this.phase !== GamePhase.ENDING_GATE &&
      this.phase !== GamePhase.ENDING_SUBMITTED &&
      this.phase !== GamePhase.ENDING_FAILURE
    ) {
      this.currentFov = this.baseFov;
      this.camera.fov = this.baseFov;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ===========================================================
  // COLLISION & LINE OF SIGHT
  // ===========================================================
  private isBlocked(x: number, y: number, z: number, radius: number): boolean {
    const fl = getFloorIndex(y);
    const list = this.collidersByFloor[fl];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.doorId === 'main_gate' && this.gateOpenAnim > 0.65) continue;
      if (c.doorId && c.doorId !== 'main_gate') {
        const door = this.doorMap.get(c.doorId);
        if (door && door.open) continue;
      }
      if (c.hidingSpotId && this.hidingSpot && c.hidingSpotId === this.hidingSpot.id) continue;
      if (y + 1.55 < c.minY || y + 0.25 > c.maxY) continue;
      const closestX = Math.max(c.minX, Math.min(x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(z, c.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < radius * radius) {
        return true;
      }
    }
    return false;
  }

  private resolvePlayerCollisions(radius: number): void {
    const fl = getFloorIndex(this.playerPos.y);
    const list = this.collidersByFloor[fl];
    const rSq = radius * radius;
    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (c.doorId === 'main_gate' && this.gateOpenAnim > 0.65) continue;
        if (c.doorId && c.doorId !== 'main_gate') {
          const door = this.doorMap.get(c.doorId);
          if (door && door.open) continue;
        }
        if (c.hidingSpotId && this.hidingSpot && c.hidingSpotId === this.hidingSpot.id) continue;
        if (this.playerPos.y + 1.55 < c.minY || this.playerPos.y + 0.25 > c.maxY) continue;

        const closestX = Math.max(c.minX, Math.min(this.playerPos.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(this.playerPos.z, c.maxZ));
        const dx = this.playerPos.x - closestX;
        const dz = this.playerPos.z - closestZ;
        const dSq = dx * dx + dz * dz;

        if (dSq < rSq) {
          pushed = true;
          if (dSq > 0.00001) {
            const d = Math.sqrt(dSq);
            const push = radius - d + 0.002;
            this.playerPos.x += (dx / d) * push;
            this.playerPos.z += (dz / d) * push;
          } else {
            // Center is directly inside box -> push out along nearest edge!
            const dl = Math.abs(this.playerPos.x - c.minX);
            const dr = Math.abs(c.maxX - this.playerPos.x);
            const db = Math.abs(this.playerPos.z - c.minZ);
            const df = Math.abs(c.maxZ - this.playerPos.z);
            const m = Math.min(dl, dr, db, df);
            if (m === dl) this.playerPos.x = c.minX - radius - 0.002;
            else if (m === dr) this.playerPos.x = c.maxX + radius + 0.002;
            else if (m === db) this.playerPos.z = c.minZ - radius - 0.002;
            else this.playerPos.z = c.maxZ + radius + 0.002;
          }
        }
      }
      if (!pushed) break;
    }
  }

  private hasLineOfSight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    // Same floor check within 2.4m vertical tolerance
    if (Math.abs(ay - by) > 2.4) return false;
    const list = this.collidersByFloor[getFloorIndex(ay)];
    const steps = 10;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + (bx - ax) * t;
      const sy = ay + (by - ay) * t;
      const sz = az + (bz - az) * t;
      for (let j = 0; j < list.length; j++) {
        const c = list[j];
        if (!c.isWall) continue;
        if (c.doorId && c.doorId !== 'main_gate') {
          const d = this.doorMap.get(c.doorId);
          if (d && d.open) continue;
        }
        if (sy < c.minY || sy > c.maxY) continue;
        if (sx >= c.minX && sx <= c.maxX && sz >= c.minZ && sz <= c.maxZ) return false;
      }
    }
    return true;
  }

  // ===========================================================
  // A* PATHFINDING OVER 3-FLOOR SCHOOL GRAPH
  // ===========================================================
  private findNearestWaypoint(x: number, y: number, z: number): WaypointNode {
    let best = this.waypoints[0];
    let bestDist = Infinity;
    for (const w of this.waypoints) {
      const d = Math.hypot(w.x - x, (w.y - y) * 2.2, w.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = w;
      }
    }
    return best;
  }

  private setTeacherPathTo(goal: WaypointNode): void {
    const start = this.findNearestWaypoint(this.teacherPos.x, this.teacherPos.y, this.teacherPos.z);
    if (start.id === goal.id) {
      this.teacherPath = [goal];
      return;
    }

    const open: WaypointNode[] = [start];
    const cameFrom = new Map<string, WaypointNode>();
    const gScore = new Map<string, number>([[start.id, 0]]);
    const fScore = new Map<string, number>([[start.id, Math.hypot(start.x - goal.x, (start.y - goal.y) * 1.8, start.z - goal.z)]]);
    const closed = new Set<string>();

    const isRoomLocked = (roomId?: string): boolean => {
      if (!roomId) return false;
      const room = ROOMS.find((r) => r.id === roomId);
      if (!room?.lockedBy) return false;
      const d = this.doors.find((dr) => dr.id === room.doorId);
      return Boolean(d && !d.unlocked);
    };

    while (open.length > 0) {
      open.sort((a, b) => (fScore.get(a.id) ?? Infinity) - (fScore.get(b.id) ?? Infinity));
      const current = open.shift()!;
      if (current.id === goal.id) {
        const path: WaypointNode[] = [current];
        let cur = current;
        while (cameFrom.has(cur.id)) {
          cur = cameFrom.get(cur.id)!;
          path.unshift(cur);
        }
        this.teacherPath = path;
        return;
      }
      closed.add(current.id);

      for (const nId of current.neighbors) {
        if (closed.has(nId)) continue;
        const neighbor = this.waypoints.find((w) => w.id === nId);
        if (!neighbor || isRoomLocked(neighbor.roomId)) continue;

        const tentative = (gScore.get(current.id) ?? Infinity) + Math.hypot(neighbor.x - current.x, (neighbor.y - current.y) * 1.6, neighbor.z - current.z);
        if (tentative < (gScore.get(nId) ?? Infinity)) {
          cameFrom.set(nId, current);
          gScore.set(nId, tentative);
          fScore.set(nId, tentative + Math.hypot(neighbor.x - goal.x, (neighbor.y - goal.y) * 1.6, neighbor.z - goal.z));
          if (!open.includes(neighbor)) open.push(neighbor);
        }
      }
    }

    this.teacherPath = [];
  }

  private pickNextPatrolTarget(): WaypointNode {
    const unlocked = this.waypoints.filter((w) => {
      if (!w.roomId) return true;
      const r = ROOMS.find((rm) => rm.id === w.roomId);
      if (!r?.lockedBy) return true;
      const d = this.doors.find((dr) => dr.id === r.doorId);
      return Boolean(d?.unlocked);
    });
    const weighted = unlocked.filter((w) => w.isPauseSpot || w.roomId);
    const pool = weighted.length > 0 ? weighted : unlocked;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // ===========================================================
  // MAIN SIMULATION LOOP
  // ===========================================================
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.tick(), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.updateFlickerLights(now * 0.001, dt);
    this.updateDoors(dt);
    this.updateCeilingFans(dt);
    this.updateSubtitle(dt);

    if (this.npcSpeechTimer > 0) {
      this.npcSpeechTimer -= dt;
      if (this.npcSpeechTimer <= 0) {
        this.npcSpeech = null;
        this.pushHud();
      }
    }
    if (this.npcHead && this.npcGroup) {
      const t = now * 0.001;
      this.npcHead.rotation.y = Math.sin(t * 0.7) * 0.14;
      this.npcHead.rotation.x = 0.08 + Math.sin(t * 1.15) * 0.04;
      this.npcGroup.scale.y = 1 + Math.sin(t * 1.6) * 0.008;
    }

    if (this.phase === GamePhase.MENU || this.phase === GamePhase.INTRO) {
      this.updateMenuCamera(dt);
      this.audio.updateAtmosphere(0.1, 0.35, false, true);
    } else if (this.phase === GamePhase.PLAYING) {
      if (!this.externalPause) {
        this.elapsedSeconds += dt;
        this.updatePlayer(dt);
        this.updateInteractionPrompt();
        this.updateTeacherAI(dt);
        this.updateGateAnimation(dt);
        this.updateAmbientStings(dt);
      }
    } else if (this.phase === GamePhase.CAPTURE_STING) {
      this.captureStingTimer -= dt;
      this.screenShake = Math.max(0.04, this.screenShake - dt * 0.14);
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      this.camera.position.set(
        this.playerPos.x + sx,
        this.playerPos.y + 1.56 + sy,
        this.playerPos.z
      );
      this.camera.lookAt(this.teacherPos.x, this.teacherPos.y + 1.38, this.teacherPos.z);
      // Harsh flickering overhead strobe during jumpscare capture
      const strobe = Math.random() > 0.32 ? 1.25 : 0.22;
      this.ambientHemi.intensity = this.baseHemiIntensity * strobe;
      this.ambientBase.intensity = this.baseAmbientIntensity * strobe;
      if (this.captureStingTimer <= 0) {
        if (this.captureCount >= DIFFICULTY_CONFIG[this.settings.difficulty].maxCaptures) {
          this.triggerRandomFailureEnding();
        } else {
          this.phase = GamePhase.EXAM;
          this.pushHud();
        }
      }
    } else if (this.phase === GamePhase.EXAM) {
      // Dedicated 3D classroom view facing blackboard + teacher billboard
      if (Math.abs(this.camera.fov - this.baseFov) > 0.05) {
        this.currentFov = this.baseFov;
        this.camera.fov = this.baseFov;
        this.camera.updateProjectionMatrix();
      }
      if (this.cutsceneManualProp) {
        this.cutsceneManualProp.position.set(0, 0.835, 1.0);
        this.cutsceneManualProp.rotation.set(0, 0.08, 0);
      }
      this.teacherExamMesh.position.set(2.55, 1.55, -2.55);
      this.camera.position.set(120, 1.38, 1.45);
      this.camera.lookAt(120, 1.9, -3.65);
      this.teacherExamMesh.lookAt(120, 1.55, 1.45);
      this.pooledTubeLight.position.set(120, 3.25, -1.0);
      this.pooledTubeLight.color.setHex(0xdce8d5);
      this.pooledTubeLight.intensity = 16;
      this.pooledTubeLight.distance = 18;
      this.pooledEmergLight.intensity = 0;
      this.audio.updateAtmosphere(0.28, 0.2, false, true);
    } else if (this.phase === GamePhase.ENDING_GATE) {
      this.endingTimer += dt;
      this.updateGateEndingCutscene(this.endingTimer);
    } else if (this.phase === GamePhase.ENDING_SUBMITTED) {
      this.endingTimer += dt;
      this.updateSubmittedCutscene(this.endingTimer);
    } else if (this.phase === GamePhase.ENDING_FAILURE) {
      this.endingTimer += dt;
      this.updateFailureCutscene(this.endingTimer);
    }

    // Subtle floating idle bob on uncollected pickups
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i];
      if (!it.collected) {
        it.mesh.rotation.y += dt * 0.55;
        it.mesh.position.y = it.y + Math.sin(now * 0.002 + it.x) * 0.02;
      }
    }

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.16) {
      this.hudTimer = 0;
      if (this.phase === GamePhase.PLAYING && !this.externalPause) {
        this.pushHud();
      }
    }

    this.scheduleNextFrame();
  }

  private updateMenuCamera(dt: number): void {
    this.setCutsceneFov(this.baseFov);
    this.teacherMenuPhase += dt;
    const sway = Math.sin(this.teacherMenuPhase * 0.28) * 0.42;
    this.camera.position.set(sway, 1.62, 6.2);
    this.camera.lookAt(0, 1.5, -9.0);
    // Teacher eerily visible down the fluorescent-lit flickering corridor
    this.teacherPos.set(Math.sin(this.teacherMenuPhase * 0.16) * 0.25, 0, -8.5);
    this.teacherGroup.position.copy(this.teacherPos);
    this.teacherMesh.rotation.y = Math.atan2(
      this.camera.position.x - this.teacherPos.x,
      this.camera.position.z - this.teacherPos.z
    );
  }

  private updateFlickerLights(t: number, dt: number): void {
    const camPos = this.camera.position;
    let bestTube: FixtureRuntime | null = null;
    let bestTubeDist = Infinity;
    let bestEmerg: FixtureRuntime | null = null;
    let bestEmergDist = Infinity;

    // Haunted school voltage-dip flicker: subtle ambient dips normally, heavy eerie strobe when teacher is close!
    const tDist =
      this.phase === GamePhase.PLAYING ? this.teacherPos.distanceTo(this.playerPos) : 14;
    let globalDip = 1.0;
    const isNightmare = this.settings.difficulty === 'nightmare';
    const ambientSurge = Math.sin(t * (isNightmare ? 1.35 : 0.85)) * Math.sin(t * (isNightmare ? 5.2 : 3.7));
    if (ambientSurge > (isNightmare ? 0.62 : 0.86)) {
      globalDip = isNightmare ? 0.54 : 0.62;
    }
    if (this.phase === GamePhase.MENU || this.phase === GamePhase.INTRO) {
      const mFlicker = Math.sin(t * 5.2) * Math.sin(t * 17.4);
      if (mFlicker > 0.78) globalDip = 0.42;
    } else if (this.phase === GamePhase.PLAYING && (this.teacherState === TeacherState.CHASE || tDist < 12)) {
      const nearFactor = this.teacherState === TeacherState.CHASE ? 1 : Math.max(0, 1 - tDist / 12);
      const stutterWave = Math.sin(t * 13.7) * Math.sin(t * 29.1);
      if (stutterWave > (isNightmare ? 0.28 : 0.42) - nearFactor * 0.22) {
        globalDip = 0.34 + (1 - nearFactor) * 0.32;
      }
    }
    this.powerDipFactor = THREE.MathUtils.damp(this.powerDipFactor, globalDip, 24, dt);

    const isCutscene =
      this.phase === GamePhase.ENDING_GATE ||
      this.phase === GamePhase.ENDING_SUBMITTED ||
      this.phase === GamePhase.ENDING_FAILURE;

    if (this.phase !== GamePhase.CAPTURE_STING && !isCutscene) {
      this.ambientHemi.intensity = this.baseHemiIntensity * this.powerDipFactor;
      this.ambientBase.intensity = this.baseAmbientIntensity * (0.45 + 0.55 * this.powerDipFactor);
    }

    for (let i = 0; i < this.fixtures.length; i++) {
      const fx = this.fixtures[i];
      let factor = 1.0;
      if (fx.flicker) {
        const n = Math.sin(t * 6.9 + fx.phase) * Math.sin(t * 19.7 + fx.phase * 1.9);
        const burst = Math.sin(t * 2.1 + fx.phase * 0.7);
        if (n > 0.62 || burst > 0.93) factor = 0.14;
      } else {
        // Even "steady" school tubes faintly hum/dim slightly during power dips
        factor = 0.78 + 0.22 * this.powerDipFactor;
      }
      fx.currentIntensity = fx.baseIntensity * factor * this.powerDipFactor;

      if (fx.bulbMat) {
        const baseColor = fx.emergency ? 0xb52b26 : fx.color;
        const r = ((baseColor >> 16) & 255) / 255;
        const g = ((baseColor >> 8) & 255) / 255;
        const b = (baseColor & 255) / 255;
        const scale = 0.28 + factor * 0.72;
        fx.bulbMat.color.setRGB(r * scale, g * scale, b * scale);
      }

      const d = fx.worldPos.distanceToSquared(camPos);
      if (fx.emergency) {
        if (d < bestEmergDist) {
          bestEmergDist = d;
          bestEmerg = fx;
        }
      } else {
        if (d < bestTubeDist) {
          bestTubeDist = d;
          bestTube = fx;
        }
      }
    }

    if (this.phase === GamePhase.EXAM || isCutscene) return;

    if (bestTube && bestTubeDist < 320) {
      this.pooledTubeLight.position.copy(bestTube.worldPos);
      this.pooledTubeLight.color.setHex(bestTube.color);
      this.pooledTubeLight.distance = 18;
      this.pooledTubeLight.intensity = bestTube.currentIntensity * 0.95;
    } else {
      this.pooledTubeLight.intensity = 0;
    }

    if (bestEmerg && bestEmergDist < 225) {
      this.pooledEmergLight.position.copy(bestEmerg.worldPos);
      this.pooledEmergLight.color.setHex(0xb02822);
      this.pooledEmergLight.distance = 13;
      this.pooledEmergLight.intensity = bestEmerg.currentIntensity * 0.8;
    } else {
      this.pooledEmergLight.intensity = 0;
    }
  }

  private updateDoors(dt: number): void {
    for (const d of this.doors) {
      d.angle = THREE.MathUtils.damp(d.angle, d.targetAngle, 7.5, dt);
      d.pivot.rotation.y = d.angle;
    }
  }

  private updateGateAnimation(dt: number): void {
    if (this.gateLocksOpened >= 3 && this.electricalSolved && this.gateOpenAnim > 0) {
      this.gateOpenAnim = Math.min(1, this.gateOpenAnim + dt * 0.85);
      this.gateLeftPanel.rotation.y = -this.gateOpenAnim * Math.PI * 0.45;
      this.gateRightPanel.rotation.y = this.gateOpenAnim * Math.PI * 0.45;

      // Player walks through open gate -> Ending A!
      if (this.playerPos.z > 13.6) {
        this.releaseLock();
        this.audio.setChaseMode(false);
        this.audio.playEndingChime('escape');
        this.clearSave();
        this.endingTimer = 0;
        this.phase = GamePhase.ENDING_GATE;
        this.pushHud();
      }
    }
  }

  private updateCeilingFans(dt: number): void {
    for (let i = 0; i < this.ceilingFans.length; i++) {
      // Only a couple fans slowly turn lazily after hours
      if (i % 5 === 0) this.ceilingFans[i].rotation.y += dt * 0.55;
    }
  }

  private updateSubtitle(dt: number): void {
    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) this.subtitleText = null;
    }
  }

  private smooth01(v: number): number {
    const c = Math.max(0, Math.min(1, v));
    return c * c * (3 - 2 * c);
  }

  private setCutsceneFov(fov: number): void {
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  // Good Ending A (Main Gate): 3-shot 6.2s cutscene
  private updateGateEndingCutscene(elapsed: number): void {
    this.ambientHemi.intensity = Math.max(0.95, this.baseHemiIntensity);
    this.ambientBase.intensity = Math.max(0.4, this.baseAmbientIntensity);
    this.pooledTubeLight.position.set(0, 3.05, 11.4);
    this.pooledTubeLight.color.setHex(0xd6e2dc);
    this.pooledTubeLight.distance = 22;
    this.pooledTubeLight.intensity = 15;
    this.pooledEmergLight.intensity = 0;

    if (elapsed < 2.1) {
      // Shot 1: Bursting out past the open iron gate into the moonlit courtyard
      const u = this.smooth01(elapsed / 2.1);
      const bob = Math.sin(elapsed * 12) * 0.06;
      this.setCutsceneFov(72);
      this.gateLeftPanel.rotation.y = -Math.PI * 0.45;
      this.gateRightPanel.rotation.y = Math.PI * 0.45;
      this.teacherPos.set(0, 0, 10.6);
      this.teacherGroup.position.copy(this.teacherPos);
      this.camera.position.set(Math.sin(elapsed * 3.1) * 0.16, 1.58 + bob, 11.4 + u * 7.6);
      this.camera.lookAt(0, 1.65, 28);
    } else if (elapsed < 4.2) {
      // Shot 2: Whip-turn back toward the glowing doorway as the teacher calmly steps in
      const u = this.smooth01((elapsed - 2.1) / 2.1);
      this.setCutsceneFov(56);
      this.gateLeftPanel.rotation.y = -Math.PI * 0.45;
      this.gateRightPanel.rotation.y = Math.PI * 0.45;
      this.teacherPos.set(0, 0, 11.2 + u * 1.15);
      this.teacherGroup.position.copy(this.teacherPos);
      this.camera.position.set(0.55 - u * 0.35, 1.58, 19.6 + u * 0.9);
      this.camera.lookAt(0, 1.52, 12.1);
      this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
    } else {
      // Shot 3: Wide pull-back as the iron gates swing shut behind him
      const u = this.smooth01((elapsed - 4.2) / 1.9);
      this.setCutsceneFov(62);
      this.gateLeftPanel.rotation.y = -(1 - u) * Math.PI * 0.45;
      this.gateRightPanel.rotation.y = (1 - u) * Math.PI * 0.45;
      this.teacherPos.set(0, 0, 12.35);
      this.teacherGroup.position.copy(this.teacherPos);
      this.camera.position.set(-0.2 + u * 0.4, 1.62 + u * 0.18, 20.5 + u * 3.8);
      this.camera.lookAt(0, 1.52, 12.8);
      this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
    }
  }

  // Good Ending B (Submitted): 3-shot 6.2s cutscene with physical sliding manual prop
  private updateSubmittedCutscene(elapsed: number): void {
    this.ambientHemi.intensity = Math.max(0.85, this.baseHemiIntensity);
    this.ambientBase.intensity = Math.max(0.36, this.baseAmbientIntensity);
    this.pooledTubeLight.position.set(120, 3.2, -0.8);
    this.pooledTubeLight.distance = 20;
    this.pooledEmergLight.intensity = 0;

    if (elapsed < 2.1) {
      // Shot 1: Low over-desk shot watching the fake manual slide across toward him
      const u = this.smooth01(elapsed / 2.1);
      this.setCutsceneFov(58);
      if (this.cutsceneManualProp) {
        this.cutsceneManualProp.position.set(u * 0.08, 0.835, 1.25 - u * 0.72);
        this.cutsceneManualProp.rotation.set(0, 0.22 - u * 0.18, 0);
      }
      this.teacherExamMesh.position.set(0.18, 1.55, -1.62);
      this.camera.position.set(119.35, 1.26, 2.02 - u * 0.25);
      this.camera.lookAt(120.08, 1.05 + u * 0.16, -0.45);
      this.teacherExamMesh.lookAt(this.camera.position.x, 1.55, this.camera.position.z);
      this.pooledTubeLight.color.setHex(0xdde8d6);
      this.pooledTubeLight.intensity = 17;
    } else if (elapsed < 4.2) {
      // Shot 2: Tight close-up pushing into teacher's face under flickering tube
      const u = this.smooth01((elapsed - 2.1) / 2.1);
      this.setCutsceneFov(48);
      if (this.cutsceneManualProp) {
        this.cutsceneManualProp.position.set(0.08, 0.835, 0.53);
        this.cutsceneManualProp.rotation.set(0, 0.04, 0);
      }
      this.teacherExamMesh.position.set(0.18, 1.55, -1.62);
      this.camera.position.set(120.12, 1.56, 0.35 - u * 0.65);
      this.camera.lookAt(120.18, 1.58, -1.62);
      this.teacherExamMesh.lookAt(this.camera.position.x, 1.55, this.camera.position.z);
      const flick = Math.sin(elapsed * 19) > 0.72 ? 9 : 17;
      this.pooledTubeLight.color.setHex(0xcbe8d0);
      this.pooledTubeLight.intensity = flick;
    } else {
      // Shot 3: Wide pull-back to quiet exam desk & calm chalkboard
      const u = this.smooth01((elapsed - 4.2) / 1.9);
      this.setCutsceneFov(62);
      if (this.cutsceneManualProp) {
        this.cutsceneManualProp.position.set(0.08, 0.835, 0.53);
        this.cutsceneManualProp.rotation.set(0, 0.04, 0);
      }
      this.teacherExamMesh.position.set(0.18, 1.55, -1.62);
      this.camera.position.set(120.0, 1.52 + u * 0.14, 0.55 + u * 2.25);
      this.camera.lookAt(120.0, 1.48, -2.55);
      this.teacherExamMesh.lookAt(this.camera.position.x, 1.55, this.camera.position.z);
      this.pooledTubeLight.color.setHex(0xc3e6ca);
      this.pooledTubeLight.intensity = 15 - u * 5;
    }
  }

  // All 5 Failure Endings: dramatic 3-shot 6.2s 3D cutscenes
  private updateFailureCutscene(elapsed: number): void {
    const id = this.activeFailureEnding ?? FailureEndingId.THE_HALLWAY;
    const pulse = 0.55 + 0.45 * Math.sin(elapsed * 6.4);

    if (id === FailureEndingId.THE_HALLWAY) {
      this.ambientHemi.intensity = 0.65;
      this.ambientBase.intensity = 0.25;
      if (elapsed < 2.1) {
        // Shot 1: Bolting south down the GF main corridor toward Reception
        const u = this.smooth01(elapsed / 2.1);
        const bob = Math.sin(elapsed * 13) * 0.07;
        const jitter = (Math.random() - 0.5) * 0.025;
        this.setCutsceneFov(72);
        this.camera.position.set(jitter, 1.54 + bob, -6.5 + u * 9.0);
        this.camera.lookAt(0, 1.48, 11.5);
        this.teacherPos.set(0, 0, -10.5);
        this.teacherGroup.position.copy(this.teacherPos);
        this.pooledTubeLight.position.set(0, 3.2, this.camera.position.z + 2.0);
        this.pooledTubeLight.color.setHex(0xd6d9c7);
        this.pooledTubeLight.intensity = 14;
        this.pooledEmergLight.intensity = 0;
      } else if (elapsed < 4.2) {
        // Shot 2: Whip-pan 180° looking back north — tubes die as he stalks closer
        const u = this.smooth01((elapsed - 2.1) / 2.1);
        const shake = (Math.random() - 0.5) * 0.04;
        this.setCutsceneFov(62);
        this.camera.position.set(shake, 1.56 + Math.sin(elapsed * 10) * 0.04, 4.4 + u * 2.4);
        this.camera.lookAt(0, 1.48, -8.5);
        this.teacherPos.set(Math.sin(elapsed * 9) * 0.08, 0, -7.2 + u * 10.2);
        this.teacherGroup.position.copy(this.teacherPos);
        this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
        this.pooledTubeLight.position.set(0, 3.2, this.teacherPos.z + 1.5);
        this.pooledTubeLight.color.setHex(0xd6d9c7);
        this.pooledTubeLight.intensity = Math.sin(elapsed * 22) > 0.35 ? 12 : 1.5;
        this.pooledEmergLight.position.set(0, 2.8, this.teacherPos.z + 0.8);
        this.pooledEmergLight.color.setHex(0xc42820);
        this.pooledEmergLight.intensity = 12 * pulse;
      } else {
        // Shot 3: Final lunge straight at the camera with strobe blackout
        const u = this.smooth01((elapsed - 4.2) / 1.9);
        const shake = (Math.random() - 0.5) * (0.04 + u * 0.08);
        this.setCutsceneFov(52 - u * 8);
        this.camera.position.set(shake, 1.52, 6.8 + u * 0.6);
        this.camera.lookAt(0, 1.5, this.teacherPos.z);
        this.teacherPos.set(0, 0, 3.0 + u * 3.15);
        this.teacherGroup.position.copy(this.teacherPos);
        this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
        const strobe = u > 0.85 ? 0 : Math.sin(elapsed * 32) > 0 ? 15 : 2;
        this.pooledTubeLight.intensity = strobe;
        this.pooledEmergLight.position.set(0, 2.2, 6.0);
        this.pooledEmergLight.color.setHex(0xc42820);
        this.pooledEmergLight.intensity = u > 0.85 ? 0 : 14;
        if (u > 0.85) {
          this.ambientHemi.intensity = 0.08;
          this.ambientBase.intensity = 0.04;
        }
      }
    } else if (id === FailureEndingId.THE_NOTEBOOK) {
      this.ambientHemi.intensity = 0.72;
      this.ambientBase.intensity = 0.3;
      this.teacherExamMesh.position.set(1.18, 1.56, -1.85);
      this.pooledTubeLight.position.set(120, 3.2, -1.0);
      this.pooledTubeLight.distance = 20;
      this.pooledEmergLight.intensity = 0;

      if (elapsed < 2.1) {
        // Shot 1: Low close-up sliding across the wooden exam desk & manual
        const u = this.smooth01(elapsed / 2.1);
        this.setCutsceneFov(54);
        if (this.cutsceneManualProp) {
          this.cutsceneManualProp.position.set(0, 0.835, 1.0);
          this.cutsceneManualProp.rotation.set(0, -0.18, 0);
        }
        this.camera.position.set(119.2 + u * 1.15, 0.98, 1.72);
        this.camera.lookAt(120.0, 0.85, 0.72);
        this.teacherExamMesh.lookAt(this.camera.position.x, 1.55, this.camera.position.z);
        this.pooledTubeLight.color.setHex(0xdce8d5);
        this.pooledTubeLight.intensity = 15;
      } else if (elapsed < 4.2) {
        // Shot 2: Tilt sharply up revealing the teacher towering behind the desk
        const u = this.smooth01((elapsed - 2.1) / 2.1);
        this.setCutsceneFov(58);
        this.camera.position.set(120.0, 1.08 + u * 0.52, 1.48 - u * 0.25);
        this.camera.lookAt(120.0 + u * 1.05, 1.05 + u * 0.62, -2.0);
        this.teacherExamMesh.lookAt(this.camera.position.x, 1.55, this.camera.position.z);
        this.pooledTubeLight.color.setHex(0xd6e6d0);
        this.pooledTubeLight.intensity = 13 + pulse * 4;
      } else {
        // Shot 3: Snap-zoom straight into his face with harsh fluorescent strobe
        const u = this.smooth01((elapsed - 4.2) / 1.9);
        this.setCutsceneFov(48 - u * 6);
        this.camera.position.set(120.65 + u * 0.35, 1.56, 0.85 - u * 1.45);
        this.camera.lookAt(121.18, 1.56, -1.85);
        this.teacherExamMesh.lookAt(this.camera.position.x, 1.55, this.camera.position.z);
        const strobe = Math.sin(elapsed * 24) > 0.3 ? 16 : 3;
        this.pooledTubeLight.color.setHex(0xcbe8cc);
        this.pooledTubeLight.intensity = u > 0.88 ? 1 : strobe;
      }
    } else if (id === FailureEndingId.THE_PHONE_CALL) {
      // Principal's Office (x=-10, z=-7.5), desk at (-10, 0.42, -9.8), phone at (-9.25, 0.91, -9.7), door at (-10, -2.2)
      const blinkFast = elapsed > 4.2 ? 14 : 6;
      const ledOn = Math.sin(elapsed * blinkFast) > 0;
      if (this.cutscenePhoneGlow) {
        this.cutscenePhoneGlow.color.setHex(ledOn ? 0xff2b22 : 0x2b0806);
      }
      this.ambientHemi.intensity = 0.5;
      this.ambientBase.intensity = 0.22;

      if (elapsed < 2.1) {
        // Shot 1: Intimate close-up on the landline phone blinking red
        const u = this.smooth01(elapsed / 2.1);
        this.setCutsceneFov(50);
        this.camera.position.set(-8.55, 1.24, -10.7 + u * 0.42);
        this.camera.lookAt(-9.25, 0.92, -9.7);
        this.teacherPos.set(-10.0, 0, -2.9);
        this.teacherGroup.position.copy(this.teacherPos);
        this.pooledTubeLight.position.set(-9.25, 1.8, -9.7);
        this.pooledTubeLight.color.setHex(0xd4cec0);
        this.pooledTubeLight.distance = 8;
        this.pooledTubeLight.intensity = 5.5;
        this.pooledEmergLight.position.set(-9.25, 1.15, -9.55);
        this.pooledEmergLight.color.setHex(0xe02820);
        this.pooledEmergLight.intensity = ledOn ? 5 : 0.4;
      } else if (elapsed < 4.2) {
        // Shot 2: Dolly past desk toward doorway where teacher stands in red glow
        const u = this.smooth01((elapsed - 2.1) / 2.1);
        this.setCutsceneFov(58);
        this.camera.position.set(-11.45 + u * 0.85, 1.46, -8.55 + u * 0.9);
        this.camera.lookAt(-10.0, 1.48, -2.6);
        this.teacherPos.set(-10.0, 0, -2.9 - u * 0.85);
        this.teacherGroup.position.copy(this.teacherPos);
        this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
        this.pooledTubeLight.intensity = 1.5;
        this.pooledEmergLight.position.set(-10.0, 2.55, -2.6);
        this.pooledEmergLight.color.setHex(0xc8241e);
        this.pooledEmergLight.distance = 16;
        this.pooledEmergLight.intensity = 13 * pulse;
      } else {
        // Shot 3: Teacher advances calmly toward the desk into deep crimson light
        const u = this.smooth01((elapsed - 4.2) / 1.9);
        this.setCutsceneFov(54);
        this.camera.position.set(-10.6, 1.44, -7.65 - u * 0.65);
        this.camera.lookAt(-10.0, 1.46, this.teacherPos.z);
        this.teacherPos.set(-10.0, 0, -3.75 - u * 2.85);
        this.teacherGroup.position.copy(this.teacherPos);
        this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
        this.pooledTubeLight.intensity = 0;
        this.pooledEmergLight.position.set(-10.0, 2.3, this.teacherPos.z + 0.5);
        this.pooledEmergLight.color.setHex(0xc8241e);
        this.pooledEmergLight.intensity = (1 - u * 0.72) * 14;
      }
    } else if (id === FailureEndingId.THE_CLASSROOM) {
      // Class X-A: real green chalkboard is on SOUTH wall z = 12.82, open doorway is NORTH at (-10, 2.2)!
      this.ambientHemi.intensity = 0.65;
      this.ambientBase.intensity = 0.28;
      this.pooledTubeLight.position.set(-10.0, 3.3, 7.6);
      this.pooledTubeLight.color.setHex(0xbecfc0);
      this.pooledTubeLight.distance = 20;
      this.pooledEmergLight.intensity = 0;

      if (elapsed < 2.1) {
        // Shot 1: Slow eerie push-in across student desks facing the real green chalkboard (z=12.82)
        const u = this.smooth01(elapsed / 2.1);
        this.setCutsceneFov(60);
        this.camera.position.set(-10.5 + u * 0.85, 1.4, 4.6 + u * 2.3);
        this.camera.lookAt(-10.0, 1.72, 12.82);
        this.teacherPos.set(-10.0, 0, 2.8);
        this.teacherGroup.position.copy(this.teacherPos);
        this.pooledTubeLight.intensity = 13;
      } else if (elapsed < 4.2) {
        // Shot 2: Turn 180° back across empty desks toward the open north doorway (z=2.2)
        const u = this.smooth01((elapsed - 2.1) / 2.1);
        this.setCutsceneFov(58);
        const angle = u * Math.PI;
        const lookX = -10.0 + Math.sin(angle) * 6.0;
        const lookZ = 8.6 + Math.cos(angle) * 6.4;
        this.camera.position.set(-10.0, 1.48, 8.6);
        this.camera.lookAt(lookX, 1.52, lookZ);
        this.teacherPos.set(-10.0, 0, 2.8);
        this.teacherGroup.position.copy(this.teacherPos);
        this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
        this.pooledTubeLight.intensity = Math.sin(elapsed * 14) > 0.65 ? 4 : 12;
      } else {
        // Shot 3: Teacher dead-center in doorway lurches straight toward camera as lamp flickers out
        const u = this.smooth01((elapsed - 4.2) / 1.9);
        this.setCutsceneFov(52 - u * 6);
        this.camera.position.set(-10.0 + (Math.random() - 0.5) * 0.03 * u, 1.48, 8.6);
        this.camera.lookAt(-10.0, 1.52, 2.2);
        this.teacherPos.set(-10.0, 0, 2.8 + u * 4.35);
        this.teacherGroup.position.copy(this.teacherPos);
        this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
        const strobe = u > 0.85 ? 0 : Math.sin(elapsed * 22) > 0.25 ? 12 : 2;
        this.pooledTubeLight.intensity = strobe;
        if (u > 0.85) {
          this.ambientHemi.intensity = 0.08;
          this.ambientBase.intensity = 0.04;
        }
      }
    } else {
      // THE_MISSING_STUDENT: West staircase 3-shot cutscene
      this.ambientHemi.intensity = 0.58;
      this.ambientBase.intensity = 0.25;
      this.pooledTubeLight.position.set(-18.5, FLOOR_H + 3.2, -5.0);
      this.pooledTubeLight.color.setHex(0x8ea8bd);
      this.pooledTubeLight.distance = 20;
      this.pooledEmergLight.intensity = 0;

      if (elapsed < 2.1) {
        // Shot 1: Slow stumble backward up the west staircase toward the barred night window
        const u = this.smooth01(elapsed / 2.1);
        this.setCutsceneFov(62);
        this.camera.position.set(-18.2 - u * 0.6, FLOOR_H + 1.24 + u * 0.3, -1.8 - u * 2.8);
        this.camera.lookAt(-19.2, FLOOR_H + 1.65, -9.8);
        this.teacherPos.set(-17.8, FLOOR_H, -8.8);
        this.teacherGroup.position.copy(this.teacherPos);
        this.teacherMesh.lookAt(this.camera.position.x, this.teacherPos.y + this.teacherYOffset, this.camera.position.z);
        this.pooledTubeLight.intensity = 13;
      } else if (elapsed < 4.2) {
        // Shot 2: Pan east looking straight down the empty dim first-floor corridor
        const u = this.smooth01((elapsed - 2.1) / 2.1);
        this.setCutsceneFov(64);
        this.camera.position.set(-18.4 + u * 0.5, FLOOR_H + 1.55, -2.2 + u * 1.4);
        this.camera.lookAt(-2.0, FLOOR_H + 1.45, 0.0);
        this.pooledTubeLight.position.set(-11.0, FLOOR_H + 3.2, 0.0);
        this.pooledTubeLight.intensity = 10 - u * 3;
      } else {
        // Shot 3: Upward tilt toward the cold blue barred window as stairwell lamp dies
        const u = this.smooth01((elapsed - 4.2) / 1.9);
        this.setCutsceneFov(56);
        this.camera.position.set(-18.9, FLOOR_H + 1.35 + u * 0.1, -4.4);
        this.camera.lookAt(-19.6, FLOOR_H + 1.95 + u * 1.1, -10.8);
        this.pooledTubeLight.intensity = Math.max(0.2, 11 * (1 - u));
        this.ambientHemi.intensity = Math.max(0.08, 0.58 * (1 - u * 0.85));
        this.ambientBase.intensity = Math.max(0.04, 0.25 * (1 - u * 0.85));
      }
    }
  }

  private updateAmbientStings(dt: number): void {
    const isNightmare = this.settings.difficulty === 'nightmare';
    this.ambientStingTimer -= dt;
    if (this.ambientStingTimer <= 0) {
      this.ambientStingTimer = isNightmare ? 10 + Math.random() * 14 : 18 + Math.random() * 24;
      if (this.teacherState !== TeacherState.CHASE) {
        this.audio.playDistantAmbienceSting();
      }
    }
    this.teacherWhisperTimer -= dt;
    if (this.teacherWhisperTimer <= 0) {
      this.teacherWhisperTimer = isNightmare ? 9 + Math.random() * 8 : 15 + Math.random() * 12;
      if (this.teacherState !== TeacherState.CHASE) {
        const line = this.hidingSpot || Math.random() < 0.42 ? 'bahar' : 'manual';
        this.speakTeacherLine(line, false);
      }
    }

    // Atmosphere mixing
    const tDist = this.teacherPos.distanceTo(this.playerPos);
    const tProx = Math.max(0, 1 - tDist / 20);
    let tubeProx = 0;
    for (let i = 0; i < this.fixtures.length; i++) {
      const fx = this.fixtures[i];
      if (fx.flicker) {
        const d = fx.worldPos.distanceTo(this.playerPos);
        tubeProx = Math.max(tubeProx, Math.max(0, 1 - d / 8.0));
      }
    }
    this.audio.updateAtmosphere(tProx, tubeProx, this.teacherState === TeacherState.CHASE, false);
  }

  private updatePlayer(dt: number): void {
    this.trapCooldown = Math.max(0, this.trapCooldown - dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 0.45);

    // Frame-synced look update (zero-lag 1:1 mouse, micro-smoothed touch)
    const lookDelta = this.controls.consumeLook(
      dt,
      this.settings.mouseSensitivity,
      this.settings.mobileSensitivity
    );
    this.playerYaw += lookDelta.yaw;
    this.playerPitch = this.controls.clampPitch(this.playerPitch + lookDelta.pitch);

    if (this.hidingSpot) {
      // Locked inside locker/cupboard/under desk — peeking out through narrow gap
      const hy = this.hidingSpot.floor * FLOOR_H + (this.hidingSpot.kind === 'desk' ? 0.56 : 1.48);
      this.camera.position.set(this.hidingSpot.x, hy, this.hidingSpot.z);
      this.camera.rotation.order = 'YXZ';
      const baseYaw = this.hidingSpot.lookYaw;
      this.playerYaw = Math.max(baseYaw - 0.55, Math.min(baseYaw + 0.55, this.playerYaw));
      this.playerPitch = Math.max(-0.35, Math.min(0.35, this.playerPitch));
      this.camera.rotation.y = this.playerYaw;
      this.camera.rotation.x = this.playerPitch;
      this.playerVelX = 0;
      this.playerVelZ = 0;
      return;
    }

    // Read unified movement vector (WASD / Arrows + deadzoned joystick)
    const axis = this.controls.getMoveAxis();
    const moving = axis.magnitude > 0.04;
    const wantsSprint = this.controls.isSprinting();
    const sprinting = moving && wantsSprint && !this.crouching && this.stamina > 0.05;

    const diff = DIFFICULTY_CONFIG[this.settings.difficulty];
    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - dt * diff.staminaDrain);
    } else {
      this.stamina = Math.min(1, this.stamina + dt * (moving ? diff.staminaRegenMove : diff.staminaRegenIdle));
    }

    const speed = sprinting ? 5.8 : this.crouching ? 2.0 : 3.75;

    _forward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

    _vecA.set(0, 0, 0).addScaledVector(_forward, axis.y).addScaledVector(_right, axis.x);
    if (_vecA.lengthSq() > 1) _vecA.normalize();

    // Tight, responsive acceleration & stop (zero ice-skating, zero jitter)
    const accel = moving ? 18 : 22;
    this.playerVelX = THREE.MathUtils.damp(this.playerVelX, _vecA.x * speed, accel, dt);
    this.playerVelZ = THREE.MathUtils.damp(this.playerVelZ, _vecA.z * speed, accel, dt);
    if (!moving && Math.abs(this.playerVelX) < 0.02 && Math.abs(this.playerVelZ) < 0.02) {
      this.playerVelX = 0;
      this.playerVelZ = 0;
    }

    const prevX = this.playerPos.x;
    const prevZ = this.playerPos.z;
    const dx = this.playerVelX * dt;
    const dz = this.playerVelZ * dt;
    const radius = 0.34;

    // Sub-stepped sliding movement + circle-vs-AABB depenetration (zero clipping into almirahs/tables!)
    const totalStep = Math.hypot(dx, dz);
    const subSteps = Math.max(1, Math.min(4, Math.ceil(totalStep / 0.12)));
    const sx = dx / subSteps;
    const sz = dz / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this.playerPos.x += sx;
      this.playerPos.z += sz;
      this.resolvePlayerCollisions(radius);
    }

    // Clamp velocity to actual displaced movement so pushing into walls never causes jitter
    const actualSpeed = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ) / dt;
    if (totalStep > 0.0005 && actualSpeed < Math.hypot(this.playerVelX, this.playerVelZ) * 0.85) {
      this.playerVelX = (this.playerPos.x - prevX) / dt;
      this.playerVelZ = (this.playerPos.z - prevZ) / dt;
    }

    // Smooth vertical stair height tracking with crisp flat-floor snap
    const targetY = getFloorHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (Math.abs(targetY - this.playerPos.y) < 0.004) {
      this.playerPos.y = targetY;
    } else {
      this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, targetY, 18, dt);
    }

    // Clamp to school outer boundary (except through open exit gate)
    this.playerPos.x = Math.max(-20.6, Math.min(20.6, this.playerPos.x));
    const maxZ = this.gateOpenAnim > 0.65 && Math.abs(this.playerPos.x) < 2.1 ? 16.0 : 12.6;
    this.playerPos.z = Math.max(-12.6, Math.min(maxZ, this.playerPos.z));

    const actuallyMoving = actualSpeed > 0.25;

    // Granny-style noise traps (buckets & loose creaky boards)
    if (actuallyMoving && !this.crouching && this.trapCooldown <= 0) {
      const pFloor = getFloorIndex(this.playerPos.y);
      for (let i = 0; i < this.noiseTraps.length; i++) {
        const trap = this.noiseTraps[i];
        if (trap.cooldown > 0) {
          trap.cooldown -= dt;
          continue;
        }
        if (trap.floor !== pFloor) continue;
        const d = Math.hypot(this.playerPos.x - trap.x, this.playerPos.z - trap.z);
        if (d < 0.72) {
          trap.cooldown = 7.5;
          this.trapCooldown = 1.4;
          if (trap.kind === 'bucket') {
            this.audio.playNoiseTrapClatter();
            this.emitNoise(trap.x, this.playerPos.y, trap.z, 24);
            this.screenShake = Math.max(this.screenShake, 0.08);
            this.showSubtitle('Metal bucket.', 1.6);
          } else {
            this.audio.playFloorCreak();
            this.emitNoise(trap.x, this.playerPos.y, trap.z, 19);
            this.showSubtitle('Loose board.', 1.5);
          }
          break;
        }
      }
    }

    // Footstep cadence & noise emission driven by actual displacement speed
    if (actuallyMoving) {
      const rate = sprinting ? 12.5 : this.crouching ? 5.5 : 8.5;
      this.headBobPhase += dt * rate;
      this.stepAccum += dt * (sprinting ? 2.85 : this.crouching ? 1.15 : 1.9);
      if (this.stepAccum >= 1) {
        this.stepAccum = 0;
        const kind = sprinting ? 'sprint' : this.crouching ? 'crouch' : 'walk';
        this.audio.playPlayerFootstep(kind);
        if (sprinting) this.emitNoise(this.playerPos.x, this.playerPos.y, this.playerPos.z, 18);
        else if (!this.crouching) this.emitNoise(this.playerPos.x, this.playerPos.y, this.playerPos.z, 8);
      }
    } else {
      this.headBobPhase = THREE.MathUtils.damp(this.headBobPhase, 0, 8, dt);
    }

    // Smooth crouch eye height & subtle sprint FOV feel (with snap to stop pointless matrix rebuilds)
    const targetEyeH = this.crouching ? 1.02 : 1.62;
    if (Math.abs(targetEyeH - this.currentEyeH) < 0.004) {
      this.currentEyeH = targetEyeH;
    } else {
      this.currentEyeH = THREE.MathUtils.damp(this.currentEyeH, targetEyeH, 14, dt);
    }

    const targetFov = sprinting && actuallyMoving ? this.baseFov + 5 : this.crouching ? this.baseFov - 2 : this.baseFov;
    const nextFov = THREE.MathUtils.damp(this.currentFov, targetFov, 8, dt);
    if (Math.abs(nextFov - targetFov) < 0.12 && this.currentFov !== targetFov) {
      this.currentFov = targetFov;
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    } else if (Math.abs(nextFov - this.currentFov) > 0.14) {
      this.currentFov = nextFov;
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    const bobScale = Math.min(1, actualSpeed / 3.7);
    const bobY = actuallyMoving ? Math.sin(this.headBobPhase) * (sprinting ? 0.042 : 0.02) * bobScale : 0;
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    this.camera.position.set(
      this.playerPos.x + shakeX,
      this.playerPos.y + this.currentEyeH + bobY + shakeY,
      this.playerPos.z
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.playerYaw;
    this.camera.rotation.x = this.playerPitch;
  }

  private updateInteractionPrompt(): void {
    this.currentInteractPrompt = null;
    this.currentInteractKind = null;
    this.currentInteractAction = null;

    if (this.hidingSpot) {
      this.currentInteractPrompt = 'E — Exit Hiding';
      this.currentInteractKind = 'hide';
      this.currentInteractAction = () => this.exitHiding();
      return;
    }

    _lookDir.set(0, 0, -1).applyEuler(this.camera.rotation);
    const eyePos = this.camera.position;

    let bestScore = Infinity;
    const consider = (
      tx: number,
      ty: number,
      tz: number,
      maxDist: number,
      prompt: string,
      kind: HudSnapshot['interactKind'],
      action: () => void,
      requireLook = true
    ) => {
      _vecB.set(tx - eyePos.x, ty - eyePos.y, tz - eyePos.z);
      const dist = _vecB.length();
      if (dist > maxDist + 0.35) return;
      _vecB.normalize();
      const dot = _vecB.dot(_lookDir);
      if (requireLook && dot < 0.54 && dist > 1.35) return;
      const score = dist * (1.3 - Math.max(0, dot));
      if (score < bestScore) {
        bestScore = score;
        this.currentInteractPrompt = prompt;
        this.currentInteractKind = kind;
        this.currentInteractAction = action;
      }
    };

    // 1. Submit Ready Lab Manual to Teacher!
    if (this.inventory.includes('lab_manual_ready')) {
      consider(
        this.teacherPos.x,
        this.teacherPos.y + 1.3,
        this.teacherPos.z,
        3.9,
        'E — Submit Maths Lab Manual',
        'submit',
        () => {
          this.releaseLock();
          this.audio.setChaseMode(false);
          this.audio.playEndingChime('submitted');
          this.clearSave();
          this.endingTimer = 0;
          this.phase = GamePhase.ENDING_SUBMITTED;
          this.pushHud();
        },
        false
      );
    }

    // 2. Pickup Items
    for (const it of this.items) {
      if (it.collected) continue;
      const def = ITEM_DEFS[it.itemId];
      consider(it.x, it.y, it.z, 2.75, `E — Pick up ${def.name}`, 'pickup', () => {
        it.collected = true;
        it.mesh.visible = false;
        this.collectedIds.add(it.id);
        this.inventory.push(it.itemId);
        this.audio.playPickup();
        if (it.itemId === 'lab_manual_raw') {
          this.showSubtitle('Found Aarav’s Lab Manual! Need Isopropyl Alcohol & Blue Pen.');
        } else {
          this.showSubtitle(`Picked up ${def.name}.`);
        }
        this.saveProgress();
        this.pushHud();
      });
    }

    // 3. Clue Notes
    for (const ns of this.notes) {
      consider(ns.x, ns.y, ns.z, 2.6, `E — Read ${ns.note.title}`, 'note', () => {
        this.activeNote = ns.note;
        this.releaseLock();
        this.phase = GamePhase.NOTE_READ;
        this.pushHud();
      });
    }

    // 4. Electrical Panel (Ground Floor Reception)
    if (!this.electricalSolved) {
      const ep = ELECTRICAL_PANEL_POS;
      const prompt = !this.electricalOpened
        ? this.inventory.includes('crowbar')
          ? 'E — Pry open Electrical Panel'
          : 'E — Electrical Panel (Needs Crowbar)'
        : 'E — Override Gate Security Panel';
      consider(ep.x, ep.y, ep.z, 2.8, prompt, 'puzzle', () => {
        if (!this.electricalOpened) {
          if (this.inventory.includes('crowbar')) {
            this.electricalOpened = true;
            this.electricalCover.position.set(0.32, 0, -0.35);
            this.electricalCover.rotation.y = Math.PI * 0.65;
            this.audio.playCrowbarPry();
            this.emitNoise(ep.x, 0, ep.z, 21);
            this.showSubtitle('Panel cover pried open. The noise echoed down the hall.');
            this.saveProgress();
          } else {
            this.audio.playLockedRattle();
            this.showSubtitle('The cover is screwed shut. Find a crowbar in the Storage Room.');
          }
        } else {
          this.releaseLock();
          this.phase = GamePhase.PUZZLE_ELECTRICAL;
          this.pushHud();
        }
      });
    }

    // 5. Main Exit Gate
    if (this.gateOpenAnim === 0) {
      const gp = MAIN_GATE_POS;
      const gatePrompt = !this.electricalSolved
        ? 'E — Main Gate (Magnetic Lock Active)'
        : this.gateLocksOpened < 3
        ? `E — Unlock Main Gate (${this.gateLocksOpened}/3 padlocks)`
        : 'E — Push Open Main Gate';
      consider(gp.x, gp.y, gp.z, 3.0, gatePrompt, 'gate', () => {
        if (!this.electricalSolved) {
          this.audio.playLockedRattle();
          this.showSubtitle('Magnetic lock engaged. Disable the Electrical Panel beside the gate.');
          return;
        }
        const keyOrder: ItemId[] = ['gate_key_brass', 'gate_key_iron', 'gate_key_master'];
        const ownedGateKeys = keyOrder.filter((k) => this.inventory.includes(k));
        if (this.gateLocksOpened < 3) {
          if (ownedGateKeys.length > this.gateLocksOpened) {
            this.gateLocksOpened++;
            this.gateLockMeshes[this.gateLocksOpened - 1].visible = false;
            this.audio.playBreakerClunk();
            this.emitNoise(gp.x, 0, gp.z, 18);
            if (this.gateLocksOpened >= 3) {
              this.gateOpenAnim = 0.02;
              this.showSubtitle('All padlocks open! RUN!');
            } else {
              this.showSubtitle(`Padlock ${this.gateLocksOpened}/3 unlocked.`);
            }
            this.saveProgress();
          } else {
            this.audio.playLockedRattle();
            this.showSubtitle(`Needs 3 keys (Library, Computer Lab, Principal’s Office). You have ${ownedGateKeys.length}/3.`);
          }
        } else {
          this.gateOpenAnim = 0.02;
          this.audio.playDoorCreak(true);
        }
      });
    }

    // 6. Doors
    for (const d of this.doors) {
      const prompt = !d.unlocked
        ? d.lockedBy === 'staff_key'
          ? this.inventory.includes('staff_key')
            ? `E — Unlock ${d.label}`
            : `E — ${d.label} (Locked — Needs Office Key)`
          : this.inventory.includes('crowbar')
          ? `E — Pry boards off ${d.label}`
          : `E — ${d.label} (Boarded — Needs Crowbar)`
        : d.open
        ? `E — Close ${d.label}`
        : `E — Open ${d.label}`;

      consider(d.cx, d.floor * FLOOR_H + 1.25, d.cz, 2.7, prompt, 'door', () => {
        if (!d.unlocked) {
          if (d.lockedBy === 'staff_key' && this.inventory.includes('staff_key')) {
            d.unlocked = true;
            d.open = true;
            d.targetAngle = d.hingeSign * (Math.PI * 0.48);
            this.audio.playDoorCreak(true);
            this.showSubtitle("Unlocked Principal's Office.");
            this.saveProgress();
          } else if (d.lockedBy === 'crowbar_boards' && this.inventory.includes('crowbar')) {
            d.unlocked = true;
            d.open = true;
            if (d.boardsGroup) d.boardsGroup.visible = false;
            d.targetAngle = d.hingeSign * (Math.PI * 0.48);
            this.audio.playCrowbarPry();
            this.emitNoise(d.cx, d.floor * FLOOR_H, d.cz, 24);
            this.showSubtitle('Ripped the boards away! That was loud.');
            this.saveProgress();
          } else {
            this.audio.playLockedRattle();
            this.showSubtitle(
              d.lockedBy === 'staff_key'
                ? 'Locked. Check the Staff Room on the First Floor.'
                : 'Nailed shut with timber planks. You need the Crowbar.'
            );
          }
          return;
        }
        d.open = !d.open;
        d.targetAngle = d.open ? d.hingeSign * (Math.PI * 0.48) : 0;
        this.audio.playDoorCreak(d.open);
        this.emitNoise(d.cx, d.floor * FLOOR_H, d.cz, 9);
      });
    }

    // 7. Class 10-A Student NPC
    consider(
      this.npcPos.x,
      this.npcPos.y + 1.35,
      this.npcPos.z,
      3.1,
      'E — Talk to Classmate',
      'talk',
      () => {
        const lines = [
          'laillaaaaa',
          'tujhme mujhme meri sannso mei bss ek hi naam',
          'bromineeeee',
        ];
        let idx = Math.floor(Math.random() * lines.length);
        if (idx === this.lastNpcLineIdx) {
          idx = (idx + 1) % lines.length;
        }
        this.lastNpcLineIdx = idx;
        this.npcSpeech = { speaker: 'Class 10-A Guy', text: lines[idx] };
        this.npcSpeechTimer = 4.6;
        this.pushHud();
      },
      true
    );

    // 8. Hiding Spots
    for (const h of HIDING_SPOTS) {
      consider(h.x, h.floor * FLOOR_H + (h.kind === 'desk' ? 0.55 : 1.2), h.z, 2.6, `E — Hide (${h.label})`, 'hide', () => {
        this.audio.playLockerClank();
        this.wasSeenEnteringHiding = this.teacherState === TeacherState.CHASE && this.hasLineOfSight(
          this.teacherPos.x, this.teacherPos.y + 1.4, this.teacherPos.z,
          this.playerPos.x, this.playerPos.y + 1.4, this.playerPos.z
        );
        this.hidingSpot = h;
        this.hidingEnterTime = performance.now();
        this.playerYaw = h.lookYaw;
        this.playerPitch = 0;
        this.pushHud();
      });
    }
  }

  // ===========================================================
  // TEACHER 6-STATE AI MACHINE (WITH ESCALATION & ANTI-STUCK)
  // ===========================================================
  private updateTeacherAI(dt: number): void {
    const diff = DIFFICULTY_CONFIG[this.settings.difficulty];
    const aggr = this.captureCount;
    const patrolSpeed = diff.patrolSpeed + aggr * diff.speedPerCapture * 0.7;
    const chaseSpeed = diff.chaseSpeed + aggr * diff.speedPerCapture;
    const sightDist = diff.sightDist + aggr * 1.1;

    // Visual detection check
    const playerDist = this.teacherPos.distanceTo(this.playerPos);
    const sameFloor = Math.abs(this.teacherPos.y - this.playerPos.y) < 2.2;
    let canSeePlayer = false;

    if (!this.hidingSpot && sameFloor && playerDist <= sightDist) {
      canSeePlayer = this.hasLineOfSight(
        this.teacherPos.x, this.teacherPos.y + 1.45, this.teacherPos.z,
        this.playerPos.x, this.playerPos.y + 1.45, this.playerPos.z
      );
    }

    // State Transitions
    if (canSeePlayer) {
      if (this.teacherState !== TeacherState.CHASE) {
        this.teacherState = TeacherState.CHASE;
        this.screenShake = Math.max(this.screenShake, 0.06);
        this.speakTeacherLine('manual', true);
      }
      this.teacherLastSeenPlayer.copy(this.playerPos);
      this.teacherSearchTimer = diff.searchDuration + aggr * 0.9;
    }

    let moveSpeed = patrolSpeed;
    let moving = false;

    if (this.teacherState === TeacherState.CHASE) {
      moveSpeed = chaseSpeed;
      if (canSeePlayer && sameFloor) {
        // Direct pursuit
        this.moveTeacherToward(this.playerPos.x, this.playerPos.y, this.playerPos.z, moveSpeed, dt);
        moving = true;
      } else {
        // Lost sight -> pursue last known via A*
        if (this.teacherPath.length === 0) {
          this.setTeacherPathTo(this.findNearestWaypoint(this.teacherLastSeenPlayer.x, this.teacherLastSeenPlayer.y, this.teacherLastSeenPlayer.z));
        }
        moving = this.followTeacherPath(moveSpeed * 0.92, dt);
        this.teacherSearchTimer -= dt;
        if (this.teacherSearchTimer <= 0 || !moving) {
          this.teacherState = TeacherState.SEARCH;
          this.teacherSearchTimer = 3.2;
          this.speakTeacherLine('bahar', false);
        }
      }
    } else if (this.teacherState === TeacherState.INVESTIGATE) {
      moveSpeed = patrolSpeed * 1.18;
      if (this.teacherPath.length === 0) {
        this.teacherState = TeacherState.SEARCH;
        this.teacherSearchTimer = 2.8;
        this.speakTeacherLine('bahar', false);
      } else {
        moving = this.followTeacherPath(moveSpeed, dt);
      }
    } else if (this.teacherState === TeacherState.SEARCH) {
      this.teacherSearchTimer -= dt;
      // If teacher saw the player duck into the nearby hiding spot, catch them
      if (
        this.hidingSpot &&
        this.wasSeenEnteringHiding &&
        sameFloor &&
        playerDist < 3.6 &&
        performance.now() - this.hidingEnterTime < 12000
      ) {
        this.showSubtitle('"I saw you."', 1.6);
        this.triggerCapture();
        return;
      }
      if (this.teacherSearchTimer <= 0) {
        this.teacherState = TeacherState.RETURN_TO_PATROL;
      }
    } else if (this.teacherState === TeacherState.PATROL || this.teacherState === TeacherState.RETURN_TO_PATROL) {
      this.teacherState = TeacherState.PATROL;
      if (this.teacherPauseTimer > 0) {
        this.teacherPauseTimer -= dt;
      } else {
        if (this.teacherPath.length === 0) {
          this.setTeacherPathTo(this.pickNextPatrolTarget());
        }
        moving = this.followTeacherPath(patrolSpeed, dt);
        if (!moving && this.teacherPath.length === 0) {
          this.teacherPauseTimer = Math.max(0.7, 1.6 + diff.pauseBonus + Math.random() * 2.0 - aggr * 0.25);
        }
      }
    }

    // Teacher opens unlocked doors along his path smoothly!
    for (const d of this.doors) {
      if (!d.unlocked || d.open) continue;
      if (Math.abs(d.floor * FLOOR_H - this.teacherPos.y) < 1.8) {
        if (Math.hypot(d.cx - this.teacherPos.x, d.cz - this.teacherPos.z) < 1.9) {
          d.open = true;
          d.targetAngle = d.hingeSign * (Math.PI * 0.48);
          this.audio.playDoorCreak(true);
        }
      }
    }

    // Capture check (unless player is safely hidden!)
    if (!this.hidingSpot && sameFloor && playerDist < 1.38) {
      this.triggerCapture();
      return;
    }

    // Anti-stuck safeguard
    this.teacherStuckTimer += dt;
    if (this.teacherStuckTimer >= 2.2) {
      this.teacherStuckTimer = 0;
      if (moving && this.teacherPos.distanceTo(this.teacherLastCheckPos) < 0.16) {
        this.teacherPath = [];
        this.setTeacherPathTo(this.pickNextPatrolTarget());
      }
      this.teacherLastCheckPos.copy(this.teacherPos);
    }

    // Spatial footsteps audio
    if (moving) {
      this.teacherFootstepTimer += dt * (this.teacherState === TeacherState.CHASE ? 2.9 : 1.75);
      if (this.teacherFootstepTimer >= 1) {
        this.teacherFootstepTimer = 0;
        const relX = this.teacherPos.x - this.playerPos.x;
        const relZ = this.teacherPos.z - this.playerPos.z;
        const rightX = Math.cos(this.playerYaw);
        const rightZ = -Math.sin(this.playerYaw);
        const pan = (relX * rightX + relZ * rightZ) / Math.max(4, playerDist);
        this.audio.playTeacherFootstep(playerDist, pan, sameFloor);
      }
    }

    // Sync 3D billboard group & always face player horizontally
    this.teacherGroup.position.copy(this.teacherPos);
    const chaseTwitch =
      this.teacherState === TeacherState.CHASE && playerDist < 10
        ? (Math.random() - 0.5) * 0.055
        : 0;
    this.teacherMesh.position.x = chaseTwitch;
    this.teacherMesh.position.y =
      this.teacherYOffset + (moving ? Math.abs(Math.sin(performance.now() * 0.009)) * 0.055 : 0);
    this.teacherMesh.rotation.y = Math.atan2(
      this.camera.position.x - this.teacherPos.x,
      this.camera.position.z - this.teacherPos.z
    );
    this.teacherMesh.rotation.z =
      this.teacherState === TeacherState.CHASE && playerDist < 9
        ? (Math.random() - 0.5) * 0.06
        : 0;
  }

  private followTeacherPath(speed: number, dt: number): boolean {
    if (this.teacherPath.length === 0) return false;
    const target = this.teacherPath[0];
    const distXZ = Math.hypot(target.x - this.teacherPos.x, target.z - this.teacherPos.z);
    const distY = Math.abs(target.y - this.teacherPos.y);
    if (distXZ < 0.55 && distY < 1.2) {
      this.teacherPath.shift();
      return this.teacherPath.length > 0;
    }
    this.moveTeacherToward(target.x, target.y, target.z, speed, dt);
    return true;
  }

  private moveTeacherToward(tx: number, ty: number, tz: number, speed: number, dt: number): void {
    _vecA.set(tx - this.teacherPos.x, ty - this.teacherPos.y, tz - this.teacherPos.z);
    const len = _vecA.length();
    if (len < 0.01) return;
    _vecA.divideScalar(len);
    const step = Math.min(len, speed * dt);
    this.teacherPos.x += _vecA.x * step;
    this.teacherPos.z += _vecA.z * step;
    // Blend stair height smoothly
    const stairY = getFloorHeightAt(this.teacherPos.x, this.teacherPos.z, this.teacherPos.y);
    const desiredY = Math.abs(stairY - ty) < 1.6 ? stairY : ty;
    this.teacherPos.y = THREE.MathUtils.damp(this.teacherPos.y, desiredY, 8, dt);
  }

  private speakTeacherLine(line: 'manual' | 'bahar', force: boolean): void {
    const dist = this.teacherPos.distanceTo(this.playerPos);
    const sameFloor = Math.abs(this.teacherPos.y - this.playerPos.y) < 2.2;
    const relX = this.teacherPos.x - this.playerPos.x;
    const relZ = this.teacherPos.z - this.playerPos.z;
    const rightX = Math.cos(this.playerYaw);
    const rightZ = -Math.sin(this.playerYaw);
    const pan = (relX * rightX + relZ * rightZ) / Math.max(4, dist);
    const played = this.audio.playTeacherVoice(line, dist, pan, sameFloor, force);
    if (played) {
      this.showSubtitle(
        line === 'manual' ? '"Lab manual kahan hai?"' : '"Beta bahar aao zara."',
        2.6
      );
    }
  }

  private triggerCapture(): void {
    if (this.phase !== GamePhase.PLAYING) return;
    this.teacherState = TeacherState.CAPTURE;
    this.captureCount++;
    this.hidingSpot = null;
    this.playerVelX = 0;
    this.playerVelZ = 0;
    this.controls?.clearKeysAndMotion();
    this.screenShake = 0.34;
    this.releaseLock();
    this.audio.setChaseMode(false);
    this.audio.playCaptureSting();
    this.phase = GamePhase.CAPTURE_STING;
    this.captureStingTimer = 1.65;
    this.pushHud(true);
  }

  private computeObjectiveHint(): string {
    return '';
  }

  private pushHud(force = false): void {
    const loc = getRoomAt(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    const dist = this.teacherPos.distanceTo(this.playerPos);
    const chaseIntensity =
      this.teacherState === TeacherState.CHASE ? 1 : Math.max(0, 1 - dist / 14) * 0.65;

    // Dirty-check visible HUD fields so React never re-renders needlessly mid-frame
    const stamBucket = Math.round(this.stamina * 50);
    const hudKey = `${this.phase}|${loc.floorLabel}|${loc.roomLabel}|${this.crouching ? 1 : 0}|${this.hidingSpot ? this.hidingSpot.id : ''}|${this.currentInteractPrompt ?? ''}|${this.inventory.join(',')}|${this.activeNote?.id ?? ''}|${this.captureCount}|${this.settings.difficulty}|${this.npcSpeech?.text ?? ''}|${this.teacherState}|${this.subtitleText ?? ''}|${this.electricalOpened ? 1 : 0}|${this.electricalSolved ? 1 : 0}|${this.gateLocksOpened}|${this.pointerLocked ? 1 : 0}|${this.activeFailureEnding ?? ''}`;
    if (
      !force &&
      hudKey === this.lastHudKey &&
      stamBucket === this.lastHudStamina &&
      this.phase === this.lastHudPhase
    ) {
      return;
    }
    this.lastHudKey = hudKey;
    this.lastHudStamina = stamBucket;
    this.lastHudPhase = this.phase;

    this.callbacks.onHudUpdate({
      phase: this.phase,
      floorLabel: loc.floorLabel,
      roomLabel: loc.roomLabel,
      stamina: this.stamina,
      flashlightOn: this.flashlightOn,
      crouching: this.crouching,
      hiding: Boolean(this.hidingSpot),
      hidingSpotLabel: this.hidingSpot?.label ?? null,
      interactPrompt: this.currentInteractPrompt,
      interactKind: this.currentInteractKind,
      inventory: [...this.inventory],
      activeNote: this.activeNote,
      captureCount: this.captureCount,
      maxCaptures: DIFFICULTY_CONFIG[this.settings.difficulty].maxCaptures,
      difficulty: this.settings.difficulty,
      npcSpeech: this.npcSpeech,
      teacherState: this.teacherState,
      teacherDistance: dist,
      chaseIntensity,
      subtitle: this.subtitleText,
      objectiveHint: this.computeObjectiveHint(),
      electricalOpened: this.electricalOpened,
      electricalSolved: this.electricalSolved,
      gateLocksOpened: this.gateLocksOpened,
      pointerLocked: this.pointerLocked,
      activeFailureEnding: this.activeFailureEnding,
      studentName: this.studentName,
      elapsedSeconds: this.elapsedSeconds,
      hasSave: this.hasSave(),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('orientationchange', this.onResizeBound);
    window.visualViewport?.removeEventListener('resize', this.onResizeBound);
    this.renderer?.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.controls?.dispose();

    this.audio.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
