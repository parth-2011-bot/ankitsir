extends Node3D

## Orchestrates the playable school world: lighting atmosphere, audio crossfading, player spawn,
## teacher AI patrol, day transitions, pause/settings/inventory/ending UI, and dropped items.

const PLAYER_START := Vector3(-12.2, 0.12, 5.2)
const TEACHER_START := Vector3(9.5, 0.12, 0.0)
const PICKUP_SCENE := preload("res://scenes/objects/pickup_item.tscn")

@onready var world_env: WorldEnvironment = $WorldEnvironment
@onready var school_builder: SchoolBuilder = $SchoolBuilding
@onready var puzzle_manager: PuzzleManager = $PuzzleManager
@onready var player: PlayerController = $Player
@onready var teacher: TeacherAI = $Teacher
@onready var hud: CanvasLayer = $HUD
@onready var mobile_controls: CanvasLayer = $MobileControls
@onready var inventory_ui: CanvasLayer = $InventoryUI
@onready var pause_menu: CanvasLayer = $PauseMenu
@onready var settings_menu: CanvasLayer = $SettingsMenu
@onready var keypad_dialog: CanvasLayer = $KeypadDialog
@onready var note_viewer: CanvasLayer = $NoteViewer
@onready var day_transition: CanvasLayer = $DayTransition
@onready var ending_screen: CanvasLayer = $EndingScreen
@onready var ambient_audio: AudioStreamPlayer = $AmbientAudio
@onready var suspense_audio: AudioStreamPlayer = $SuspenseMusic
@onready var chase_audio: AudioStreamPlayer = $ChaseMusic

var _danger_level: float = 0.0

func _ready() -> void:
	GameManager.is_running = true
	GameManager.is_paused = false
	_configure_environment()
	school_builder.build_school(puzzle_manager)
	puzzle_manager.apply_power_state()

	player.teleport_to(PLAYER_START, -PI * 0.25)
	teacher.global_position = TEACHER_START
	teacher.set_references(player, school_builder.patrol_points, school_builder.hiding_spots)

	_wire_signals()
	_setup_audio()
	_update_mouse_mode(false)
	_show_day_card(GameManager.current_day, GameManager.get_day_briefing(GameManager.current_day))

func _configure_environment() -> void:
	if world_env == null or world_env.environment == null:
		return
	var env := world_env.environment
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.035, 0.045, 0.065)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.24, 0.29, 0.36)
	env.ambient_light_energy = 0.65
	env.fog_enabled = SettingsManager.graphics_quality != SettingsManager.GraphicsPreset.LOW
	env.fog_light_color = Color(0.06, 0.08, 0.11)
	env.fog_density = 0.022
	env.tonemap_mode = Environment.TONE_MAPPER_LINEAR

func _wire_signals() -> void:
	player.interact_prompt_changed.connect(hud.set_interact_prompt)
	player.stamina_changed.connect(hud.set_stamina)
	player.battery_changed.connect(hud.set_battery)
	player.flashlight_toggled.connect(hud.set_flashlight_state)
	player.hiding_state_changed.connect(hud.set_hiding_state)
	player.crouch_state_changed.connect(hud.set_crouch_state)
	player.request_open_inventory.connect(_open_inventory)
	player.request_pause.connect(_toggle_pause)
	player.request_open_note.connect(_open_note)
	player.request_open_keypad.connect(_open_keypad)

	teacher.proximity_updated.connect(_on_teacher_proximity)
	teacher.player_caught.connect(_on_player_caught)
	teacher.sprite_status_changed.connect(_on_teacher_sprite_status)

	mobile_controls.connect_player(player)
	mobile_controls.inventory_pressed.connect(_open_inventory)
	mobile_controls.pause_pressed.connect(_toggle_pause)

	inventory_ui.closed.connect(_on_modal_closed)
	pause_menu.resume_requested.connect(_resume_game)
	pause_menu.settings_requested.connect(_open_settings)
	pause_menu.main_menu_requested.connect(_return_to_main_menu)
	settings_menu.closed.connect(_on_settings_closed)
	keypad_dialog.closed.connect(_on_modal_closed)
	note_viewer.closed.connect(_on_modal_closed)

	GameManager.day_started.connect(_on_day_started)
	GameManager.game_over.connect(_on_game_over)
	GameManager.game_escaped.connect(_on_game_escaped)
	GameManager.toast_message.connect(hud.show_toast)
	SettingsManager.graphics_preset_changed.connect(func(_p): _configure_environment())
	SettingsManager.settings_changed.connect(_update_audio_volumes)

func _setup_audio() -> void:
	ambient_audio.stream = AudioBank.get_stream("ambient_hum")
	suspense_audio.stream = AudioBank.get_stream("suspense_music")
	chase_audio.stream = AudioBank.get_stream("chase_music")
	_update_audio_volumes()
	ambient_audio.play()
	suspense_audio.play()
	chase_audio.play()

func _update_audio_volumes() -> void:
	ambient_audio.volume_db = SettingsManager.get_effective_sfx_db(-14.0)
	var suspense_db := lerpf(-12.0, -5.0, _danger_level)
	var chase_db := lerpf(-48.0, -4.0, clampf((_danger_level - 0.45) / 0.5, 0.0, 1.0))
	suspense_audio.volume_db = SettingsManager.get_effective_music_db(suspense_db)
	chase_audio.volume_db = SettingsManager.get_effective_music_db(chase_db)

func _on_teacher_proximity(danger: float) -> void:
	_danger_level = danger
	hud.set_danger_level(danger)
	_update_audio_volumes()

func _on_teacher_sprite_status(using_placeholder: bool, info_message: String) -> void:
	if using_placeholder:
		hud.show_toast(info_message)

func _on_player_caught() -> void:
	teacher.set_paused(true)
	player.is_controls_locked = true
	var sting := AudioStreamPlayer.new()
	sting.stream = AudioBank.get_stream("sting_caught")
	sting.volume_db = SettingsManager.get_effective_sfx_db(2.0)
	add_child(sting)
	sting.play()
	GameManager.register_player_caught()

func _on_day_started(day: int, message: String) -> void:
	player.teleport_to(PLAYER_START, -PI * 0.25)
	teacher.reset_to_patrol(TEACHER_START)
	_show_day_card(day, message)

func _show_day_card(day: int, message: String) -> void:
	hud.set_day(day)
	player.is_controls_locked = true
	teacher.set_paused(true)
	day_transition.show_day(day, message, func():
		player.is_controls_locked = false
		teacher.set_paused(false)
		_update_mouse_mode(false)
	)

func _on_game_over(reason: String) -> void:
	_update_mouse_mode(true)
	ending_screen.show_game_over(reason)

func _on_game_escaped(ending_type: String, days_used: int) -> void:
	player.is_controls_locked = true
	teacher.set_paused(true)
	_update_mouse_mode(true)
	ending_screen.show_escape(ending_type, days_used)

func _open_inventory() -> void:
	if pause_menu.visible or settings_menu.visible or ending_screen.visible:
		return
	if inventory_ui.visible:
		inventory_ui.close()
		return
	GameManager.is_paused = true
	inventory_ui.open()
	_update_mouse_mode(true)

func _toggle_pause() -> void:
	if inventory_ui.visible:
		inventory_ui.close()
		return
	if note_viewer.visible:
		note_viewer.close()
		return
	if keypad_dialog.visible:
		keypad_dialog.close()
		return
	if settings_menu.visible:
		settings_menu.close()
		return
	if pause_menu.visible:
		_resume_game()
	else:
		GameManager.is_paused = true
		pause_menu.visible = true
		_update_mouse_mode(true)

func _resume_game() -> void:
	pause_menu.visible = false
	GameManager.is_paused = false
	_update_mouse_mode(false)

func _open_settings() -> void:
	pause_menu.visible = false
	settings_menu.open()
	_update_mouse_mode(true)

func _on_settings_closed() -> void:
	pause_menu.visible = true
	_update_mouse_mode(true)

func _open_note(title: String, body: String) -> void:
	GameManager.is_paused = true
	note_viewer.show_note(title, body)
	_update_mouse_mode(true)

func _open_keypad(_target_id: String, title: String, expected_code: String, on_success: Callable) -> void:
	GameManager.is_paused = true
	keypad_dialog.open(title, expected_code, on_success)
	_update_mouse_mode(true)

func _on_modal_closed() -> void:
	GameManager.is_paused = false
	_update_mouse_mode(false)

func _return_to_main_menu() -> void:
	GameManager.is_paused = false
	GameManager.is_running = false
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	get_tree().change_scene_to_file("res://scenes/main/main_menu.tscn")

func _update_mouse_mode(ui_open: bool) -> void:
	if SettingsManager.should_use_mobile_controls():
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	else:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE if ui_open else Input.MOUSE_MODE_CAPTURED

func spawn_dropped_item(item_id: String, world_pos: Vector3) -> void:
	var p := PICKUP_SCENE.instantiate()
	p.position = world_pos
	p.set("pickup_id", "")
	p.set("item_id", item_id)
	school_builder.interactables_root.add_child(p)
