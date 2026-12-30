import { ItemId, NoteData } from './types';

export const FLOOR_H = 3.8;
export const WALL_H = 3.7;
export const HALF_W = 15.0; // Main rooms span X in [-15, 15]; stairs occupy [-21, -15] and [15, 21]
export const CORRIDOR_HALF_Z = 2.2;
export const OUTER_Z = 13.0;
export const STAIR_OUTER_X = 21.0;

export interface WallBox {
  floor: number; // 0, 1, 2, or -1 for full height
  cx: number;
  cz: number;
  w: number;
  d: number;
  style?: 'corridor' | 'classroom' | 'lab' | 'washroom' | 'railing' | 'boarded';
  height?: number;
  yOffset?: number;
  isCollider?: boolean;
}

export interface RoomDef {
  id: string;
  floor: number;
  name: string;
  shortSign: string;
  subSign?: string;
  x1: number;
  x2: number;
  z1: number;
  z2: number;
  doorX: number; // doorway X center along corridor wall (z = -2.2 or +2.2)
  doorZ: number; // -2.2 (north rooms) or +2.2 (south rooms)
  facing: 'north' | 'south'; // interior direction from door
  wallStyle: 'classroom' | 'lab' | 'washroom' | 'corridor';
  floorStyle: 'classroom' | 'washroom' | 'terrazzo';
  lockedBy?: 'staff_key' | 'crowbar_boards';
  doorId: string;
  kind:
    | 'reception'
    | 'principal'
    | 'classroom'
    | 'storage'
    | 'washroom'
    | 'maths_dept'
    | 'science_lab'
    | 'staff_room'
    | 'library'
    | 'computer_lab'
    | 'archive'
    | 'overlook';
}

export interface DoorSpec {
  id: string;
  floor: number;
  cx: number;
  cz: number;
  width: number;
  axis: 'x' | 'z'; // door lies along X (wall normal Z)
  hingeSign: 1 | -1;
  label: string;
  lockedBy?: 'staff_key' | 'crowbar_boards';
  startsOpen?: boolean;
}

export interface HidingSpotSpec {
  id: string;
  floor: number;
  roomId: string;
  label: string;
  kind: 'locker' | 'cupboard' | 'desk';
  x: number;
  z: number;
  exitX: number;
  exitZ: number;
  lookYaw: number; // direction player faces while hidden
}

export interface ItemSpawnSpec {
  id: string;
  itemId: ItemId;
  floor: number;
  roomId: string;
  x: number;
  y: number; // relative to floor Y
  z: number;
  promptHint?: string;
}

export interface NoteSpawnSpec {
  note: NoteData;
  floor: number;
  roomId: string;
  x: number;
  y: number;
  z: number;
}

export interface LightSpec {
  floor: number;
  x: number;
  y: number; // relative to floor Y
  z: number;
  color: number;
  intensity: number;
  distance: number;
  flicker?: boolean;
  emergency?: boolean;
  tubeMesh?: boolean;
}

export interface WaypointNode {
  id: string;
  floor: number; // 0, 1, 2 (or 0.5 / 1.5 for mid-landings)
  x: number;
  y: number;
  z: number;
  neighbors: string[];
  roomId?: string;
  isPauseSpot?: boolean;
}

// ===========================================================
// ROOMS (3 interconnected floors — 15+ distinct rooms)
// ===========================================================
export const ROOMS: RoomDef[] = [
  // ---- GROUND FLOOR (0) ----
  {
    id: 'gf_principal',
    floor: 0,
    name: "Principal's Office",
    shortSign: "PRINCIPAL'S OFFICE",
    subSign: 'RESTRICTED',
    x1: -15, x2: -5, z1: -13, z2: -2.2,
    doorX: -10, doorZ: -2.2, facing: 'north',
    wallStyle: 'classroom', floorStyle: 'terrazzo',
    lockedBy: 'staff_key',
    doorId: 'door_principal',
    kind: 'principal',
  },
  {
    id: 'gf_storage',
    floor: 0,
    name: 'Storage Room',
    shortSign: 'STORAGE ROOM',
    subSign: 'MAINTENANCE',
    x1: -5, x2: 5, z1: -13, z2: -2.2,
    doorX: 0, doorZ: -2.2, facing: 'north',
    wallStyle: 'classroom', floorStyle: 'classroom',
    doorId: 'door_gf_storage',
    kind: 'storage',
  },
  {
    id: 'gf_class_xb',
    floor: 0,
    name: 'Class X-B',
    shortSign: 'CLASS X-B',
    subSign: 'GROUND FLOOR',
    x1: 5, x2: 15, z1: -13, z2: -2.2,
    doorX: 10, doorZ: -2.2, facing: 'north',
    wallStyle: 'classroom', floorStyle: 'classroom',
    doorId: 'door_class_xb',
    kind: 'classroom',
  },
  {
    id: 'gf_class_xa',
    floor: 0,
    name: 'Class X-A',
    shortSign: 'CLASS X-A',
    subSign: 'GROUND FLOOR',
    x1: -15, x2: -5, z1: 2.2, z2: 13,
    doorX: -10, doorZ: 2.2, facing: 'south',
    wallStyle: 'classroom', floorStyle: 'classroom',
    doorId: 'door_class_xa',
    kind: 'classroom',
  },
  {
    id: 'gf_reception',
    floor: 0,
    name: 'Reception & Main Gate',
    shortSign: 'RECEPTION',
    subSign: 'MAIN EXIT GATE',
    x1: -5, x2: 5, z1: 2.2, z2: 13,
    doorX: 0, doorZ: 2.2, facing: 'south',
    wallStyle: 'corridor', floorStyle: 'terrazzo',
    doorId: 'door_reception_arch', // open archway
    kind: 'reception',
  },
  {
    id: 'gf_washroom',
    floor: 0,
    name: 'Washrooms',
    shortSign: 'WASHROOM',
    subSign: 'BOYS / STAFF',
    x1: 5, x2: 15, z1: 2.2, z2: 13,
    doorX: 10, doorZ: 2.2, facing: 'south',
    wallStyle: 'washroom', floorStyle: 'washroom',
    doorId: 'door_washroom',
    kind: 'washroom',
  },

  // ---- FIRST FLOOR (1) ----
  {
    id: 'f1_maths',
    floor: 1,
    name: 'Maths Department',
    shortSign: 'MATHS DEPT.',
    subSign: 'FACULTY ROOM',
    x1: -15, x2: -5, z1: -13, z2: -2.2,
    doorX: -10, doorZ: -2.2, facing: 'north',
    wallStyle: 'classroom', floorStyle: 'terrazzo',
    doorId: 'door_maths_dept',
    kind: 'maths_dept',
  },
  {
    id: 'f1_science',
    floor: 1,
    name: 'Science Laboratory',
    shortSign: 'SCIENCE LAB',
    subSign: 'CHEM & PHYSICS',
    x1: -5, x2: 5, z1: -13, z2: -2.2,
    doorX: 0, doorZ: -2.2, facing: 'north',
    wallStyle: 'lab', floorStyle: 'washroom',
    doorId: 'door_science_lab',
    kind: 'science_lab',
  },
  {
    id: 'f1_staff',
    floor: 1,
    name: 'Staff Room',
    shortSign: 'STAFF ROOM',
    subSign: 'TEACHERS ONLY',
    x1: 5, x2: 15, z1: -13, z2: -2.2,
    doorX: 10, doorZ: -2.2, facing: 'north',
    wallStyle: 'corridor', floorStyle: 'terrazzo',
    doorId: 'door_staff_room',
    kind: 'staff_room',
  },
  {
    id: 'f1_library',
    floor: 1,
    name: 'School Library',
    shortSign: 'LIBRARY',
    subSign: 'SILENCE PLEASE',
    x1: -15, x2: -5, z1: 2.2, z2: 13,
    doorX: -10, doorZ: 2.2, facing: 'south',
    wallStyle: 'corridor', floorStyle: 'classroom',
    doorId: 'door_library',
    kind: 'library',
  },
  {
    id: 'f1_overlook',
    floor: 1,
    name: 'First Floor Lobby',
    shortSign: '1ST FLOOR',
    subSign: 'TROPHY GALLERY',
    x1: -5, x2: 5, z1: 2.2, z2: 13,
    doorX: 0, doorZ: 2.2, facing: 'south',
    wallStyle: 'corridor', floorStyle: 'terrazzo',
    doorId: 'door_f1_overlook',
    kind: 'overlook',
  },
  {
    id: 'f1_class_xc',
    floor: 1,
    name: 'Class X-C',
    shortSign: 'CLASS X-C',
    subSign: 'FIRST FLOOR',
    x1: 5, x2: 15, z1: 2.2, z2: 13,
    doorX: 10, doorZ: 2.2, facing: 'south',
    wallStyle: 'classroom', floorStyle: 'classroom',
    doorId: 'door_class_xc',
    kind: 'classroom',
  },

  // ---- SECOND FLOOR (2) ----
  {
    id: 'f2_computer',
    floor: 2,
    name: 'Computer Laboratory',
    shortSign: 'COMPUTER LAB',
    subSign: 'REMOVE SHOES',
    x1: -15, x2: -5, z1: -13, z2: -2.2,
    doorX: -10, doorZ: -2.2, facing: 'north',
    wallStyle: 'lab', floorStyle: 'washroom',
    doorId: 'door_comp_lab',
    kind: 'computer_lab',
  },
  {
    id: 'f2_overlook',
    floor: 2,
    name: 'Upper Gallery',
    shortSign: '2ND FLOOR',
    subSign: 'EXAM HALL WING',
    x1: -5, x2: 5, z1: -13, z2: -2.2,
    doorX: 0, doorZ: -2.2, facing: 'north',
    wallStyle: 'corridor', floorStyle: 'terrazzo',
    doorId: 'door_f2_gallery',
    kind: 'overlook',
  },
  {
    id: 'f2_class_xia',
    floor: 2,
    name: 'Class XI-A',
    shortSign: 'CLASS XI-A',
    subSign: 'SECOND FLOOR',
    x1: 5, x2: 15, z1: -13, z2: -2.2,
    doorX: 10, doorZ: -2.2, facing: 'north',
    wallStyle: 'classroom', floorStyle: 'classroom',
    doorId: 'door_class_xia',
    kind: 'classroom',
  },
  {
    id: 'f2_class_xib',
    floor: 2,
    name: 'Class XI-B',
    shortSign: 'CLASS XI-B',
    subSign: 'SECOND FLOOR',
    x1: -15, x2: -5, z1: 2.2, z2: 13,
    doorX: -10, doorZ: 2.2, facing: 'south',
    wallStyle: 'classroom', floorStyle: 'classroom',
    doorId: 'door_class_xib',
    kind: 'classroom',
  },
  {
    id: 'f2_south_store',
    floor: 2,
    name: 'Old Desks Store',
    shortSign: 'LOCKERS',
    subSign: '2ND FLOOR',
    x1: -5, x2: 5, z1: 2.2, z2: 13,
    doorX: 0, doorZ: 2.2, facing: 'south',
    wallStyle: 'corridor', floorStyle: 'classroom',
    doorId: 'door_f2_mid',
    kind: 'storage',
  },
  {
    id: 'f2_archive',
    floor: 2,
    name: 'Old Records Archive',
    shortSign: 'ARCHIVE STORE',
    subSign: 'BOARDED SHUT',
    x1: 5, x2: 15, z1: 2.2, z2: 13,
    doorX: 10, doorZ: 2.2, facing: 'south',
    wallStyle: 'classroom', floorStyle: 'classroom',
    lockedBy: 'crowbar_boards',
    doorId: 'door_f2_archive',
    kind: 'archive',
  },
];

// Door specs (open archways skipped for reception & overlooks so sightlines feel grand!)
export const DOORS: DoorSpec[] = ROOMS.filter(
  (r) => r.kind !== 'reception' && r.kind !== 'overlook'
).map((r) => ({
  id: r.doorId,
  floor: r.floor,
  cx: r.doorX,
  cz: r.doorZ,
  width: 1.5,
  axis: 'x',
  hingeSign: r.facing === 'north' ? -1 : 1,
  label: r.name,
  lockedBy: r.lockedBy,
  startsOpen: r.id === 'gf_storage' || r.id === 'gf_class_xa',
}));

// ===========================================================
// HIDING SPOTS (Lockers, Almirah Cupboards, Under Desks)
// ===========================================================
export const HIDING_SPOTS: HidingSpotSpec[] = [
  // GF
  { id: 'hide_xa_desk', floor: 0, roomId: 'gf_class_xa', label: 'Under Classroom Desk', kind: 'desk', x: -12.6, z: 9.2, exitX: -10.8, exitZ: 8.6, lookYaw: 0 },
  { id: 'hide_xa_cupboard', floor: 0, roomId: 'gf_class_xa', label: 'Steel Cupboard', kind: 'cupboard', x: -6.2, z: 11.4, exitX: -6.2, exitZ: 9.6, lookYaw: Math.PI },
  { id: 'hide_xb_locker', floor: 0, roomId: 'gf_class_xb', label: 'Student Locker', kind: 'locker', x: 13.7, z: -4.2, exitX: 12.1, exitZ: -4.2, lookYaw: Math.PI / 2 },
  { id: 'hide_xb_desk', floor: 0, roomId: 'gf_class_xb', label: 'Under Classroom Desk', kind: 'desk', x: 8.0, z: -9.5, exitX: 8.0, exitZ: -7.8, lookYaw: 0 },
  { id: 'hide_storage_cupboard', floor: 0, roomId: 'gf_storage', label: 'Metal Almirah', kind: 'cupboard', x: 3.6, z: -11.4, exitX: 2.0, exitZ: -10.5, lookYaw: Math.PI / 2 },
  { id: 'hide_washroom_stall', floor: 0, roomId: 'gf_washroom', label: 'Washroom Stall', kind: 'cupboard', x: 13.5, z: 10.6, exitX: 11.8, exitZ: 10.6, lookYaw: Math.PI / 2 },
  { id: 'hide_principal_cupboard', floor: 0, roomId: 'gf_principal', label: "Principal's Almirah", kind: 'cupboard', x: -13.6, z: -11.0, exitX: -12.0, exitZ: -10.0, lookYaw: -Math.PI / 2 },

  // 1F
  { id: 'hide_maths_cupboard', floor: 1, roomId: 'f1_maths', label: 'File Cupboard', kind: 'cupboard', x: -13.7, z: -4.6, exitX: -12.1, exitZ: -4.6, lookYaw: -Math.PI / 2 },
  { id: 'hide_science_locker', floor: 1, roomId: 'f1_science', label: 'Lab Equipment Locker', kind: 'locker', x: -3.7, z: -11.4, exitX: -2.0, exitZ: -10.6, lookYaw: -Math.PI / 2 },
  { id: 'hide_staff_cupboard', floor: 1, roomId: 'f1_staff', label: 'Staff Almirah', kind: 'cupboard', x: 13.6, z: -11.2, exitX: 12.0, exitZ: -10.0, lookYaw: Math.PI / 2 },
  { id: 'hide_lib_locker', floor: 1, roomId: 'f1_library', label: 'Book Return Cupboard', kind: 'cupboard', x: -6.2, z: 11.5, exitX: -6.2, exitZ: 9.7, lookYaw: Math.PI },
  { id: 'hide_xc_desk', floor: 1, roomId: 'f1_class_xc', label: 'Under Classroom Desk', kind: 'desk', x: 12.2, z: 9.2, exitX: 10.4, exitZ: 8.6, lookYaw: 0 },
  { id: 'hide_f1_overlook_locker', floor: 1, roomId: 'f1_overlook', label: 'Hallway Locker', kind: 'locker', x: 3.7, z: 7.4, exitX: 2.1, exitZ: 7.4, lookYaw: Math.PI / 2 },

  // 2F
  { id: 'hide_comp_cupboard', floor: 2, roomId: 'f2_computer', label: 'Server Cabinet', kind: 'locker', x: -13.6, z: -11.2, exitX: -12.0, exitZ: -10.0, lookYaw: -Math.PI / 2 },
  { id: 'hide_xia_desk', floor: 2, roomId: 'f2_class_xia', label: 'Under Classroom Desk', kind: 'desk', x: 12.0, z: -9.4, exitX: 10.4, exitZ: -8.6, lookYaw: 0 },
  { id: 'hide_xib_cupboard', floor: 2, roomId: 'f2_class_xib', label: 'Steel Cupboard', kind: 'cupboard', x: -13.6, z: 10.8, exitX: -12.0, exitZ: 10.0, lookYaw: -Math.PI / 2 },
  { id: 'hide_f2_mid_locker', floor: 2, roomId: 'f2_south_store', label: 'Old Metal Locker', kind: 'locker', x: -3.7, z: 9.6, exitX: -2.0, exitZ: 9.6, lookYaw: -Math.PI / 2 },
  { id: 'hide_archive_cupboard', floor: 2, roomId: 'f2_archive', label: 'Dusty Archive Cupboard', kind: 'cupboard', x: 13.6, z: 11.2, exitX: 12.0, exitZ: 10.0, lookYaw: Math.PI / 2 },
];

// ===========================================================
// KEY ITEM SPAWNS (Verified Non-Circular DAG!)
// Route A: Crowbar (GF Storage) -> Electrical Panel (GF Reception)
//          Staff Key (1F Staff Room) -> Principal's Office (GF) -> Master Gate Key
//          Brass Gate Key (1F Library)
//          Iron Gate Key (2F Computer Lab)
//          All 3 keys + Electrical Solved -> Main Gate Exit!
// Route B: Crowbar (GF Storage) -> Boarded Archive (2F) -> Aarav's Lab Manual
//          Isopropyl Alcohol (1F Science Lab)
//          Blue Gel Pen (1F Maths Dept)
//          Combine puzzle -> Submit to Teacher!
// ===========================================================
export const ITEM_SPAWNS: ItemSpawnSpec[] = [
  { id: 'spawn_crowbar', itemId: 'crowbar', floor: 0, roomId: 'gf_storage', x: -2.6, y: 0.92, z: -10.8 },
  { id: 'spawn_tiffin_1', itemId: 'steel_tiffin', floor: 0, roomId: 'gf_class_xa', x: -10.2, y: 0.78, z: 6.2 },
  { id: 'spawn_staff_key', itemId: 'staff_key', floor: 1, roomId: 'f1_staff', x: 9.6, y: 0.84, z: -9.8 },
  { id: 'spawn_master_key', itemId: 'gate_key_master', floor: 0, roomId: 'gf_principal', x: -10.0, y: 0.86, z: -9.8 },
  { id: 'spawn_brass_key', itemId: 'gate_key_brass', floor: 1, roomId: 'f1_library', x: -12.2, y: 0.84, z: 10.8 },
  { id: 'spawn_iron_key', itemId: 'gate_key_iron', floor: 2, roomId: 'f2_computer', x: -8.6, y: 0.84, z: -10.6 },
  { id: 'spawn_alcohol', itemId: 'isopropyl_alcohol', floor: 1, roomId: 'f1_science', x: 1.6, y: 0.98, z: -8.6 },
  { id: 'spawn_blue_pen', itemId: 'blue_pen', floor: 1, roomId: 'f1_maths', x: -9.8, y: 0.84, z: -9.6 },
  { id: 'spawn_lab_manual', itemId: 'lab_manual_raw', floor: 2, roomId: 'f2_archive', x: 9.4, y: 0.88, z: 9.8 },
];

// ===========================================================
// ENVIRONMENTAL CLUE NOTES
// ===========================================================
export const NOTE_SPAWNS: NoteSpawnSpec[] = [
  {
    floor: 0,
    roomId: 'gf_reception',
    x: 2.3, y: 1.02, z: 8.6,
    note: {
      id: 'note_watchman',
      title: 'Night Watchman Register',
      location: 'Ground Floor Reception',
      body: '11:15 PM — Magnetic lock engaged on Main Gate.\n\nIf the breaker trips, use the crowbar from the Storage Room to open the electrical panel next to the gate. All three padlocks still need their keys: Brass, Iron, and the Principal’s Master Key.',
    },
  },
  {
    floor: 1,
    roomId: 'f1_maths',
    x: -11.4, y: 0.84, z: -6.4,
    note: {
      id: 'note_maths_memo',
      title: 'Half-Torn Sticky Note',
      location: 'First Floor · Maths Department',
      body: 'Reminder to self: Aarav Sharma (X-B) submitted his Maths Lab Manual in advance last week. They dumped the spare bound copies inside the boarded Archive Store on the 2nd Floor.\n\n(Note: Don’t even think about using the Science Lab solvent to peel his name sticker off. Definitely do not.)',
    },
  },
  {
    floor: 1,
    roomId: 'f1_staff',
    x: 7.4, y: 0.84, z: -6.2,
    note: {
      id: 'note_staff_memo',
      title: 'Tea-Stained Circular',
      location: 'First Floor · Staff Room',
      body: 'Keys left on the desks tonight:\n• Principal’s Office key — Staff Room table\n• Brass Gate key — somewhere in the Library\n• Iron Gate key — Computer Lab instructor desk (2nd Floor)\n\nPlease lock up after Class X-A leaves.',
    },
  },
  {
    floor: 2,
    roomId: 'f2_overlook',
    x: 0.0, y: 0.86, z: -9.8,
    note: {
      id: 'note_student_diary',
      title: 'Ripped Diary Page',
      location: 'Second Floor Gallery',
      body: 'He never stops walking. Even if you hear him upstairs, check behind you.\n\nLockers and desks help—unless he sees you duck inside. If you find the old Archive door across the corridor, bring the crowbar.',
    },
  },
];

// ===========================================================
// SPECIAL INTERACTABLES
// ===========================================================
export const ELECTRICAL_PANEL_POS = { floor: 0, x: -4.68, y: 1.45, z: 10.6 };
export const MAIN_GATE_POS = { floor: 0, x: 0, y: 1.4, z: 12.65 };

// ===========================================================
// LIGHTING (Very dark school! Flashlight is primary light.)
// ===========================================================
export const SCHOOL_LIGHTS: LightSpec[] = [
  // GF — Dim moonlight near gate + flickering corridor tubes + eerie emergency red
  { floor: 0, x: 0, y: 3.3, z: 11.4, color: 0x7ea2cc, intensity: 4.5, distance: 12, tubeMesh: false },
  { floor: 0, x: -8, y: 3.45, z: 0, color: 0xd9e8d2, intensity: 3.8, distance: 14, flicker: true, tubeMesh: true },
  { floor: 0, x: 8, y: 3.45, z: 0, color: 0xc2d8c8, intensity: 1.9, distance: 12, flicker: true, tubeMesh: true },
  { floor: 0, x: 10, y: 3.4, z: 7.5, color: 0x6ea89c, intensity: 2.6, distance: 11, flicker: true, tubeMesh: true },
  { floor: 0, x: -18, y: 3.2, z: -10.5, color: 0x9b3a3a, intensity: 2.2, distance: 9, emergency: true },
  { floor: 0, x: 18, y: 3.2, z: -10.5, color: 0x9b3a3a, intensity: 2.2, distance: 9, emergency: true },

  // 1F
  { floor: 1, x: -10, y: 3.45, z: 0, color: 0xcfdcc8, intensity: 2.4, distance: 13, flicker: true, tubeMesh: true },
  { floor: 1, x: 10, y: 3.45, z: 0, color: 0xd9e4cf, intensity: 2.6, distance: 13, flicker: true, tubeMesh: true },
  { floor: 1, x: 0, y: 3.4, z: -7.5, color: 0x7ea7b8, intensity: 2.9, distance: 12, tubeMesh: true }, // Science lab dim cyan tint
  { floor: 1, x: -18, y: 3.2, z: 10.5, color: 0x9b3a3a, intensity: 2.0, distance: 9, emergency: true },
  { floor: 1, x: 18, y: 3.2, z: 10.5, color: 0x9b3a3a, intensity: 2.0, distance: 9, emergency: true },

  // 2F
  { floor: 2, x: 0, y: 3.45, z: 0, color: 0xd8dfc8, intensity: 2.4, distance: 14, flicker: true, tubeMesh: true },
  { floor: 2, x: -10, y: 3.3, z: -7.8, color: 0x7aa884, intensity: 2.7, distance: 11, tubeMesh: true }, // Comp lab eerie monitor glow
  { floor: 2, x: 0, y: 3.1, z: -11.5, color: 0x80a6d4, intensity: 4.0, distance: 13 }, // Moonlight window shaft
];

// ===========================================================
// STAIRCASE HEIGHT CALCULATOR (exact smooth Y for player & teacher)
// ===========================================================
export function getFloorHeightAt(x: number, z: number, currentY: number): number {
  const inWestStair = x >= -21.2 && x <= -15.0;
  const inEastStair = x >= 15.0 && x <= 21.2;

  // GF <-> 1F North stairwells (Z < -2.2)
  if ((inWestStair || inEastStair) && z <= -2.15) {
    const absX = Math.abs(x);
    // Mid-landing at Y = 1.9
    if (z <= -9.4) {
      if (currentY >= 6.4) return 7.6; // Shouldn't enter north well on 2F
      return 1.9;
    }
    if (currentY < 5.6) {
      // Flight A (outer: 18.0..21.0) climbs 0 -> 1.9 going North
      if (absX >= 17.95) {
        const t = Math.max(0, Math.min(1, (-2.2 - z) / 7.2));
        return t * 1.9;
      }
      // Flight B (inner: 15.0..17.95) climbs 1.9 -> 3.8 going South
      const t = Math.max(0, Math.min(1, (z - -9.4) / 7.2));
      return 1.9 + t * 1.9;
    }
    return 7.6;
  }

  // 1F <-> 2F South stairwells (Z > 2.2)
  if ((inWestStair || inEastStair) && z >= 2.15) {
    const absX = Math.abs(x);
    if (z >= 9.4) {
      if (currentY < 2.2) return 0; // Blocked on GF
      return 5.7;
    }
    if (currentY >= 2.4) {
      // Flight A (outer: 18.0..21.0) climbs 3.8 -> 5.7 going South
      if (absX >= 17.95) {
        const t = Math.max(0, Math.min(1, (z - 2.2) / 7.2));
        return 3.8 + t * 1.9;
      }
      // Flight B (inner: 15.0..17.95) climbs 5.7 -> 7.6 going North
      const t = Math.max(0, Math.min(1, (9.4 - z) / 7.2));
      return 5.7 + t * 1.9;
    }
    return 0;
  }

  // Snap to closest standard floor level
  if (currentY > 5.7) return 7.6;
  if (currentY > 1.9) return 3.8;
  return 0;
}

export function getFloorIndex(y: number): 0 | 1 | 2 {
  if (y >= 5.7) return 2;
  if (y >= 1.9) return 1;
  return 0;
}

export function getRoomAt(x: number, y: number, z: number): { floorLabel: string; roomLabel: string; roomId: string | null } {
  const fl = getFloorIndex(y);
  const floorLabel = fl === 0 ? 'Ground Floor' : fl === 1 ? 'First Floor' : 'Second Floor';

  if (Math.abs(x) > 15.0) {
    return { floorLabel, roomLabel: x < 0 ? 'West Staircase' : 'East Staircase', roomId: null };
  }
  if (z >= -2.2 && z <= 2.2) {
    return { floorLabel, roomLabel: 'Main Corridor', roomId: null };
  }
  const match = ROOMS.find(
    (r) => r.floor === fl && x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2
  );
  if (match) return { floorLabel, roomLabel: match.name, roomId: match.id };
  if (z > 13) return { floorLabel, roomLabel: 'School Courtyard', roomId: null };
  return { floorLabel, roomLabel: 'Corridor', roomId: null };
}

// ===========================================================
// BUILD STRUCTURAL WALL COLLIDERS (Single Source of Truth)
// ===========================================================
export function buildStructuralWalls(): WallBox[] {
  const walls: WallBox[] = [];
  const T = 0.28;
  const DOOR_W = 1.65;

  const pushCorridorWallWithDoor = (
    floor: number,
    x1: number,
    x2: number,
    z: number,
    doorX: number,
    style: WallBox['style'],
    openFull = false
  ) => {
    if (openFull) {
      // Wide open archway (3.4m wide)
      const gap = 3.4;
      const lw = (doorX - gap / 2) - x1;
      const rw = x2 - (doorX + gap / 2);
      if (lw > 0.1) walls.push({ floor, cx: x1 + lw / 2, cz: z, w: lw, d: T, style });
      if (rw > 0.1) walls.push({ floor, cx: x2 - rw / 2, cz: z, w: rw, d: T, style });
      walls.push({ floor, cx: doorX, cz: z, w: gap, d: T, height: 0.7, yOffset: 3.0, style, isCollider: false });
      return;
    }
    const leftEnd = doorX - DOOR_W / 2;
    const rightStart = doorX + DOOR_W / 2;
    const lw = leftEnd - x1;
    const rw = x2 - rightStart;
    if (lw > 0.05) walls.push({ floor, cx: x1 + lw / 2, cz: z, w: lw, d: T, style });
    if (rw > 0.05) walls.push({ floor, cx: rightStart + rw / 2, cz: z, w: rw, d: T, style });
    // Header lintel above door
    walls.push({ floor, cx: doorX, cz: z, w: DOOR_W, d: T, height: 1.3, yOffset: 2.4, style, isCollider: false });
  };

  for (let f = 0; f < 3; f++) {
    // Outer north & south walls for main building [-15, 15]
    walls.push({ floor: f, cx: 0, cz: -OUTER_Z, w: HALF_W * 2, d: T, style: 'corridor' });
    // South wall has gate cutout on Ground Floor reception
    if (f === 0) {
      walls.push({ floor: 0, cx: -8.5, cz: OUTER_Z, w: 13, d: T, style: 'corridor' });
      walls.push({ floor: 0, cx: 8.5, cz: OUTER_Z, w: 13, d: T, style: 'corridor' });
      walls.push({ floor: 0, cx: 0, cz: OUTER_Z, w: 4.0, d: T, height: 0.85, yOffset: 2.85, style: 'corridor', isCollider: false });
    } else {
      walls.push({ floor: f, cx: 0, cz: OUTER_Z, w: HALF_W * 2, d: T, style: 'corridor' });
    }

    // Room divider walls along X = -5 and X = +5 (north and south bays)
    for (const dx of [-5, 5]) {
      walls.push({ floor: f, cx: dx, cz: -7.6, w: T, d: 10.8, style: 'classroom' });
      walls.push({ floor: f, cx: dx, cz: 7.6, w: T, d: 10.8, style: 'classroom' });
    }

    // Corridor-facing room walls with doorways
    const floorRooms = ROOMS.filter((r) => r.floor === f);
    for (const r of floorRooms) {
      const openFull = r.kind === 'reception' || r.kind === 'overlook';
      pushCorridorWallWithDoor(f, r.x1, r.x2, r.doorZ, r.doorX, r.wallStyle, openFull);
    }

    // Divider walls between rooms and stairwells at X = ±15 (except corridor Z ∈ [-2.2, 2.2]!)
    for (const sx of [-15, 15]) {
      walls.push({ floor: f, cx: sx, cz: -7.6, w: T, d: 10.8, style: 'corridor' });
      walls.push({ floor: f, cx: sx, cz: 7.6, w: T, d: 10.8, style: 'corridor' });
    }

    // Outer stairwell enclosure walls at X = ±21 (full height)
    walls.push({ floor: f, cx: -21, cz: 0, w: T, d: 26.2, style: 'corridor' });
    walls.push({ floor: f, cx: 21, cz: 0, w: T, d: 26.2, style: 'corridor' });
    walls.push({ floor: f, cx: -18, cz: -13, w: 6.2, d: T, style: 'corridor' });
    walls.push({ floor: f, cx: 18, cz: -13, w: 6.2, d: T, style: 'corridor' });
    walls.push({ floor: f, cx: -18, cz: 13, w: 6.2, d: T, style: 'corridor' });
    walls.push({ floor: f, cx: 18, cz: 13, w: 6.2, d: T, style: 'corridor' });

    // Central stairwell lane dividers (keeps Flight A & Flight B separate!)
    if (f < 2) {
      // North stair (GF->1F at f=0, safety rails at f=1? Wait: put divider at f=0 and f=1 for north stair)
      if (f === 0) {
        walls.push({ floor: 0, cx: -17.95, cz: -5.8, w: 0.22, d: 7.2, height: 3.7, style: 'railing' });
        walls.push({ floor: 0, cx: 17.95, cz: -5.8, w: 0.22, d: 7.2, height: 3.7, style: 'railing' });
        // Block south stair wells on GF so players clearly use north stairs up
        walls.push({ floor: 0, cx: -18.0, cz: 2.2, w: 6.0, d: 0.24, height: 1.5, style: 'railing' });
        walls.push({ floor: 0, cx: 18.0, cz: 2.2, w: 6.0, d: 0.24, height: 1.5, style: 'railing' });
      }
      if (f === 1) {
        // South stair divider (1F -> 2F)
        walls.push({ floor: 1, cx: -17.95, cz: 5.8, w: 0.22, d: 7.2, height: 3.7, style: 'railing' });
        walls.push({ floor: 1, cx: 17.95, cz: 5.8, w: 0.22, d: 7.2, height: 3.7, style: 'railing' });
        // North stair outer lane on 1F is closed so you enter Flight B coming UP from GF or going DOWN to GF!
        walls.push({ floor: 1, cx: -19.5, cz: -2.2, w: 3.0, d: 0.24, height: 1.3, style: 'railing' });
        walls.push({ floor: 1, cx: 19.5, cz: -2.2, w: 3.0, d: 0.24, height: 1.3, style: 'railing' });
      }
    } else {
      // 2F: North stair well closed off with safety railing
      walls.push({ floor: 2, cx: -18.0, cz: -2.2, w: 6.0, d: 0.24, height: 1.25, style: 'railing' });
      walls.push({ floor: 2, cx: 18.0, cz: -2.2, w: 6.0, d: 0.24, height: 1.25, style: 'railing' });
      // 2F South stair outer lane closed so you walk into Flight B (inner X ∈ 15..17.95) to descend to 1F!
      walls.push({ floor: 2, cx: -19.5, cz: 2.2, w: 3.0, d: 0.24, height: 1.25, style: 'railing' });
      walls.push({ floor: 2, cx: 19.5, cz: 2.2, w: 3.0, d: 0.24, height: 1.25, style: 'railing' });
    }

    // Subtle GF guard on North Flight B so you always enter via outer Flight A
    if (f === 0) {
      walls.push({ floor: 0, cx: -16.5, cz: -2.2, w: 2.9, d: 0.24, height: 1.2, style: 'railing' });
      walls.push({ floor: 0, cx: 16.5, cz: -2.2, w: 2.9, d: 0.24, height: 1.2, style: 'railing' });
    }
    // Subtle 1F guard on South Flight B so you always enter via outer Flight A going UP
    if (f === 1) {
      walls.push({ floor: 1, cx: -16.5, cz: 2.2, w: 2.9, d: 0.24, height: 1.2, style: 'railing' });
      walls.push({ floor: 1, cx: 16.5, cz: 2.2, w: 2.9, d: 0.2, height: 1.2, style: 'railing' });
    }
  }

  return walls;
}

// ===========================================================
// INTERCONNECTED 3-FLOOR WAYPOINT GRAPH FOR TEACHER A* AI
// ===========================================================
export function buildWaypoints(): WaypointNode[] {
  const nodes: WaypointNode[] = [];
  const add = (id: string, floor: number, x: number, y: number, z: number, roomId?: string, isPauseSpot = false) => {
    nodes.push({ id, floor, x, y, z, neighbors: [], roomId, isPauseSpot });
  };
  const link = (a: string, b: string) => {
    const na = nodes.find((n) => n.id === a);
    const nb = nodes.find((n) => n.id === b);
    if (!na || !nb) return;
    if (!na.neighbors.includes(b)) na.neighbors.push(b);
    if (!nb.neighbors.includes(a)) nb.neighbors.push(a);
  };

  // Corridors on each floor
  for (let f = 0; f < 3; f++) {
    const y = f * FLOOR_H;
    add(`c_${f}_w`, f, -16.5, y, 0);
    add(`c_${f}_wo`, f, -19.2, y, 0);
    add(`c_${f}_10w`, f, -10, y, 0, undefined, true);
    add(`c_${f}_mid`, f, 0, y, 0, undefined, true);
    add(`c_${f}_10e`, f, 10, y, 0, undefined, true);
    add(`c_${f}_e`, f, 16.5, y, 0);
    add(`c_${f}_eo`, f, 19.2, y, 0);

    link(`c_${f}_wo`, `c_${f}_w`);
    link(`c_${f}_w`, `c_${f}_10w`);
    link(`c_${f}_10w`, `c_${f}_mid`);
    link(`c_${f}_mid`, `c_${f}_10e`);
    link(`c_${f}_10e`, `c_${f}_e`);
    link(`c_${f}_e`, `c_${f}_eo`);
  }

  // Room interior nodes (skip boarded archive until opened; engine checks door lock!)
  for (const r of ROOMS) {
    const y = r.floor * FLOOR_H;
    const doorOutZ = r.facing === 'north' ? -3.4 : 3.4;
    const roomCenterZ = r.facing === 'north' ? -6.6 : 6.6;
    const dId = `r_${r.id}_door`;
    const mId = `r_${r.id}_mid`;
    add(dId, r.floor, r.doorX, y, doorOutZ, r.id);
    add(mId, r.floor, r.doorX, y, roomCenterZ, r.id, true);
    const corrNode = r.doorX < 0 ? `c_${r.floor}_10w` : r.doorX > 0 ? `c_${r.floor}_10e` : `c_${r.floor}_mid`;
    link(corrNode, dId);
    link(dId, mId);
  }

  // West Staircase GF (0) <-> 1F (1)
  add('st_w_01_a1', 0, -19.2, 0.0, -2.6);
  add('st_w_01_mid1', 0.5, -19.2, 1.9, -10.8);
  add('st_w_01_mid2', 0.5, -16.5, 1.9, -10.8);
  add('st_w_01_b1', 1, -16.5, 3.8, -2.6);
  link('c_0_wo', 'st_w_01_a1');
  link('st_w_01_a1', 'st_w_01_mid1');
  link('st_w_01_mid1', 'st_w_01_mid2');
  link('st_w_01_mid2', 'st_w_01_b1');
  link('st_w_01_b1', 'c_1_w');

  // East Staircase GF (0) <-> 1F (1)
  add('st_e_01_a1', 0, 19.2, 0.0, -2.6);
  add('st_e_01_mid1', 0.5, 19.2, 1.9, -10.8);
  add('st_e_01_mid2', 0.5, 16.5, 1.9, -10.8);
  add('st_e_01_b1', 1, 16.5, 3.8, -2.6);
  link('c_0_eo', 'st_e_01_a1');
  link('st_e_01_a1', 'st_e_01_mid1');
  link('st_e_01_mid1', 'st_e_01_mid2');
  link('st_e_01_mid2', 'st_e_01_b1');
  link('st_e_01_b1', 'c_1_e');

  // West Staircase 1F (1) <-> 2F (2)
  add('st_w_12_a1', 1, -19.2, 3.8, 2.6);
  add('st_w_12_mid1', 1.5, -19.2, 5.7, 10.8);
  add('st_w_12_mid2', 1.5, -16.5, 5.7, 10.8);
  add('st_w_12_b1', 2, -16.5, 7.6, 2.6);
  link('c_1_wo', 'st_w_12_a1');
  link('st_w_12_a1', 'st_w_12_mid1');
  link('st_w_12_mid1', 'st_w_12_mid2');
  link('st_w_12_mid2', 'st_w_12_b1');
  link('st_w_12_b1', 'c_2_w');

  // East Staircase 1F (1) <-> 2F (2)
  add('st_e_12_a1', 1, 19.2, 3.8, 2.6);
  add('st_e_12_mid1', 1.5, 19.2, 5.7, 10.8);
  add('st_e_12_mid2', 1.5, 16.5, 5.7, 10.8);
  add('st_e_12_b1', 2, 16.5, 7.6, 2.6);
  link('c_1_eo', 'st_e_12_a1');
  link('st_e_12_a1', 'st_e_12_mid1');
  link('st_e_12_mid1', 'st_e_12_mid2');
  link('st_e_12_mid2', 'st_e_12_b1');
  link('st_e_12_b1', 'c_2_e');

  return nodes;
}
