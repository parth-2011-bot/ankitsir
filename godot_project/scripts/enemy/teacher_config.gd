class_name TeacherConfig
extends Resource

## Single-location configuration for the 2D PNG Teacher sprite and AI tuning.
## Place your transparent PNG file inside: res://assets/teacher/

@export_group("Sprite Appearance")
@export var png_filename: String = "teacher.png"
@export_range(0.5, 2.5, 0.05) var sprite_scale: float = 1.0
@export_range(-0.5, 1.0, 0.01) var height_offset: float = 0.0
@export_range(0, 2, 1) var alpha_cut_mode: int = 1 # 0=Transparent, 1=OpaquePrepass (best occlusion), 2=Discard (fastest mobile)
@export_range(0.05, 0.95, 0.05) var alpha_scissor_threshold: float = 0.15
@export var shadow_enabled: bool = true
@export_range(0.3, 1.5, 0.05) var shadow_radius: float = 0.52
@export var distance_effects_enabled: bool = true
@export_range(0.0, 1.0, 0.05) var distance_effect_strength: float = 0.45
@export var flicker_on_close_range: bool = true

@export_group("Movement & AI")
@export_range(1.0, 6.0, 0.1) var patrol_speed: float = 2.1
@export_range(1.5, 7.0, 0.1) var investigate_speed: float = 2.9
@export_range(2.5, 8.5, 0.1) var chase_speed: float = 4.35
@export_range(4.0, 28.0, 0.5) var detection_distance: float = 14.5
@export_range(35.0, 160.0, 1.0) var detection_fov_degrees: float = 95.0
@export_range(4.0, 32.0, 0.5) var hearing_distance: float = 16.0
@export_range(1.0, 3.0, 0.1) var catch_distance: float = 1.45
@export_range(0.0, 1.0, 0.05) var hiding_spot_check_chance: float = 0.35
@export_range(2.0, 12.0, 0.5) var search_duration: float = 6.5

func get_res_path() -> String:
	return "res://assets/teacher/" + png_filename.strip_edges()

func get_user_path() -> String:
	return "user://teacher/" + png_filename.strip_edges()

func get_external_path() -> String:
	return OS.get_executable_path().get_base_dir().path_join("teacher").path_join(png_filename.strip_edges())
