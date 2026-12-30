class_name TeacherAI
extends CharacterBody3D

## Enemy AI powered by NavigationAgent3D and a 2D PNG Sprite3D billboard system.
## IMPORTANT: No 3D teacher model is created or invented. Place your PNG in res://assets/teacher/

signal state_changed(new_state: String)
signal player_caught()
signal proximity_updated(normalized_danger: float)
signal sprite_status_changed(using_placeholder: bool, info_message: String)

enum AIState { PATROL, INVESTIGATE, SEARCH, CHASE, RETURN }

@export var config: TeacherConfig

@onready var nav_agent: NavigationAgent3D = $NavigationAgent3D
@onready var sprite: Sprite3D = $TeacherSprite3D
@onready var shadow_mesh: MeshInstance3D = $GroundShadow
@onready var footstep_audio: AudioStreamPlayer3D = $FootstepAudio
@onready var alert_audio: AudioStreamPlayer3D = $AlertAudio
@onready var raycast: RayCast3D = $SightRay

var current_state: AIState = AIState.PATROL
var patrol_points: Array[Vector3] = []
var hiding_spots: Array[Node] = []
var _patrol_index: int = 0
var _target_position: Vector3 = Vector3.ZERO
var _last_known_player_pos: Vector3 = Vector3.ZERO
var _search_timer: float = 0.0
var _lose_sight_timer: float = 0.0
var _footstep_timer: float = 0.0
var _step_bob_phase: float = 0.0
var _sprite_base_y: float = 0.0
var _using_placeholder: bool = false
var _player_ref: Node3D = null
var _paused_ai: bool = false
var _checked_spots_this_search: Array[Node] = []

const GRAVITY := 19.6

func _ready() -> void:
	add_to_group("teacher")
	if config == null:
		config = load("res://resources/teacher_config.tres") as TeacherConfig
	if config == null:
		config = TeacherConfig.new()

	_load_teacher_sprite()
	if footstep_audio != null:
		footstep_audio.stream = AudioBank.get_stream("footstep_teacher")
	if nav_agent != null:
		nav_agent.path_desired_distance = 0.65
		nav_agent.target_desired_distance = 0.75
		nav_agent.avoidance_enabled = true
	SoundBus.noise_emitted.connect(_on_noise_emitted)
	state_changed.emit(_state_name(current_state))

func set_references(player: Node3D, points: Array[Vector3], spots: Array[Node]) -> void:
	_player_ref = player
	patrol_points = points.duplicate()
	hiding_spots = spots.duplicate()
	_patrol_index = 0
	if not patrol_points.is_empty():
		_set_nav_target(patrol_points[0])

func reset_to_patrol(spawn_pos: Vector3) -> void:
	global_position = spawn_pos
	velocity = Vector3.ZERO
	_lose_sight_timer = 0.0
	_search_timer = 0.0
	_checked_spots_this_search.clear()
	_change_state(AIState.PATROL)
	if not patrol_points.is_empty():
		_patrol_index = (_patrol_index + 1) % patrol_points.size()
		_set_nav_target(patrol_points[_patrol_index])

func set_paused(paused: bool) -> void:
	_paused_ai = paused

func _load_teacher_sprite() -> void:
	var tex: Texture2D = _find_external_or_res_texture()
	if tex == null:
		tex = _generate_placeholder_sprite()
		_using_placeholder = true
		var msg := "No teacher PNG found. Place your transparent PNG at: " + config.get_res_path()
		print("[TeacherSprite] ", msg)
		sprite_status_changed.emit(true, msg)
	else:
		_using_placeholder = false
		sprite_status_changed.emit(false, "Loaded teacher PNG: " + config.png_filename)

	if sprite == null:
		return

	sprite.texture = tex
	sprite.billboard = BaseMaterial3D.BILLBOARD_FIXED_Y # Horizontal camera tracking only (no vertical pitch!)
	sprite.centered = true
	sprite.no_depth_test = false # Always occluded by walls & solid objects
	sprite.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	sprite.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	sprite.shaded = true # Reacts naturally to corridor lighting & flashlight

	match config.alpha_cut_mode:
		0:
			sprite.alpha_cut = SpriteBase3D.ALPHA_CUT_DISABLED
			sprite.transparent = true
		1:
			sprite.alpha_cut = SpriteBase3D.ALPHA_CUT_OPAQUE_PREPASS
			sprite.alpha_scissor_threshold = config.alpha_scissor_threshold
		2:
			sprite.alpha_cut = SpriteBase3D.ALPHA_CUT_DISCARD
			sprite.alpha_scissor_threshold = config.alpha_scissor_threshold
		_:
			sprite.alpha_cut = SpriteBase3D.ALPHA_CUT_OPAQUE_PREPASS

	# Preserve original PNG proportions and seat bottom edge accurately on the floor (y = 0)
	var tex_h := maxf(float(tex.get_height()), 1.0)
	var desired_height_m := 1.88 * config.sprite_scale
	sprite.pixel_size = desired_height_m / tex_h
	sprite.offset = Vector2(0.0, tex_h * 0.5)
	_sprite_base_y = config.height_offset
	sprite.position = Vector3(0.0, _sprite_base_y, 0.0)

	# Configure soft floor shadow disc beneath the sprite
	if shadow_mesh != null:
		shadow_mesh.visible = config.shadow_enabled
		var r := config.shadow_radius * config.sprite_scale
		shadow_mesh.scale = Vector3(r * 2.0, 1.0, r * 1.45)
		var mat := StandardMaterial3D.new()
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color(0.0, 0.0, 0.0, 0.42)
		mat.albedo_texture = _make_soft_shadow_texture(64)
		shadow_mesh.material_override = mat

func _find_external_or_res_texture() -> Texture2D:
	# 1. Standard Godot resource path: res://assets/teacher/<png_filename>
	var res_path := config.get_res_path()
	if ResourceLoader.exists(res_path):
		var loaded := load(res_path)
		if loaded is Texture2D:
			return loaded

	# 2. Raw file fallback in user://teacher/<filename> or beside executable (no re-export required)
	for path in [config.get_user_path(), config.get_external_path()]:
		if FileAccess.file_exists(path):
			var img := Image.load_from_file(path)
			if img != null and not img.is_empty():
				return ImageTexture.create_from_image(img)
	return null

func _generate_placeholder_sprite() -> ImageTexture:
	# Neutral geometric placeholder frame indicating where the user's PNG will sit (NO invented teacher face!)
	var w := 192
	var h := 384
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	var fill_col := Color(0.20, 0.25, 0.30, 0.88)
	var border_col := Color(0.84, 0.65, 0.30, 0.96)
	for y in range(16, h - 4):
		for x in range(28, w - 28):
			var is_border := x < 34 or x >= w - 34 or y < 22 or y >= h - 10
			var is_diag := absi((x - 28) * 2 - (y - 16)) < 5 or absi(((w - 28) - x) * 2 - (y - 16)) < 5
			if is_border:
				img.set_pixel(x, y, border_col)
			elif is_diag and y > 100 and y < h - 90:
				img.set_pixel(x, y, Color(0.45, 0.36, 0.20, 0.72))
			else:
				img.set_pixel(x, y, fill_col)
	return ImageTexture.create_from_image(img)

func _make_soft_shadow_texture(size: int) -> ImageTexture:
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	var center := Vector2(size * 0.5, size * 0.5)
	var max_r := float(size) * 0.48
	for y in size:
		for x in size:
			var d := Vector2(x, y).distance_to(center) / max_r
			var a := clampf(1.0 - d * d, 0.0, 1.0)
			img.set_pixel(x, y, Color(0, 0, 0, a * 0.78))
	return ImageTexture.create_from_image(img)

func _physics_process(delta: float) -> void:
	if _paused_ai or GameManager.is_paused or not GameManager.is_running:
		velocity = Vector3.ZERO
		return

	if not is_on_floor():
		velocity.y -= GRAVITY * delta

	var can_see_player := _check_line_of_sight()
	var dist_to_player := 999.0
	if _player_ref != null:
		dist_to_player = global_position.distance_to(_player_ref.global_position)

	# Proximity tension for audio/vignette
	var danger := clampf(1.0 - (dist_to_player - 2.2) / 14.0, 0.0, 1.0)
	if current_state == AIState.CHASE:
		danger = maxf(danger, 0.65)
	proximity_updated.emit(danger)

	# Distance-based sprite mood effects (optional in TeacherConfig)
	_update_sprite_effects(delta, dist_to_player)

	if can_see_player and _player_ref != null:
		_last_known_player_pos = _player_ref.global_position
		_lose_sight_timer = 0.0
		if current_state != AIState.CHASE:
			_change_state(AIState.CHASE)
			_play_alert_sting()
	elif current_state == AIState.CHASE:
		_lose_sight_timer += delta
		if _lose_sight_timer >= 2.8:
			_change_state(AIState.SEARCH)
			_search_timer = config.search_duration
			_checked_spots_this_search.clear()
			_set_nav_target(_last_known_player_pos)

	var diff_mult := SettingsManager.get_difficulty_multiplier() * GameManager.get_day_ai_multiplier()
	var move_speed := config.patrol_speed * diff_mult

	match current_state:
		AIState.PATROL:
			move_speed = config.patrol_speed * diff_mult
			if nav_agent.is_navigation_finished():
				_advance_patrol()
		AIState.INVESTIGATE:
			move_speed = config.investigate_speed * diff_mult
			if nav_agent.is_navigation_finished():
				_change_state(AIState.SEARCH)
				_search_timer = config.search_duration
				_checked_spots_this_search.clear()
		AIState.SEARCH:
			move_speed = config.investigate_speed * 0.78 * diff_mult
			_search_timer -= delta
			if nav_agent.is_navigation_finished():
				_maybe_inspect_nearby_hiding_spot()
			if _search_timer <= 0.0:
				_change_state(AIState.RETURN)
				if not patrol_points.is_empty():
					_set_nav_target(patrol_points[_patrol_index])
		AIState.CHASE:
			move_speed = config.chase_speed * diff_mult
			if _player_ref != null:
				_set_nav_target(_last_known_player_pos)
			if dist_to_player <= config.catch_distance and _player_ref != null:
				var player_is_hiding := bool(_player_ref.get("is_hiding"))
				if not player_is_hiding or _lose_sight_timer < 0.4:
					if player_is_hiding and _player_ref.has_method("force_ejected_by_teacher"):
						_player_ref.force_ejected_by_teacher()
					player_caught.emit()
					return
		AIState.RETURN:
			move_speed = config.patrol_speed * diff_mult
			if nav_agent.is_navigation_finished():
				_change_state(AIState.PATROL)
				_advance_patrol()

	_follow_nav_path(move_speed, delta)

func _follow_nav_path(speed: float, delta: float) -> void:
	var next_pos := nav_agent.get_next_path_position()
	var dir := next_pos - global_position
	dir.y = 0.0
	if dir.length() > 0.08:
		dir = dir.normalized()
		velocity.x = lerpf(velocity.x, dir.x * speed, 7.5 * delta)
		velocity.z = lerpf(velocity.z, dir.z * speed, 7.5 * delta)
		# Rotate body root toward movement direction so FOV cone aligns naturally
		var target_yaw := atan2(-dir.x, -dir.z)
		rotation.y = lerp_angle(rotation.y, target_yaw, 6.0 * delta)
	else:
		velocity.x = lerpf(velocity.x, 0.0, 8.0 * delta)
		velocity.z = lerpf(velocity.z, 0.0, 8.0 * delta)

	move_and_slide()

	var horiz_spd := Vector2(velocity.x, velocity.z).length()
	if horiz_spd > 0.35:
		_step_bob_phase += delta * (horiz_spd * 2.4)
		_footstep_timer -= delta
		if _footstep_timer <= 0.0:
			_footstep_timer = clampf(1.25 / maxf(horiz_spd, 0.8), 0.28, 0.68)
			if footstep_audio != null:
				footstep_audio.pitch_scale = randf_range(0.84, 1.06)
				footstep_audio.volume_db = SettingsManager.get_effective_sfx_db(1.0)
				footstep_audio.play()
	else:
		_step_bob_phase = 0.0

func _update_sprite_effects(delta: float, dist_to_player: float) -> void:
	if sprite == null:
		return
	var bob_y := absf(sin(_step_bob_phase)) * 0.045
	sprite.position.y = lerpf(sprite.position.y, _sprite_base_y + bob_y, 12.0 * delta)

	if not config.distance_effects_enabled:
		sprite.modulate = Color.WHITE
		return

	var t := clampf((dist_to_player - 3.5) / 18.0, 0.0, 1.0) * config.distance_effect_strength
	var shade := 1.0 - t * 0.62
	var col := Color(shade, shade, shade + t * 0.04, 1.0)
	if config.flicker_on_close_range and dist_to_player < 6.5 and current_state == AIState.CHASE:
		var pulse := 0.86 + 0.14 * sin(Time.get_ticks_msec() * 0.045)
		col.r *= pulse
		col.g *= pulse * 0.85
		col.b *= pulse * 0.85
	sprite.modulate = col

func _check_line_of_sight() -> bool:
	if _player_ref == null or raycast == null:
		return false
	var vis := 1.0
	if _player_ref.has_method("get_visibility_factor"):
		vis = _player_ref.get_visibility_factor()
	if bool(_player_ref.get("is_hiding")):
		return false

	var diff_mult := SettingsManager.get_difficulty_multiplier() * GameManager.get_day_ai_multiplier()
	var effective_dist := config.detection_distance * vis * diff_mult
	var to_player := (_player_ref.global_position + Vector3(0, 1.25, 0)) - (global_position + Vector3(0, 1.45, 0))
	var dist := to_player.length()
	if dist > effective_dist:
		return false

	# Check horizontal FOV cone (closer than 2.4m always sensed)
	if dist > 2.4:
		var forward := -global_transform.basis.z
		forward.y = 0.0
		var flat_dir := Vector3(to_player.x, 0.0, to_player.z).normalized()
		var angle_deg := rad_to_deg(forward.normalized().angle_to(flat_dir))
		if angle_deg > config.detection_fov_degrees * 0.5:
			return false

	# Check wall occlusion
	raycast.global_position = global_position + Vector3(0, 1.45, 0)
	raycast.target_position = raycast.to_local(_player_ref.global_position + Vector3(0, 1.15, 0))
	raycast.force_raycast_update()
	if raycast.is_colliding():
		var col := raycast.get_collider()
		if col == _player_ref:
			return true
		return false
	return true

func _on_noise_emitted(world_pos: Vector3, loudness: float, source_tag: String) -> void:
	if _paused_ai or not GameManager.is_running:
		return
	var diff_mult := SettingsManager.get_difficulty_multiplier() * GameManager.get_day_ai_multiplier()
	var hear_radius := minf(config.hearing_distance * diff_mult, loudness * diff_mult)
	var dist := global_position.distance_to(world_pos)
	if dist <= hear_radius:
		_last_known_player_pos = world_pos
		if current_state != AIState.CHASE:
			_change_state(AIState.INVESTIGATE)
			_set_nav_target(world_pos)

func _maybe_inspect_nearby_hiding_spot() -> void:
	for spot in hiding_spots:
		if _checked_spots_this_search.has(spot):
			continue
		if not is_instance_valid(spot):
			continue
		var d := global_position.distance_to(spot.global_position)
		if d < 5.5 and randf() < config.hiding_spot_check_chance:
			_checked_spots_this_search.append(spot)
			if bool(spot.get("is_occupied")) and _player_ref != null:
				GameManager.show_toast("The teacher checked your hiding spot!")
				if _player_ref.has_method("force_ejected_by_teacher"):
					_player_ref.force_ejected_by_teacher()
				_last_known_player_pos = _player_ref.global_position
				_change_state(AIState.CHASE)
				_play_alert_sting()
			return

func _advance_patrol() -> void:
	if patrol_points.is_empty():
		return
	_patrol_index = (_patrol_index + 1) % patrol_points.size()
	_set_nav_target(patrol_points[_patrol_index])

func _set_nav_target(pos: Vector3) -> void:
	_target_position = pos
	if nav_agent != null:
		nav_agent.target_position = pos

func _change_state(new_state: AIState) -> void:
	if current_state == new_state:
		return
	current_state = new_state
	state_changed.emit(_state_name(new_state))

func _state_name(s: AIState) -> String:
	match s:
		AIState.PATROL:
			return "PATROL"
		AIState.INVESTIGATE:
			return "INVESTIGATE"
		AIState.SEARCH:
			return "SEARCH"
		AIState.CHASE:
			return "CHASE"
		AIState.RETURN:
			return "RETURN"
		_:
			return "PATROL"

func _play_alert_sting() -> void:
	if alert_audio == null:
		return
	alert_audio.stream = AudioBank.get_stream("sting_caught")
	alert_audio.volume_db = SettingsManager.get_effective_sfx_db(-2.0)
	alert_audio.play()
