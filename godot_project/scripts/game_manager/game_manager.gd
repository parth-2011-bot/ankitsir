extends Node

## Master game state controller: 5-day survival loop, puzzle flags, codes, endings, and save/continue.

signal state_changed()
signal day_started(day: int, message: String)
signal toast_message(text: String)
signal game_over(reason: String)
signal game_escaped(ending_type: String, days_used: int)
signal power_restored_changed(restored: bool)
signal manual_submitted_changed(submitted: bool)

const SAVE_PATH := "user://save_game.json"
const MAX_DAYS := 5

var current_day: int = 1
var is_running: bool = false
var is_paused: bool = false

# Puzzle progression flags
var main_gate_code: String = "4729"
var service_locker_code: String = "815"
var fuses_installed: int = 0
var power_restored: bool = false
var manual_submitted: bool = false
var gate_keypad_unlocked: bool = false
var gate_padlock_unlocked: bool = false
var unlocked_doors: Array[String] = []
var collected_pickups: Array[String] = []
var read_clues: Array[String] = []
var dropped_world_items: Array[Dictionary] = []

var last_ending: String = ""
var last_game_over_reason: String = ""

func start_new_game() -> void:
	var rng := RandomNumberGenerator.new()
	rng.randomize()
	main_gate_code = "%04d" % rng.randi_range(1200, 9876)
	service_locker_code = "%03d" % rng.randi_range(114, 968)

	current_day = 1
	is_running = true
	is_paused = false
	fuses_installed = 0
	power_restored = false
	manual_submitted = false
	gate_keypad_unlocked = false
	gate_padlock_unlocked = false
	unlocked_doors.clear()
	collected_pickups.clear()
	read_clues.clear()
	dropped_world_items.clear()
	last_ending = ""
	last_game_over_reason = ""
	InventoryManager.clear()
	save_game()
	get_tree().change_scene_to_file("res://scenes/main/game_world.tscn")

func has_save_file() -> bool:
	return FileAccess.file_exists(SAVE_PATH)

func continue_game() -> void:
	if not load_game():
		start_new_game()
		return
	is_running = true
	is_paused = false
	get_tree().change_scene_to_file("res://scenes/main/game_world.tscn")

func get_day_briefing(day: int) -> String:
	match day:
		1:
			return "You are locked inside Class 10-B. Find the Maths Lab Manual and unlock a way out."
		2:
			return "You wake up sore in Class 10-B. The teacher is patrolling more aggressively now."
		3:
			return "Footsteps echo across every floor. Hide inside cupboards and lockers when heard."
		4:
			return "Only two chances remain. Power, codes, and distraction tiffins matter now."
		5:
			return "Final day. If the teacher catches you again, you will not leave this school."
		_:
			return "Escape before being caught."

func get_day_ai_multiplier() -> float:
	# Smooth escalation across Days 1-5 without becoming unfair.
	return 0.88 + float(current_day - 1) * 0.085

func register_player_caught() -> void:
	if not is_running:
		return
	if current_day >= MAX_DAYS:
		is_running = false
		last_game_over_reason = "Caught on Day 5. The school gates stay locked for good."
		delete_save()
		game_over.emit(last_game_over_reason)
		return
	current_day += 1
	save_game()
	day_started.emit(current_day, get_day_briefing(current_day))
	state_changed.emit()

func restore_power() -> void:
	if power_restored:
		return
	power_restored = true
	power_restored_changed.emit(true)
	toast_message.emit("Electricity restored! The Computer Lab monitor is now online.")
	SoundBus.emit_noise(Vector3(11.0, 8.8, -5.0), 22.0, "breaker_power")
	save_game()
	state_changed.emit()

func install_fuse() -> bool:
	if power_restored:
		return false
	if InventoryManager.has_item("fuse_a"):
		InventoryManager.remove_item("fuse_a")
		fuses_installed += 1
		toast_message.emit("Installed 15A Ceramic Fuse (%d/2)." % fuses_installed)
	elif InventoryManager.has_item("fuse_b"):
		InventoryManager.remove_item("fuse_b")
		fuses_installed += 1
		toast_message.emit("Installed 30A Ceramic Fuse (%d/2)." % fuses_installed)
	else:
		toast_message.emit("You need 2 ceramic fuses (Staff Room & Science Lab).")
		return false
	if fuses_installed >= 2:
		restore_power()
	else:
		save_game()
		state_changed.emit()
	return true

func submit_maths_manual() -> bool:
	if manual_submitted:
		toast_message.emit("Maths Lab Manual already stamped and submitted.")
		return true
	if not InventoryManager.has_item("maths_manual"):
		toast_message.emit("Missing Maths Lab Manual! Check the 1st Floor Maths Department.")
		return false
	InventoryManager.remove_item("maths_manual")
	manual_submitted = true
	manual_submitted_changed.emit(true)
	toast_message.emit("Maths Lab Manual submitted! Now unlock the Main Gate.")
	save_game()
	state_changed.emit()
	return true

func trigger_escape(ending_type: String) -> void:
	if not is_running:
		return
	is_running = false
	last_ending = ending_type
	delete_save()
	game_escaped.emit(ending_type, current_day)

func mark_door_unlocked(door_id: String) -> void:
	if not unlocked_doors.has(door_id):
		unlocked_doors.append(door_id)
		save_game()

func mark_pickup_collected(pickup_id: String) -> void:
	if not collected_pickups.has(pickup_id):
		collected_pickups.append(pickup_id)
		save_game()

func mark_clue_read(clue_id: String) -> void:
	if not read_clues.has(clue_id):
		read_clues.append(clue_id)
		save_game()

func get_objective_summary() -> String:
	if not InventoryManager.has_item("maths_manual") and not manual_submitted:
		if not unlocked_doors.has("door_staff"):
			return "Find Staff Room Key at Reception and unlock the Staff Room (1st Floor)."
		if not unlocked_doors.has("door_maths"):
			return "Find the Maths Dept. Key inside the Staff Room (1st Floor)."
		return "Recover your Maths Lab Manual inside the Maths Department."
	if not power_restored:
		if fuses_installed < 2:
			return "Collect 2 ceramic fuses (Staff Room & Science Lab) for the 2nd Floor Breaker."
		return "Restore electricity at the 2nd Floor Storage Room Breaker Panel."
	if not gate_keypad_unlocked:
		return "Check the powered Computer Lab (2nd Floor) for the Main Gate code."
	if not manual_submitted:
		return "Submit your Maths Lab Manual at the Reception Drop Box."
	if not gate_padlock_unlocked:
		return "Unlock the Principal's Office (key in Library) for the Main Gate Padlock Key."
	return "Escape through the Main Gate!"

func save_game() -> void:
	var data := {
		"current_day": current_day,
		"main_gate_code": main_gate_code,
		"service_locker_code": service_locker_code,
		"fuses_installed": fuses_installed,
		"power_restored": power_restored,
		"manual_submitted": manual_submitted,
		"gate_keypad_unlocked": gate_keypad_unlocked,
		"gate_padlock_unlocked": gate_padlock_unlocked,
		"unlocked_doors": unlocked_doors,
		"collected_pickups": collected_pickups,
		"read_clues": read_clues,
		"inventory": InventoryManager.serialize(),
	}
	var file := FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if file != null:
		file.store_string(JSON.stringify(data))

func load_game() -> bool:
	if not FileAccess.file_exists(SAVE_PATH):
		return false
	var file := FileAccess.open(SAVE_PATH, FileAccess.READ)
	if file == null:
		return false
	var parsed = JSON.parse_string(file.get_as_text())
	if not (parsed is Dictionary):
		return false
	current_day = clampi(int(parsed.get("current_day", 1)), 1, MAX_DAYS)
	main_gate_code = str(parsed.get("main_gate_code", "4729"))
	service_locker_code = str(parsed.get("service_locker_code", "815"))
	fuses_installed = int(parsed.get("fuses_installed", 0))
	power_restored = bool(parsed.get("power_restored", false))
	manual_submitted = bool(parsed.get("manual_submitted", false))
	gate_keypad_unlocked = bool(parsed.get("gate_keypad_unlocked", false))
	gate_padlock_unlocked = bool(parsed.get("gate_padlock_unlocked", false))

	unlocked_doors.clear()
	for d in parsed.get("unlocked_doors", []):
		unlocked_doors.append(str(d))
	collected_pickups.clear()
	for p in parsed.get("collected_pickups", []):
		collected_pickups.append(str(p))
	read_clues.clear()
	for c in parsed.get("read_clues", []):
		read_clues.append(str(c))
	InventoryManager.deserialize(parsed.get("inventory", []))
	return true

func delete_save() -> void:
	if FileAccess.file_exists(SAVE_PATH):
		DirAccess.remove_absolute(SAVE_PATH)

func show_toast(msg: String) -> void:
	toast_message.emit(msg)
