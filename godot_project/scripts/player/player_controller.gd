class_name PlayerController
extends CharacterBody3D

## First-person survival horror player controller with full PC & Android touch support.

signal interact_prompt_changed(prompt: String)
signal stamina_changed(current: float, max_val: float)
signal battery_changed(current: float, max_val: float)
signal flashlight_toggled(is_on: bool)
signal hiding_state_changed(is_hiding: bool, spot_name: String)
signal crouch_state_changed(is_crouching: bool)
signal request_open_inventory()
signal request_pause()
signal request_open_note(title: String, body: String)
signal request_open_keypad(target_id: String, title: String, expected_code: String, on_success: Callable)

const GRAVITY := 19.6
const WALK_SPEED := 3.6
const CROUCH_SPEED := 1.95
const SPRINT_SPEED := 6.05
const STAND_HEIGHT := 1.72
const CROUCH_HEIGHT := 1.02
const STAND_CAM_Y := 1.56
const CROUCH_CAM_Y := 0.88
const MAX_STAMINA := 100.0
const MAX_BATTERY := 100.0

@onready var collision_shape: CollisionShape3D = $CollisionShape3D
@onready var head: Node3D = $Head
@onready var camera: Camera3D = $Head/Camera3D
@onready var interact_ray: RayCast3D = $Head/Camera3D/InteractRay
@onready var flashlight: SpotLight3D = $Head/Camera3D/Flashlight
@onready var footstep_player: AudioStreamPlayer3D = $FootstepAudio
@onready var sfx_player: AudioStreamPlayer3D = $SfxAudio

var is_crouching: bool = false
var is_sprinting: bool = false
var is_hiding: bool = false
var current_hiding_spot: Node = null
var is_controls_locked: bool = false

var stamina: float = MAX_STAMINA
var battery: float = MAX_BATTERY
var flashlight_on: bool = true

var _pitch: float = 0.0
var _yaw: float = 0.0
var _peek_yaw_base: float = 0.0
var _peek_yaw_offset: float = 0.0
var _saved_pos_before_hide: Vector3 = Vector3.ZERO
var _footstep_timer: float = 0.0
var _headbob_time: float = 0.0
var _last_prompt: String = ""
var _current_target: Node = null

# Mobile virtual input channels
var mobile_move_vec: Vector2 = Vector2.ZERO
var mobile_sprint_held: bool = false
var mobile_crouch_toggle: bool = false

func _ready() -> void:
	add_to_group("player")
	_yaw = rotation.y
	if interact_ray != null:
		interact_ray.collision_mask = 1 | 8 # World + Interactables
	if footstep_player != null:
		footstep_player.stream = AudioBank.get_stream("footstep_player")
	if flashlight != null:
		flashlight.visible = flashlight_on
	InventoryManager.battery_used.connect(_on_battery_used)
	stamina_changed.emit(stamina, MAX_STAMINA)
	battery_changed.emit(battery, MAX_BATTERY)
	flashlight_toggled.emit(flashlight_on)

func _unhandled_input(event: InputEvent) -> void:
	if is_controls_locked or GameManager.is_paused:
		return
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		apply_look_delta(event.relative, SettingsManager.mouse_sensitivity)
	elif event.is_action_pressed("interact"):
		try_interact()
	elif event.is_action_pressed("crouch"):
		toggle_crouch()
	elif event.is_action_pressed("flashlight"):
		toggle_flashlight()
	elif event.is_action_pressed("inventory"):
		request_open_inventory.emit()
	elif event.is_action_pressed("pause"):
		request_pause.emit()
	elif event.is_action_pressed("drop_item"):
		drop_current_item()

func apply_look_delta(delta: Vector2, sensitivity: float) -> void:
	if is_controls_locked or GameManager.is_paused:
		return
	var y_sign := 1.0 if SettingsManager.invert_y else -1.0
	if is_hiding:
		_peek_yaw_offset = clampf(_peek_yaw_offset - delta.x * sensitivity, -0.58, 0.58)
		rotation.y = _peek_yaw_base + _peek_yaw_offset
		_pitch = clampf(_pitch + delta.y * sensitivity * y_sign, -0.45, 0.45)
		head.rotation.x = _pitch
		return
	_yaw -= delta.x * sensitivity
	rotation.y = _yaw
	_pitch = clampf(_pitch + delta.y * sensitivity * y_sign, -1.25, 1.25)
	head.rotation.x = _pitch

func set_mobile_move(vec: Vector2) -> void:
	mobile_move_vec = vec

func set_mobile_sprint(held: bool) -> void:
	mobile_sprint_held = held

func toggle_crouch() -> void:
	if is_hiding:
		return
	is_crouching = not is_crouching
	mobile_crouch_toggle = is_crouching
	crouch_state_changed.emit(is_crouching)

func toggle_flashlight() -> void:
	if battery <= 0.1 and not flashlight_on:
		GameManager.show_toast("Flashlight battery depleted! Find AA Batteries.")
		return
	flashlight_on = not flashlight_on
	if flashlight != null:
		flashlight.visible = flashlight_on
	_play_sfx("switch_click", -6.0)
	flashlight_toggled.emit(flashlight_on)

func drop_current_item() -> void:
	if is_hiding or is_controls_locked:
		return
	var drop_pos := global_position + (-global_transform.basis.z * 0.9) + Vector3(0, 0.3, 0)
	var dropped := InventoryManager.drop_selected(drop_pos)
	if dropped == "":
		return
	_play_sfx("drop_clatter", 2.0)
	# Spawn physical pickup back in the world
	var world := get_tree().current_scene
	if world != null and world.has_method("spawn_dropped_item"):
		world.spawn_dropped_item(dropped, drop_pos)
	var info := ItemData.get_info(dropped)
	GameManager.show_toast("Dropped " + str(info.get("name", dropped)) + " — it made noise!")

func _on_battery_used(amount: float) -> void:
	battery = minf(MAX_BATTERY, battery + amount)
	battery_changed.emit(battery, MAX_BATTERY)
	_play_sfx("pickup", -4.0)
	GameManager.show_toast("Flashlight recharged (+%d%%)." % int(amount))

func _physics_process(delta: float) -> void:
	if is_controls_locked or GameManager.is_paused:
		return

	_update_flashlight(delta)
	_update_interaction_ray()

	if is_hiding:
		velocity = Vector3.ZERO
		return

	if not is_on_floor():
		velocity.y -= GRAVITY * delta

	var input_vec := Vector2.ZERO
	input_vec.x = Input.get_axis("move_left", "move_right")
	input_vec.y = Input.get_axis("move_forward", "move_backward")
	if mobile_move_vec.length_squared() > 0.01:
		input_vec = mobile_move_vec
	if input_vec.length() > 1.0:
		input_vec = input_vec.normalized()

	var wants_sprint := (Input.is_action_pressed("sprint") or mobile_sprint_held) and input_vec.y < -0.15 and not is_crouching
	if wants_sprint and stamina > 4.0:
		is_sprinting = true
		stamina = maxf(0.0, stamina - 23.0 * delta)
	else:
		is_sprinting = false
		stamina = minf(MAX_STAMINA, stamina + (16.0 if input_vec.length() < 0.1 else 9.0) * delta)
	stamina_changed.emit(stamina, MAX_STAMINA)

	var speed := CROUCH_SPEED if is_crouching else (SPRINT_SPEED if is_sprinting else WALK_SPEED)
	var move_dir := (global_transform.basis * Vector3(input_vec.x, 0.0, input_vec.y))
	move_dir.y = 0.0
	if move_dir.length() > 0.001:
		move_dir = move_dir.normalized()

	velocity.x = lerpf(velocity.x, move_dir.x * speed, 10.0 * delta)
	velocity.z = lerpf(velocity.z, move_dir.z * speed, 10.0 * delta)
	move_and_slide()

	# Smooth capsule height & headbob
	var cap := collision_shape.shape as CapsuleShape3D
	if cap != null:
		var target_h := CROUCH_HEIGHT if is_crouching else STAND_HEIGHT
		cap.height = lerpf(cap.height, target_h, 10.0 * delta)
		collision_shape.position.y = cap.height * 0.5

	var horiz_speed := Vector2(velocity.x, velocity.z).length()
	var target_cam_y := CROUCH_CAM_Y if is_crouching else STAND_CAM_Y
	if horiz_speed > 0.35 and is_on_floor():
		_headbob_time += delta * (11.5 if is_sprinting else (7.6 if not is_crouching else 5.2))
		var bob := sin(_headbob_time) * (0.045 if is_sprinting else 0.025)
		head.position.y = lerpf(head.position.y, target_cam_y + bob, 12.0 * delta)

		_footstep_timer -= delta
		if _footstep_timer <= 0.0:
			_footstep_timer = 0.30 if is_sprinting else (0.50 if not is_crouching else 0.72)
			_play_footstep()
	else:
		head.position.y = lerpf(head.position.y, target_cam_y, 10.0 * delta)
		_footstep_timer = minf(_footstep_timer, 0.14)

func _play_footstep() -> void:
	if footstep_player == null:
		return
	footstep_player.pitch_scale = randf_range(0.88, 1.12)
	var vol_db := -2.0 if is_sprinting else (-16.0 if is_crouching else -9.0)
	footstep_player.volume_db = SettingsManager.get_effective_sfx_db(vol_db)
	footstep_player.play()
	if is_sprinting:
		SoundBus.emit_noise(global_position, 14.5, "player_sprint")
	elif not is_crouching:
		SoundBus.emit_noise(global_position, 5.2, "player_walk")

func _update_flashlight(delta: float) -> void:
	if flashlight_on and battery > 0.0:
		battery = maxf(0.0, battery - 0.95 * delta)
		if battery <= 0.0:
			flashlight_on = false
			if flashlight != null:
				flashlight.visible = false
			flashlight_toggled.emit(false)
			GameManager.show_toast("Flashlight died!")
		elif battery < 18.0 and flashlight != null:
			flashlight.light_energy = 2.0 + sin(Time.get_ticks_msec() * 0.03) * 0.75
		elif flashlight != null:
			flashlight.light_energy = 2.65
		battery_changed.emit(battery, MAX_BATTERY)

func _update_interaction_ray() -> void:
	if is_hiding and current_hiding_spot != null:
		var exit_prompt := "[E] Exit " + str(current_hiding_spot.get("spot_name"))
		if exit_prompt != _last_prompt:
			_last_prompt = exit_prompt
			interact_prompt_changed.emit(exit_prompt)
		return

	var new_target: Node = null
	var new_prompt := ""
	if interact_ray != null and interact_ray.is_colliding():
		var col := interact_ray.get_collider() as Node
		var hops := 0
		while col != null and hops < 4:
			if col.has_method("get_prompt"):
				new_target = col
				new_prompt = col.get_prompt()
				break
			col = col.get_parent()
			hops += 1
	_current_target = new_target
	if new_prompt != _last_prompt:
		_last_prompt = new_prompt
		interact_prompt_changed.emit(new_prompt)

func try_interact() -> void:
	if is_controls_locked or GameManager.is_paused:
		return
	if is_hiding:
		exit_hiding()
		return
	if _current_target != null and _current_target.has_method("interact"):
		_current_target.interact(self)

func enter_hiding(spot: Node, hide_pos: Vector3, look_yaw: float, spot_label: String) -> void:
	if is_hiding:
		return
	_saved_pos_before_hide = global_position
	current_hiding_spot = spot
	is_hiding = true
	is_crouching = false
	collision_shape.disabled = true
	global_position = hide_pos
	_peek_yaw_base = look_yaw
	_peek_yaw_offset = 0.0
	rotation.y = look_yaw
	_pitch = 0.0
	head.rotation.x = 0.0
	head.position.y = 1.25 if "Desk" not in spot_label else 0.58
	_play_sfx("locker", -3.0)
	SoundBus.emit_noise(hide_pos, 4.0, "hide_enter")
	hiding_state_changed.emit(true, spot_label)

func exit_hiding() -> void:
	if not is_hiding:
		return
	is_hiding = false
	collision_shape.disabled = false
	global_position = _saved_pos_before_hide
	_yaw = rotation.y
	head.position.y = STAND_CAM_Y
	var spot_label := ""
	if current_hiding_spot != null:
		spot_label = str(current_hiding_spot.get("spot_name"))
		if current_hiding_spot.has_method("on_player_exited"):
			current_hiding_spot.on_player_exited()
	current_hiding_spot = null
	_play_sfx("locker", -4.0)
	hiding_state_changed.emit(false, spot_label)

func force_ejected_by_teacher() -> void:
	if is_hiding:
		exit_hiding()

func get_visibility_factor() -> float:
	if is_hiding:
		return 0.08
	var base := 0.58 if is_crouching else 1.0
	if flashlight_on:
		base += 0.22
	return base

func teleport_to(pos: Vector3, yaw_rad: float = 0.0) -> void:
	is_hiding = false
	current_hiding_spot = null
	is_crouching = false
	collision_shape.disabled = false
	global_position = pos
	rotation.y = yaw_rad
	_yaw = yaw_rad
	_pitch = 0.0
	head.rotation.x = 0.0
	head.position.y = STAND_CAM_Y
	velocity = Vector3.ZERO
	hiding_state_changed.emit(false, "")

func open_note(title: String, body: String) -> void:
	request_open_note.emit(title, body)

func open_keypad(target_id: String, title: String, expected_code: String, on_success: Callable) -> void:
	request_open_keypad.emit(target_id, title, expected_code, on_success)

func _play_sfx(sound_name: String, base_db: float) -> void:
	if sfx_player == null:
		return
	var s := AudioBank.get_stream(sound_name)
	if s != null:
		sfx_player.stream = s
		sfx_player.volume_db = SettingsManager.get_effective_sfx_db(base_db)
		sfx_player.play()
