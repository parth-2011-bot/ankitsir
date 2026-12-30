extends Node

## Manages user settings, graphics quality presets, audio volumes, and PC/Mobile input detection.

signal settings_changed()
signal control_mode_changed(is_mobile: bool)
signal graphics_preset_changed(preset: int)

enum Difficulty { EASY = 0, NORMAL = 1, HARD = 2, NIGHTMARE = 3 }
enum GraphicsPreset { LOW = 0, MEDIUM = 1, HIGH = 2 }
enum ControlMode { AUTO = 0, PC = 1, MOBILE = 2 }

const SAVE_PATH := "user://settings.cfg"

var difficulty: int = Difficulty.NORMAL
var graphics_quality: int = GraphicsPreset.MEDIUM
var render_scale: float = 0.85
var control_mode: int = ControlMode.AUTO

var mouse_sensitivity: float = 0.0024
var touch_sensitivity: float = 0.0042
var mobile_button_scale: float = 1.0
var mobile_joystick_offset_x: float = 0.0
var mobile_joystick_offset_y: float = 0.0
var invert_y: bool = false

var master_volume: float = 0.85
var sfx_volume: float = 0.9
var music_volume: float = 0.65

var _defaults_loaded := false

func _ready() -> void:
	_load_resource_defaults()
	load_settings()
	apply_all()

func _load_resource_defaults() -> void:
	if _defaults_loaded:
		return
	_defaults_loaded = true
	if ResourceLoader.exists("res://resources/game_settings.tres"):
		var res := load("res://resources/game_settings.tres")
		if res != null:
			if res.has_meta("default_difficulty"):
				difficulty = int(res.get_meta("default_difficulty"))
			if res.has_meta("default_graphics_quality"):
				graphics_quality = int(res.get_meta("default_graphics_quality"))
			if res.has_meta("default_render_scale"):
				render_scale = float(res.get_meta("default_render_scale"))
			if res.has_meta("default_control_mode"):
				control_mode = int(res.get_meta("default_control_mode"))
			if res.has_meta("default_mouse_sensitivity"):
				mouse_sensitivity = float(res.get_meta("default_mouse_sensitivity"))
			if res.has_meta("default_touch_sensitivity"):
				touch_sensitivity = float(res.get_meta("default_touch_sensitivity"))
			if res.has_meta("default_mobile_button_scale"):
				mobile_button_scale = float(res.get_meta("default_mobile_button_scale"))

func is_mobile_platform() -> bool:
	return OS.has_feature("mobile") or OS.has_feature("android") or OS.has_feature("ios") or DisplayServer.is_touchscreen_available()

func should_use_mobile_controls() -> bool:
	match control_mode:
		ControlMode.MOBILE:
			return true
		ControlMode.PC:
			return false
		_:
			return is_mobile_platform()

func apply_all() -> void:
	apply_audio()
	apply_graphics()
	control_mode_changed.emit(should_use_mobile_controls())
	settings_changed.emit()

func apply_audio() -> void:
	var master_idx := AudioServer.get_bus_index("Master")
	if master_idx >= 0:
		AudioServer.set_bus_volume_db(master_idx, linear_to_db(max(master_volume, 0.0001)))
		AudioServer.set_bus_mute(master_idx, master_volume <= 0.001)

func apply_graphics() -> void:
	var vp := get_viewport()
	if vp == null:
		return
	var target_scale := clampf(render_scale, 0.55, 1.0)
	match graphics_quality:
		GraphicsPreset.LOW:
			vp.scaling_3d_scale = minf(target_scale, 0.72)
			vp.msaa_3d = Viewport.MSAA_DISABLED
			RenderingServer.directional_shadow_atlas_set_size(512, false)
			RenderingServer.positional_soft_shadow_filter_set_quality(RenderingServer.SHADOW_QUALITY_HARD)
		GraphicsPreset.MEDIUM:
			vp.scaling_3d_scale = target_scale
			vp.msaa_3d = Viewport.MSAA_DISABLED
			RenderingServer.directional_shadow_atlas_set_size(1024, false)
			RenderingServer.positional_soft_shadow_filter_set_quality(RenderingServer.SHADOW_QUALITY_SOFT_VERY_LOW)
		GraphicsPreset.HIGH:
			vp.scaling_3d_scale = maxf(target_scale, 0.95)
			vp.msaa_3d = Viewport.MSAA_2X
			RenderingServer.directional_shadow_atlas_set_size(2048, false)
			RenderingServer.positional_soft_shadow_filter_set_quality(RenderingServer.SHADOW_QUALITY_SOFT_LOW)
	graphics_preset_changed.emit(graphics_quality)

func get_difficulty_multiplier() -> float:
	match difficulty:
		Difficulty.EASY:
			return 0.78
		Difficulty.NORMAL:
			return 1.0
		Difficulty.HARD:
			return 1.22
		Difficulty.NIGHTMARE:
			return 1.4
		_:
			return 1.0

func get_difficulty_label() -> String:
	match difficulty:
		Difficulty.EASY:
			return "Easy"
		Difficulty.NORMAL:
			return "Normal"
		Difficulty.HARD:
			return "Hard"
		Difficulty.NIGHTMARE:
			return "Nightmare"
		_:
			return "Normal"

func get_shadows_enabled_for_lights() -> bool:
	if is_mobile_platform() and graphics_quality == GraphicsPreset.LOW:
		return false
	return graphics_quality != GraphicsPreset.LOW

func get_effective_sfx_db(base_db: float = 0.0) -> float:
	return base_db + linear_to_db(max(sfx_volume, 0.0001))

func get_effective_music_db(base_db: float = 0.0) -> float:
	return base_db + linear_to_db(max(music_volume, 0.0001))

func save_settings() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("gameplay", "difficulty", difficulty)
	cfg.set_value("gameplay", "control_mode", control_mode)
	cfg.set_value("controls", "mouse_sensitivity", mouse_sensitivity)
	cfg.set_value("controls", "touch_sensitivity", touch_sensitivity)
	cfg.set_value("controls", "mobile_button_scale", mobile_button_scale)
	cfg.set_value("controls", "mobile_joystick_offset_x", mobile_joystick_offset_x)
	cfg.set_value("controls", "mobile_joystick_offset_y", mobile_joystick_offset_y)
	cfg.set_value("controls", "invert_y", invert_y)
	cfg.set_value("graphics", "quality", graphics_quality)
	cfg.set_value("graphics", "render_scale", render_scale)
	cfg.set_value("audio", "master_volume", master_volume)
	cfg.set_value("audio", "sfx_volume", sfx_volume)
	cfg.set_value("audio", "music_volume", music_volume)
	cfg.save(SAVE_PATH)

func load_settings() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		if is_mobile_platform():
			graphics_quality = GraphicsPreset.LOW
			render_scale = 0.72
		return
	difficulty = int(cfg.get_value("gameplay", "difficulty", difficulty))
	control_mode = int(cfg.get_value("gameplay", "control_mode", control_mode))
	mouse_sensitivity = float(cfg.get_value("controls", "mouse_sensitivity", mouse_sensitivity))
	touch_sensitivity = float(cfg.get_value("controls", "touch_sensitivity", touch_sensitivity))
	mobile_button_scale = float(cfg.get_value("controls", "mobile_button_scale", mobile_button_scale))
	mobile_joystick_offset_x = float(cfg.get_value("controls", "mobile_joystick_offset_x", mobile_joystick_offset_x))
	mobile_joystick_offset_y = float(cfg.get_value("controls", "mobile_joystick_offset_y", mobile_joystick_offset_y))
	invert_y = bool(cfg.get_value("controls", "invert_y", invert_y))
	graphics_quality = int(cfg.get_value("graphics", "quality", graphics_quality))
	render_scale = float(cfg.get_value("graphics", "render_scale", render_scale))
	master_volume = float(cfg.get_value("audio", "master_volume", master_volume))
	sfx_volume = float(cfg.get_value("audio", "sfx_volume", sfx_volume))
	music_volume = float(cfg.get_value("audio", "music_volume", music_volume))
