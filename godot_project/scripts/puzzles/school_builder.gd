class_name SchoolBuilder
extends Node3D

## Builds the complete 3-floor Indian school with exact collisions, rooms, doors, hiding spots,
## furniture, ceiling fans, tube lights, signage, clues, pickups, patrol markers, and NavigationMesh.

const FLOOR_H := 4.2
const WALL_H := 3.95
const WALL_T := 0.24
const DOOR_W := 1.45
const DOOR_H := 2.35

const DOOR_SCENE := preload("res://scenes/objects/door.tscn")
const PICKUP_SCENE := preload("res://scenes/objects/pickup_item.tscn")
const HIDING_SCENE := preload("res://scenes/objects/hiding_spot.tscn")
const KEYPAD_SCENE := preload("res://scenes/objects/keypad_panel.tscn")
const BREAKER_SCENE := preload("res://scenes/objects/breaker_panel.tscn")

var nav_region: NavigationRegion3D
var geometry_root: Node3D
var props_root: Node3D
var interactables_root: Node3D

var patrol_points: Array[Vector3] = []
var hiding_spots: Array[Node] = []
var puzzle_manager: PuzzleManager

func build_school(pm: PuzzleManager) -> void:
	puzzle_manager = pm
	TextureLibrary.ensure_initialized()

	nav_region = NavigationRegion3D.new()
	nav_region.name = "SchoolNavRegion"
	add_child(nav_region)

	geometry_root = Node3D.new()
	geometry_root.name = "Architecture"
	nav_region.add_child(geometry_root)

	props_root = Node3D.new()
	props_root.name = "FurnitureAndProps"
	add_child(props_root)

	interactables_root = Node3D.new()
	interactables_root.name = "Interactables"
	add_child(interactables_root)

	_build_ground_floor()
	_build_first_floor()
	_build_second_floor()
	_build_staircase_ramps()
	_build_roof_slab()
	_build_patrol_routes()
	_bake_navigation()

func _build_ground_floor() -> void:
	var y := 0.0
	# Solid ground slab across entire school footprint
	_add_box_solid(Vector3(0, y - 0.12, 0), Vector3(32.4, 0.24, 20.4), TextureLibrary.mat_terrazzo, true)
	# Perimeter walls
	_add_wall_segment(Vector3(0, y, -10.0), 32.2, true, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(0, y, 10.0), 32.2, true, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(-16.0, y, 0), 20.2, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(16.0, y, 0), 20.2, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)

	# North corridor wall (Z = -2.2) with 3 doorway openings: Class 10-A (-11), Reception (0), Principal (+11)
	_add_wall_with_door(Vector3(-11.0, y, -2.2), 10.0, true, 0.0)
	_add_wall_with_door(Vector3(0.0, y, -2.2), 12.0, true, 0.0)
	_add_wall_with_door(Vector3(11.0, y, -2.2), 10.0, true, 0.0)

	# South corridor wall (Z = +2.2): Class 10-B (-11), Open Stairwell entry (0), Washrooms/Back Gate (+11)
	_add_wall_with_door(Vector3(-11.0, y, 2.2), 10.0, true, 0.0)
	_add_wall_with_door(Vector3(11.0, y, 2.2), 10.0, true, 0.0)

	# Room dividers
	_add_wall_segment(Vector3(-6.0, y, -6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(6.0, y, -6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(-6.0, y, 6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(6.0, y, 6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)

	# Classroom doors
	_add_door("door_10a", "Class 10-A", Vector3(-11.0, y, -2.2), 0.0, "")
	_add_door("door_10b", "Class 10-B", Vector3(-11.0, y, 2.2), 180.0, "")
	_add_door("door_principal", "Principal's Office", Vector3(11.0, y, -2.2), 0.0, "principal_key")
	_add_door("door_wash_gf", "East Washroom & Service Exit", Vector3(11.0, y, 2.2), 180.0, "")

	# Signage plaques (authentic Indian school labels)
	_add_sign("CLASS 10-A", Vector3(-11.0, y + 2.8, -2.0))
	_add_sign("RECEPTION & MAIN GATE", Vector3(0.0, y + 2.8, -2.0))
	_add_sign("PRINCIPAL'S OFFICE", Vector3(11.0, y + 2.8, -2.0))
	_add_sign("CLASS 10-B", Vector3(-11.0, y + 2.8, 2.0), 180.0)
	_add_sign("STAIRCASE  ↑ 1F / 2F", Vector3(0.0, y + 2.8, 2.0), 180.0)
	_add_sign("WASHROOM / SERVICE", Vector3(11.0, y + 2.8, 2.0), 180.0)

	# Furnish Class 10-B (Player starting room)
	_furnish_classroom(Vector3(-11.0, y, 6.0), true)
	_add_hiding_spot("almirah_10b", "Class 10-B Steel Almirah", Vector3(-14.9, y, 8.6), 90.0, "almirah")
	_add_pickup("pickup_tiffin_10b", "steel_tiffin", Vector3(-9.2, y + 0.85, 4.4))
	_add_clue("clue_intro_10b", "Chalkboard Warning", "SUBMIT YOUR MATHS LAB MANUAL.\nThe Principal's staff locked the Main Gate.\nCheck Reception for the Staff Room Key.\nPress [F] for flashlight, [C] to crouch, [E] to hide in cupboards.", Vector3(-13.8, y + 0.9, 6.0))

	# Furnish Class 10-A
	_furnish_classroom(Vector3(-11.0, y, -6.0), false)
	_add_hiding_spot("almirah_10a", "Class 10-A Cupboard", Vector3(-14.9, y, -8.5), 90.0, "almirah")
	_add_pickup("pickup_battery_10a", "battery", Vector3(-8.2, y + 0.85, -7.8))

	# Furnish Reception & Main Entrance
	_add_desk_simple(Vector3(-2.6, y, -4.6), Vector3(2.8, 0.85, 1.0))
	_add_pickup("pickup_staff_key", "staff_key", Vector3(-2.6, y + 0.95, -4.6))
	_add_submission_box(Vector3(2.8, y, -4.6))
	_add_noticeboard(Vector3(-5.7, y + 1.65, -5.8), 90.0)
	_add_clue("clue_reception", "Noticeboard Circular", "EXAM NOTICE:\n1. Maths Lab Manuals must be dropped in the Reception Box.\n2. Power outage in Computer Lab — replace BOTH fuses in the 2nd Floor Storage Room.\n3. Principal keeps the Main Gate Padlock Key inside the office.", Vector3(-5.2, y + 1.4, -5.5))
	# Collapsible iron Main Gate + Keypad
	_add_gate_bars(Vector3(0.0, y, -9.55), 3.6, true)
	_add_escape_trigger("main_gate", Vector3(0.0, y + 1.2, -9.2))
	_add_keypad("main_gate_keypad", "Main Gate Keypad", "main_gate", Vector3(2.2, y + 1.35, -9.35), 0.0)

	# Ground Corridor Service Locker (Alternative Route B!)
	_add_keypad("service_locker_keypad", "Service Corridor Locker", "service_locker", Vector3(5.4, y + 1.3, 1.9), 180.0)
	_add_box_visual(Vector3(5.4, y + 1.0, 1.6), Vector3(1.1, 2.0, 0.65), TextureLibrary.mat_metal_almirah)
	_add_hiding_spot("locker_gf_west", "Corridor Locker", Vector3(-5.4, y, -1.75), 0.0, "locker")
	_add_hiding_spot("locker_gf_east", "Corridor Steel Locker", Vector3(14.8, y, -1.75), 0.0, "locker")

	# Furnish Principal's Office (locked)
	_add_desk_simple(Vector3(11.0, y, -6.8), Vector3(2.6, 0.85, 1.2))
	_add_pickup("pickup_gate_key", "gate_key", Vector3(11.2, y + 0.96, -6.8))
	_add_pickup("pickup_battery_prin", "battery", Vector3(10.0, y + 0.96, -6.8))
	_add_hiding_spot("almirah_prin", "Principal's Cabinet", Vector3(14.8, y, -8.5), -90.0, "almirah")

	# Ground East Washroom + Back Service Gate (Alternative Escape!)
	_add_box_solid(Vector3(11.0, y + 0.01, 6.0), Vector3(9.6, 0.02, 7.2), TextureLibrary.mat_tile_washroom, false)
	_add_box_visual(Vector3(9.0, y + 0.9, 8.2), Vector3(0.9, 1.8, 0.9), TextureLibrary.mat_wall_upper)
	_add_box_visual(Vector3(11.0, y + 0.9, 8.2), Vector3(0.9, 1.8, 0.9), TextureLibrary.mat_wall_upper)
	_add_gate_bars(Vector3(15.55, y, 6.2), 2.8, false)
	_add_escape_trigger("back_service_gate", Vector3(15.1, y + 1.2, 6.2))
	_add_sign("BACK SERVICE GATE", Vector3(15.2, y + 2.65, 6.2), -90.0)

	# Lighting & Ceiling Fans on Ground Floor
	_add_tube_light(Vector3(-10.0, y + 3.82, 0.0), Color(0.82, 0.90, 1.0), 1.35, true, false)
	_add_tube_light(Vector3(0.0, y + 3.82, 0.0), Color(0.84, 0.91, 1.0), 1.45, false, false)
	_add_tube_light(Vector3(10.0, y + 3.82, 0.0), Color(0.80, 0.89, 1.0), 1.2, true, false)
	_add_tube_light(Vector3(0.0, y + 3.82, -6.2), Color(0.92, 0.88, 0.78), 1.25, false, false)
	_add_tube_light(Vector3(-11.0, y + 3.82, 6.0), Color(0.86, 0.92, 0.96), 1.25, false, false)
	_add_tube_light(Vector3(11.0, y + 3.82, -6.2), Color(0.90, 0.86, 0.76), 1.0, false, true)
	_add_tube_light(Vector3(11.0, y + 3.82, 6.0), Color(0.75, 0.88, 0.92), 1.1, true, false)

	_add_ceiling_fan(Vector3(-11.0, y + 3.7, 6.0))
	_add_ceiling_fan(Vector3(-11.0, y + 3.7, -6.0))
	_add_ceiling_fan(Vector3(11.0, y + 3.7, -6.0))

func _build_first_floor() -> void:
	var y := FLOOR_H
	# Slab pieces leaving stairwell cutout over lower ramp (X: -5.6..+5.6, Z: +2.2..+5.6)
	_add_box_solid(Vector3(0, y - 0.12, -3.9), Vector3(32.4, 0.24, 12.6), TextureLibrary.mat_terrazzo, true) # North + Corridor
	_add_box_solid(Vector3(-11.0, y - 0.12, 6.1), Vector3(10.4, 0.24, 7.8), TextureLibrary.mat_terrazzo, true) # Library
	_add_box_solid(Vector3(11.0, y - 0.12, 6.1), Vector3(10.4, 0.24, 7.8), TextureLibrary.mat_terrazzo, true) # Staff Room
	_add_box_solid(Vector3(0, y - 0.12, 7.8), Vector3(11.6, 0.24, 4.4), TextureLibrary.mat_terrazzo, true) # South stair landing

	# Perimeter walls
	_add_wall_segment(Vector3(0, y, -10.0), 32.2, true, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(0, y, 10.0), 32.2, true, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(-16.0, y, 0), 20.2, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(16.0, y, 0), 20.2, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)

	# North & South corridor walls
	_add_wall_with_door(Vector3(-11.0, y, -2.2), 10.0, true, 0.0)
	_add_wall_with_door(Vector3(11.0, y, -2.2), 10.0, true, 0.0)
	_add_wall_with_door(Vector3(-11.0, y, 2.2), 10.0, true, 0.0)
	_add_wall_with_door(Vector3(11.0, y, 2.2), 10.0, true, 0.0)

	_add_wall_segment(Vector3(-6.0, y, -6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(6.0, y, -6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(-6.0, y, 6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(6.0, y, 6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)

	_add_door("door_science", "Science Laboratory", Vector3(-11.0, y, -2.2), 0.0, "science_key")
	_add_door("door_maths", "Maths Department", Vector3(11.0, y, -2.2), 0.0, "maths_key")
	_add_door("door_library", "Library", Vector3(-11.0, y, 2.2), 180.0, "")
	_add_door("door_staff", "Staff Room", Vector3(11.0, y, 2.2), 180.0, "staff_key")

	_add_sign("SCIENCE LABORATORY", Vector3(-11.0, y + 2.8, -2.0))
	_add_sign("MATHS DEPARTMENT", Vector3(11.0, y + 2.8, -2.0))
	_add_sign("LIBRARY", Vector3(-11.0, y + 2.8, 2.0), 180.0)
	_add_sign("STAFF ROOM", Vector3(11.0, y + 2.8, 2.0), 180.0)

	# Staff Room (1F South East)
	_add_desk_simple(Vector3(10.8, y, 6.2), Vector3(3.4, 0.85, 1.3))
	_add_drawer("drawer_staff_maths", "Staff Desk Drawer", Vector3(10.0, y + 0.72, 5.4), "maths_key", "pickup_maths_key")
	_add_pickup("pickup_fuse_a", "fuse_a", Vector3(12.2, y + 0.96, 6.2))
	_add_hiding_spot("almirah_staff", "Staff Room Almirah", Vector3(14.8, y, 8.6), -90.0, "almirah")

	# Maths Department (1F North East) — holds THE MISSING LAB MANUAL!
	_add_desk_simple(Vector3(11.0, y, -6.6), Vector3(2.8, 0.85, 1.2))
	_add_pickup("pickup_maths_manual", "maths_manual", Vector3(10.5, y + 0.96, -6.6))
	_add_pickup("pickup_science_key", "science_key", Vector3(11.6, y + 0.96, -6.6))
	_add_pickup("pickup_computer_key", "computer_key", Vector3(12.1, y + 0.96, -6.4))
	_add_hiding_spot("almirah_maths", "Maths Record Cupboard", Vector3(14.8, y, -8.4), -90.0, "almirah")
	_add_box_visual(Vector3(11.0, y + 2.0, -9.82), Vector3(4.2, 1.4, 0.08), TextureLibrary.mat_chalkboard)

	# Science Lab (1F North West)
	_add_desk_simple(Vector3(-12.2, y, -5.8), Vector3(2.4, 0.9, 1.0))
	_add_desk_simple(Vector3(-9.0, y, -5.8), Vector3(2.4, 0.9, 1.0))
	_add_drawer("drawer_science_fuse", "Lab Instrument Drawer", Vector3(-12.2, y + 0.75, -5.2), "fuse_b", "pickup_fuse_b")
	_add_pickup("pickup_screwdriver", "screwdriver", Vector3(-9.0, y + 1.0, -5.8))
	_add_pickup("pickup_battery_sci", "battery", Vector3(-12.5, y + 1.0, -6.0))
	_add_hiding_spot("cabinet_science", "Lab Storage Cabinet", Vector3(-14.8, y, -8.4), 90.0, "cabinet")

	# Library (1F South West)
	for i in 3:
		_add_box_solid(Vector3(-14.0 + float(i) * 2.8, y + 1.15, 6.2), Vector3(0.55, 2.3, 4.4), TextureLibrary.mat_dark_wood, false)
	_add_drawer("drawer_library_prin", "Library Register Drawer", Vector3(-8.2, y + 0.78, 4.2), "principal_key", "pickup_principal_key")
	_add_clue("clue_service_code", "Maintenance Slip (Back Gate)", "SERVICE CORRIDOR LOCKER CODE: " + GameManager.service_locker_code + "\nUse the Bolt Cutters inside with the Iron Crowbar from the 2nd Floor Storage Room to snap the Back Service Gate chain.", Vector3(-10.0, y + 0.85, 8.2))
	_add_desk_simple(Vector3(-10.0, y, 8.2), Vector3(1.8, 0.8, 0.9))
	_add_hiding_spot("desk_library", "Under Reading Table", Vector3(-10.0, y, 8.2), 180.0, "desk")
	_add_hiding_spot("locker_1f_corridor", "1F Corridor Locker", Vector3(-2.5, y, -1.75), 0.0, "locker")

	# Tube lights & fans
	_add_tube_light(Vector3(-10.0, y + 3.82, 0.0), Color(0.80, 0.88, 1.0), 1.3, true, false)
	_add_tube_light(Vector3(0.0, y + 3.82, 0.0), Color(0.82, 0.90, 1.0), 1.35, false, true)
	_add_tube_light(Vector3(10.0, y + 3.82, 0.0), Color(0.80, 0.88, 1.0), 1.25, true, false)
	_add_tube_light(Vector3(-11.0, y + 3.82, -6.2), Color(0.74, 0.90, 0.88), 1.2, false, false)
	_add_tube_light(Vector3(11.0, y + 3.82, -6.2), Color(0.90, 0.88, 0.78), 1.25, false, false)
	_add_tube_light(Vector3(11.0, y + 3.82, 6.2), Color(0.90, 0.86, 0.75), 1.2, false, false)
	_add_tube_light(Vector3(-11.0, y + 3.82, 6.2), Color(0.88, 0.84, 0.70), 1.15, true, false)

	_add_ceiling_fan(Vector3(11.0, y + 3.7, -6.0))
	_add_ceiling_fan(Vector3(11.0, y + 3.7, 6.0))

func _build_second_floor() -> void:
	var y := FLOOR_H * 2.0
	# Slab pieces leaving cutout over upper ramp (X: -5.6..+5.6, Z: +5.6..+9.5)
	_add_box_solid(Vector3(0, y - 0.12, -2.2), Vector3(32.4, 0.24, 16.0), TextureLibrary.mat_terrazzo, true)
	_add_box_solid(Vector3(-11.0, y - 0.12, 7.8), Vector3(10.4, 0.24, 4.4), TextureLibrary.mat_terrazzo, true)
	_add_box_solid(Vector3(11.0, y - 0.12, 7.8), Vector3(10.4, 0.24, 4.4), TextureLibrary.mat_terrazzo, true)

	_add_wall_segment(Vector3(0, y, -10.0), 32.2, true, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(0, y, 10.0), 32.2, true, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(-16.0, y, 0), 20.2, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(16.0, y, 0), 20.2, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)

	_add_wall_with_door(Vector3(-11.0, y, -2.2), 10.0, true, 0.0)
	_add_wall_with_door(Vector3(11.0, y, -2.2), 10.0, true, 0.0)
	_add_wall_with_door(Vector3(-11.0, y, 2.2), 10.0, true, 0.0)
	_add_wall_with_door(Vector3(11.0, y, 2.2), 10.0, true, 0.0)

	_add_wall_segment(Vector3(-6.0, y, -6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(6.0, y, -6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(-6.0, y, 6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	_add_wall_segment(Vector3(6.0, y, 6.1), 7.8, false, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)

	_add_door("door_computer", "Computer Laboratory", Vector3(-11.0, y, -2.2), 0.0, "computer_key")
	_add_door("door_storage", "Electrical & Storage Room", Vector3(11.0, y, -2.2), 0.0, "")
	_add_door("door_11a", "Class 11-A", Vector3(-11.0, y, 2.2), 180.0, "")
	_add_door("door_11b", "Class 11-B", Vector3(11.0, y, 2.2), 180.0, "")

	_add_sign("COMPUTER LABORATORY", Vector3(-11.0, y + 2.8, -2.0))
	_add_sign("ELECTRICAL / STORAGE", Vector3(11.0, y + 2.8, -2.0))
	_add_sign("CLASS 11-A", Vector3(-11.0, y + 2.8, 2.0), 180.0)
	_add_sign("CLASS 11-B", Vector3(11.0, y + 2.8, 2.0), 180.0)

	# Computer Lab (2F North West) — monitor reveals Main Gate Code when power is restored!
	for i in 3:
		_add_desk_simple(Vector3(-13.8 + float(i) * 2.6, y, -6.8), Vector3(1.8, 0.8, 0.85))
		_add_box_visual(Vector3(-13.8 + float(i) * 2.6, y + 1.15, -7.0), Vector3(0.65, 0.45, 0.08), TextureLibrary.mat_metal_dark)

	var screen := _add_box_visual(Vector3(-11.2, y + 1.25, -6.92), Vector3(0.75, 0.48, 0.06), TextureLibrary.mat_screen_off)
	var screen_lbl := Label3D.new()
	screen_lbl.text = "NO POWER\nCHECK 2F BREAKER"
	screen_lbl.position = Vector3(-11.2, y + 1.25, -6.86)
	screen_lbl.font_size = 18
	screen_lbl.pixel_size = 0.004
	screen_lbl.modulate = Color(0.5, 0.5, 0.5)
	props_root.add_child(screen_lbl)
	puzzle_manager.computer_screen_mesh = screen
	puzzle_manager.computer_screen_label = screen_lbl

	_add_hiding_spot("cabinet_comp", "Server Cabinet", Vector3(-14.9, y, -8.5), 90.0, "cabinet")

	# Electrical / Storage Room (2F North East) — Main Breaker Panel + Crowbar
	var breaker := BREAKER_SCENE.instantiate()
	breaker.position = Vector3(11.0, y + 1.35, -9.65)
	interactables_root.add_child(breaker)
	_add_pickup("pickup_crowbar", "crowbar", Vector3(8.2, y + 0.9, -7.6))
	_add_pickup("pickup_tiffin_stor", "steel_tiffin", Vector3(13.6, y + 0.9, -5.8))
	_add_desk_simple(Vector3(8.2, y, -7.6), Vector3(1.4, 0.8, 0.8))
	_add_hiding_spot("cabinet_storage", "Storage Steel Cupboard", Vector3(14.8, y, -8.4), -90.0, "almirah")

	# Class 11-A & 11-B
	_furnish_classroom(Vector3(-11.0, y, 6.0), false)
	_furnish_classroom(Vector3(11.0, y, 6.0), false)
	_add_pickup("pickup_battery_11b", "battery", Vector3(12.2, y + 0.85, 7.6))
	_add_hiding_spot("almirah_11a", "Class 11-A Almirah", Vector3(-14.8, y, 8.5), 90.0, "almirah")
	_add_hiding_spot("almirah_11b", "Class 11-B Almirah", Vector3(14.8, y, 8.5), -90.0, "almirah")

	_add_tube_light(Vector3(-10.0, y + 3.82, 0.0), Color(0.80, 0.89, 1.0), 1.3, true, false)
	_add_tube_light(Vector3(0.0, y + 3.82, 0.0), Color(0.82, 0.90, 1.0), 1.35, false, true)
	_add_tube_light(Vector3(10.0, y + 3.82, 0.0), Color(0.80, 0.88, 1.0), 1.25, true, false)
	_add_tube_light(Vector3(-11.0, y + 3.82, -6.2), Color(0.68, 0.92, 0.82), 1.35, false, true)
	_add_tube_light(Vector3(11.0, y + 3.82, -6.2), Color(0.92, 0.84, 0.68), 1.2, true, false)
	_add_tube_light(Vector3(-11.0, y + 3.82, 6.0), Color(0.84, 0.90, 0.96), 1.1, false, false)
	_add_tube_light(Vector3(11.0, y + 3.82, 6.0), Color(0.84, 0.90, 0.96), 1.1, false, false)

	_add_ceiling_fan(Vector3(-11.0, y + 3.7, 6.0))
	_add_ceiling_fan(Vector3(11.0, y + 3.7, 6.0))

func _build_staircase_ramps() -> void:
	# Smooth walkable ramp: Ground Floor (y=0, X=-4.5, Z=3.9) -> First Floor (y=4.2, X=+4.5, Z=3.9)
	_add_ramp(Vector3(-4.5, 0.0, 3.9), Vector3(4.5, FLOOR_H, 3.9), 2.6)
	# Smooth walkable ramp: First Floor (y=4.2, X=+4.5, Z=7.4) -> Second Floor (y=8.4, X=-4.5, Z=7.4)
	_add_ramp(Vector3(4.5, FLOOR_H, 7.4), Vector3(-4.5, FLOOR_H * 2.0, 7.4), 2.6)

	# Guardrails along stair openings
	_add_box_solid(Vector3(0, FLOOR_H + 0.55, 5.65), Vector3(11.0, 1.1, 0.14), TextureLibrary.mat_metal_dark, false)
	_add_box_solid(Vector3(0, FLOOR_H * 2.0 + 0.55, 5.65), Vector3(11.0, 1.1, 0.14), TextureLibrary.mat_metal_dark, false)

func _build_roof_slab() -> void:
	_add_box_solid(Vector3(0, FLOOR_H * 3.0 - 0.12, 0), Vector3(32.6, 0.24, 20.6), TextureLibrary.mat_ceiling, false)

func _build_patrol_routes() -> void:
	# Interconnected multi-floor patrol route covering all 3 floors
	patrol_points = [
		Vector3(-9.0, 0.1, 0.0),
		Vector3(0.0, 0.1, 0.0),
		Vector3(10.0, 0.1, 0.0),
		Vector3(0.0, 0.1, -5.2),
		Vector3(-10.0, 0.1, -5.0),
		Vector3(0.0, 0.1, 0.0),
		Vector3(-4.8, 0.1, 3.9),
		Vector3(5.0, FLOOR_H + 0.1, 3.9),
		Vector3(9.0, FLOOR_H + 0.1, 0.0),
		Vector3(-9.0, FLOOR_H + 0.1, 0.0),
		Vector3(-10.0, FLOOR_H + 0.1, 5.2),
		Vector3(5.0, FLOOR_H + 0.1, 7.4),
		Vector3(-5.0, FLOOR_H * 2.0 + 0.1, 7.4),
		Vector3(-10.0, FLOOR_H * 2.0 + 0.1, 0.0),
		Vector3(10.0, FLOOR_H * 2.0 + 0.1, 0.0),
		Vector3(10.5, FLOOR_H * 2.0 + 0.1, -5.2),
		Vector3(0.0, FLOOR_H * 2.0 + 0.1, 0.0),
		Vector3(-5.0, FLOOR_H * 2.0 + 0.1, 7.4),
		Vector3(5.0, FLOOR_H + 0.1, 7.4),
		Vector3(5.0, FLOOR_H + 0.1, 3.9),
		Vector3(-4.8, 0.1, 3.9),
	]

func _bake_navigation() -> void:
	var nav_mesh := NavigationMesh.new()
	nav_mesh.agent_height = 1.85
	nav_mesh.agent_radius = 0.42
	nav_mesh.agent_max_climb = 0.42
	nav_mesh.agent_max_slope = 45.0
	nav_mesh.cell_size = 0.3
	nav_mesh.cell_height = 0.25
	nav_mesh.geometry_source_geometry_mode = NavigationMesh.SOURCE_GEOMETRY_GROUPS_EXPLICIT
	nav_mesh.geometry_source_group_name = &"nav_source"
	nav_region.navigation_mesh = nav_mesh
	nav_region.bake_navigation_mesh(false)

func _furnish_classroom(center: Vector3, is_start_room: bool) -> void:
	# Green chalkboard + wooden teacher podium
	_add_box_visual(Vector3(center.x, center.y + 1.85, center.z - 3.62 if center.z < 0 else center.z + 3.62), Vector3(4.2, 1.35, 0.08), TextureLibrary.mat_chalkboard)
	_add_desk_simple(Vector3(center.x, center.y, center.z - 2.3 if center.z < 0 else center.z + 2.3), Vector3(1.7, 0.82, 0.78))
	# Two columns of classic wooden Indian dual benches
	for r in 2:
		for c in 2:
			var bx := center.x - 1.9 + float(c) * 3.8
			var bz := center.z - 0.6 + float(r) * 1.9
			if is_start_room and r == 0 and c == 0:
				continue
			_add_bench(Vector3(bx, center.y, bz))
	# Green school dustbin in corner
	_add_box_visual(Vector3(center.x + 4.1, center.y + 0.32, center.z + 2.6 if center.z > 0 else center.z - 2.6), Vector3(0.42, 0.64, 0.42), TextureLibrary.mat_wall_dado)

func _add_bench(pos: Vector3) -> void:
	_add_box_solid(pos + Vector3(0, 0.72, 0), Vector3(1.5, 0.07, 0.45), TextureLibrary.mat_teak, false)
	_add_box_solid(pos + Vector3(0, 0.44, 0.42), Vector3(1.5, 0.07, 0.32), TextureLibrary.mat_teak, false)
	_add_box_visual(pos + Vector3(-0.62, 0.36, 0), Vector3(0.08, 0.72, 0.65), TextureLibrary.mat_metal_dark)
	_add_box_visual(pos + Vector3(0.62, 0.36, 0), Vector3(0.08, 0.72, 0.65), TextureLibrary.mat_metal_dark)
	# Exercise book & canvas school bag props
	_add_box_visual(pos + Vector3(-0.28, 0.79, 0.0), Vector3(0.26, 0.04, 0.34), TextureLibrary.mat_book_blue)
	_add_box_visual(pos + Vector3(0.42, 0.22, 0.44), Vector3(0.32, 0.42, 0.16), TextureLibrary.mat_bag_canvas)

func _add_desk_simple(pos: Vector3, size: Vector3) -> void:
	_add_box_solid(pos + Vector3(0, size.y * 0.5, 0), size, TextureLibrary.mat_teak, false)

func _add_noticeboard(pos: Vector3, rot_y_deg: float) -> void:
	var m := _add_box_visual(pos, Vector3(2.2, 1.35, 0.08), TextureLibrary.mat_noticeboard)
	m.rotation_degrees.y = rot_y_deg

func _add_sign(label_text: String, pos: Vector3, rot_y_deg: float = 0.0) -> void:
	var plate := _add_box_visual(pos, Vector3(2.8, 0.42, 0.06), TextureLibrary.mat_metal_dark)
	plate.rotation_degrees.y = rot_y_deg
	var lbl := Label3D.new()
	lbl.text = label_text
	lbl.position = pos + Vector3(0, 0, 0.05 if rot_y_deg == 0.0 else (-0.05 if absf(rot_y_deg) > 120.0 else 0.0))
	if absf(rot_y_deg - 90.0) < 5.0:
		lbl.position = pos + Vector3(0.05, 0, 0)
	elif absf(rot_y_deg + 90.0) < 5.0:
		lbl.position = pos + Vector3(-0.05, 0, 0)
	lbl.rotation_degrees.y = rot_y_deg
	lbl.font_size = 24
	lbl.pixel_size = 0.0055
	lbl.modulate = Color(0.95, 0.90, 0.72)
	props_root.add_child(lbl)

func _add_gate_bars(pos: Vector3, width: float, along_x: bool) -> void:
	var count := int(width / 0.36)
	for i in count:
		var off := -width * 0.5 + float(i) * 0.36 + 0.18
		var bar_pos := pos + (Vector3(off, 1.5, 0) if along_x else Vector3(0, 1.5, off))
		_add_box_solid(bar_pos, Vector3(0.06, 3.0, 0.06), TextureLibrary.mat_rust_iron, false)
	var rail_size := Vector3(width, 0.1, 0.1) if along_x else Vector3(0.1, 0.1, width)
	_add_box_visual(pos + Vector3(0, 2.95, 0), rail_size, TextureLibrary.mat_rust_iron)
	_add_box_visual(pos + Vector3(0, 1.15, 0), rail_size, TextureLibrary.mat_rust_iron)

func _add_tube_light(pos: Vector3, col: Color, energy: float, flickers: bool, power_dependent: bool) -> void:
	var housing := _add_box_visual(pos, Vector3(1.25, 0.06, 0.14), TextureLibrary.mat_tube_off if power_dependent else TextureLibrary.mat_tube_on)
	var light := OmniLight3D.new()
	light.position = pos - Vector3(0, 0.25, 0)
	light.light_color = col
	light.light_energy = energy
	light.omni_range = 10.5
	light.shadow_enabled = false # Kept shadow-free on tube lights for smooth 8GB laptop & mobile FPS!
	props_root.add_child(light)
	if power_dependent:
		puzzle_manager.powered_lights.append(light)
		puzzle_manager.powered_tube_meshes.append(housing)
	if flickers:
		puzzle_manager.flicker_lights.append({"light": light, "energy": energy, "phase": randf() * 20.0})

func _add_ceiling_fan(pos: Vector3) -> void:
	var hub := Node3D.new()
	hub.position = pos
	var rod := MeshInstance3D.new()
	var rod_m := BoxMesh.new()
	rod_m.size = Vector3(0.06, 0.35, 0.06)
	rod.mesh = rod_m
	rod.position.y = 0.16
	rod.material_override = TextureLibrary.mat_metal_dark
	hub.add_child(rod)
	for i in 3:
		var blade := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(1.1, 0.02, 0.14)
		blade.mesh = bm
		blade.material_override = TextureLibrary.mat_metal_dark
		var pivot := Node3D.new()
		pivot.rotation_degrees.y = float(i) * 120.0
		blade.position.x = 0.55
		pivot.add_child(blade)
		hub.add_child(pivot)
	props_root.add_child(hub)
	puzzle_manager.ceiling_fans.append(hub)

func _add_door(door_id: String, title: String, pos: Vector3, rot_y_deg: float, req_key: String) -> void:
	var d := DOOR_SCENE.instantiate()
	d.position = pos
	d.rotation_degrees.y = rot_y_deg
	d.set("door_id", door_id)
	d.set("door_title", title)
	d.set("required_key_id", req_key)
	interactables_root.add_child(d)

func _add_pickup(pickup_id: String, item_id: String, pos: Vector3) -> void:
	var p := PICKUP_SCENE.instantiate()
	p.position = pos
	p.set("pickup_id", pickup_id)
	p.set("item_id", item_id)
	interactables_root.add_child(p)

func _add_clue(clue_id: String, title: String, body: String, pos: Vector3) -> void:
	var p := PICKUP_SCENE.instantiate()
	p.position = pos
	p.set("pickup_id", clue_id)
	p.set("is_clue_note", true)
	p.set("note_title", title)
	p.set("note_body", body)
	interactables_root.add_child(p)

func _add_hiding_spot(spot_id: String, label: String, pos: Vector3, rot_y_deg: float, kind: String) -> void:
	var h := HIDING_SCENE.instantiate()
	h.name = spot_id
	h.position = pos
	h.rotation_degrees.y = rot_y_deg
	h.set("spot_name", label)
	if kind == "almirah" or kind == "cabinet":
		_add_box_visual(pos + Vector3(0, 1.02, 0), Vector3(1.15, 2.04, 0.72), TextureLibrary.mat_metal_almirah)
	elif kind == "locker":
		_add_box_visual(pos + Vector3(0, 0.96, 0), Vector3(0.85, 1.92, 0.62), TextureLibrary.mat_metal_dark)
	interactables_root.add_child(h)
	hiding_spots.append(h)

func _add_drawer(drawer_id: String, label: String, pos: Vector3, item_id: String, pickup_id: String) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 8 # Interactables
	body.position = pos
	var script := load("res://scripts/interaction/drawer_container.gd")
	body.set_script(script)
	body.set("container_name", label)
	body.set("contained_item_id", item_id)
	body.set("contained_pickup_id", pickup_id)
	var col := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = Vector3(0.95, 0.48, 0.55)
	col.shape = s
	body.add_child(col)
	var m := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.9, 0.28, 0.45)
	m.mesh = bm
	m.material_override = TextureLibrary.mat_dark_wood
	body.add_child(m)
	body.name = drawer_id
	interactables_root.add_child(body)

func _add_keypad(panel_id: String, title: String, mode: String, pos: Vector3, rot_y_deg: float) -> void:
	var k := KEYPAD_SCENE.instantiate()
	k.position = pos
	k.rotation_degrees.y = rot_y_deg
	k.set("panel_id", panel_id)
	k.set("panel_title", title)
	k.set("mode", mode)
	interactables_root.add_child(k)

func _add_escape_trigger(route: String, pos: Vector3) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 8
	body.position = pos
	body.set_script(load("res://scripts/interaction/escape_trigger.gd"))
	body.set("route", route)
	var col := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = Vector3(2.4, 2.2, 0.7) if route == "main_gate" else Vector3(0.7, 2.2, 2.2)
	col.shape = s
	body.add_child(col)
	interactables_root.add_child(body)

func _add_submission_box(pos: Vector3) -> void:
	var body := StaticBody3D.new()
	body.collision_layer = 8
	body.position = pos + Vector3(0, 0.65, 0)
	body.set_script(load("res://scripts/interaction/submission_box.gd"))
	var col := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = Vector3(0.75, 1.3, 0.75)
	col.shape = s
	body.add_child(col)
	var m := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(0.68, 1.22, 0.62)
	m.mesh = bm
	m.material_override = TextureLibrary.mat_book_red
	body.add_child(m)
	var lbl := Label3D.new()
	lbl.text = "SUBMIT\nLAB MANUAL"
	lbl.position = Vector3(0, 0.92, 0)
	lbl.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y
	lbl.font_size = 20
	lbl.pixel_size = 0.0045
	lbl.modulate = Color(0.95, 0.88, 0.70)
	body.add_child(lbl)
	interactables_root.add_child(body)

func _add_wall_segment(center_floor: Vector3, length: float, along_x: bool, upper_mat: Material, dado_mat: Material) -> void:
	var dado_h := 1.28
	var upper_h := WALL_H - dado_h
	var dado_size := Vector3(length, dado_h, WALL_T) if along_x else Vector3(WALL_T, dado_h, length)
	var upper_size := Vector3(length, upper_h, WALL_T) if along_x else Vector3(WALL_T, upper_h, length)
	_add_box_solid(center_floor + Vector3(0, dado_h * 0.5, 0), dado_size, dado_mat, true)
	_add_box_solid(center_floor + Vector3(0, dado_h + upper_h * 0.5, 0), upper_size, upper_mat, false)

func _add_wall_with_door(center_floor: Vector3, total_len: float, along_x: bool, door_offset: float) -> void:
	var left_len := (total_len * 0.5 + door_offset) - DOOR_W * 0.5
	var right_len := (total_len * 0.5 - door_offset) - DOOR_W * 0.5
	if left_len > 0.1:
		var lp := center_floor - Vector3(total_len * 0.5 - left_len * 0.5, 0, 0)
		_add_wall_segment(lp, left_len, along_x, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	if right_len > 0.1:
		var rp := center_floor + Vector3(total_len * 0.5 - right_len * 0.5, 0, 0)
		_add_wall_segment(rp, right_len, along_x, TextureLibrary.mat_wall_upper, TextureLibrary.mat_wall_dado)
	# Lintel above doorway
	var lintel_h := WALL_H - DOOR_H
	_add_box_solid(center_floor + Vector3(door_offset, DOOR_H + lintel_h * 0.5, 0), Vector3(DOOR_W, lintel_h, WALL_T), TextureLibrary.mat_wall_upper, false)

func _add_ramp(start_pt: Vector3, end_pt: Vector3, width: float) -> void:
	var delta := end_pt - start_pt
	var len := delta.length()
	var mid := (start_pt + end_pt) * 0.5
	var pitch := atan2(delta.y, absf(delta.x))
	var sign_x := 1.0 if delta.x >= 0.0 else -1.0

	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.position = mid - Vector3(0, 0.1, 0)
	body.rotation.z = pitch * sign_x
	body.add_to_group("nav_source")
	var col := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = Vector3(len, 0.22, width)
	col.shape = s
	body.add_child(col)
	var mesh := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = Vector3(len, 0.22, width)
	mesh.mesh = bm
	mesh.material_override = TextureLibrary.mat_concrete
	body.add_child(mesh)
	geometry_root.add_child(body)

func _add_box_solid(pos: Vector3, size: Vector3, mat: Material, is_nav_source: bool) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.collision_layer = 1
	body.position = pos
	if is_nav_source:
		body.add_to_group("nav_source")
	var col := CollisionShape3D.new()
	var s := BoxShape3D.new()
	s.size = size
	col.shape = s
	body.add_child(col)
	var mesh := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mesh.mesh = bm
	mesh.material_override = mat
	body.add_child(mesh)
	geometry_root.add_child(body)
	return body

func _add_box_visual(pos: Vector3, size: Vector3, mat: Material) -> MeshInstance3D:
	var mesh := MeshInstance3D.new()
	var bm := BoxMesh.new()
	bm.size = size
	mesh.mesh = bm
	mesh.position = pos
	mesh.material_override = mat
	props_root.add_child(mesh)
	return mesh
