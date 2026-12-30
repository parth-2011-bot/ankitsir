extends CanvasLayer

## Dedicated multi-touch Android/Mobile controls:
## Bottom-left virtual joystick, right-half camera look swipe zone, large ergonomic action buttons.

signal inventory_pressed()
signal pause_pressed()

@onready var root_control: Control = $Root
@onready var joystick_base: Control = $Root/JoystickBase
@onready var joystick_knob: Control = $Root/JoystickBase/Knob
@onready var btn_interact: Button = $Root/RightButtons/BtnInteract
@onready var btn_crouch: Button = $Root/RightButtons/BtnCrouch
@onready var btn_sprint: Button = $Root/RightButtons/BtnSprint
@onready var btn_flashlight: Button = $Root/RightButtons/BtnFlashlight
@onready var btn_inventory: Button = $Root/TopRight/BtnInventory
@onready var btn_pause: Button = $Root/TopRight/BtnPause

var _player: PlayerController = null
var _joy_touch_id: int = -1
var _look_touch_id: int = -1
var _joy_radius: float = 68.0
var _joy_center: Vector2 = Vector2.ZERO

func _ready() -> void:
	btn_interact.pressed.connect(func(): if _player: _player.try_interact())
	btn_crouch.pressed.connect(func(): if _player: _player.toggle_crouch())
	btn_flashlight.pressed.connect(func(): if _player: _player.toggle_flashlight())
	btn_sprint.button_down.connect(func(): if _player: _player.set_mobile_sprint(true))
	btn_sprint.button_up.connect(func(): if _player: _player.set_mobile_sprint(false))
	btn_inventory.pressed.connect(func(): inventory_pressed.emit())
	btn_pause.pressed.connect(func(): pause_pressed.emit())

	SettingsManager.control_mode_changed.connect(_apply_visibility)
	SettingsManager.settings_changed.connect(_apply_layout)
	_apply_visibility(SettingsManager.should_use_mobile_controls())
	_apply_layout()

func connect_player(p: PlayerController) -> void:
	_player = p

func _apply_visibility(is_mobile: bool) -> void:
	visible = is_mobile

func _apply_layout() -> void:
	if joystick_base != null:
		joystick_base.position = Vector2(
			42.0 + SettingsManager.mobile_joystick_offset_x,
			get_viewport().get_visible_rect().size.y - 210.0 + SettingsManager.mobile_joystick_offset_y
		)
		joystick_base.scale = Vector2.ONE * SettingsManager.mobile_button_scale
	var right_box := $Root/RightButtons as Control
	if right_box != null:
		right_box.scale = Vector2.ONE * SettingsManager.mobile_button_scale

func _input(event: InputEvent) -> void:
	if not visible or GameManager.is_paused or _player == null:
		return

	var screen_w := get_viewport().get_visible_rect().size.x

	if event is InputEventScreenTouch:
		var touch := event as InputEventScreenTouch
		if touch.pressed:
			var joy_rect := joystick_base.get_global_rect().grow(36.0)
			if joy_rect.has_point(touch.position) and _joy_touch_id == -1:
				_joy_touch_id = touch.index
				_joy_center = joystick_base.get_global_rect().get_center()
				_update_joystick(touch.position)
			elif touch.position.x > screen_w * 0.42 and _look_touch_id == -1:
				_look_touch_id = touch.index
		else:
			if touch.index == _joy_touch_id:
				_joy_touch_id = -1
				_reset_joystick()
			elif touch.index == _look_touch_id:
				_look_touch_id = -1

	elif event is InputEventScreenDrag:
		var drag := event as InputEventScreenDrag
		if drag.index == _joy_touch_id:
			_update_joystick(drag.position)
		elif drag.index == _look_touch_id:
			_player.apply_look_delta(drag.relative, SettingsManager.touch_sensitivity)

func _update_joystick(touch_pos: Vector2) -> void:
	var offset := touch_pos - _joy_center
	var max_r := _joy_radius * SettingsManager.mobile_button_scale
	if offset.length() > max_r:
		offset = offset.normalized() * max_r
	var norm := offset / maxf(max_r, 1.0)
	if _player != null:
		_player.set_mobile_move(norm)
	if joystick_knob != null:
		var local_center := joystick_base.size * 0.5
		joystick_knob.position = local_center + (offset / maxf(SettingsManager.mobile_button_scale, 0.5)) - joystick_knob.size * 0.5

func _reset_joystick() -> void:
	if _player != null:
		_player.set_mobile_move(Vector2.ZERO)
	if joystick_knob != null:
		joystick_knob.position = (joystick_base.size - joystick_knob.size) * 0.5
