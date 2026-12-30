extends CanvasLayer

## Minimal, immersive HUD: Day counter, stamina/battery bars, context prompt, objective hint, danger vignette.

@onready var day_label: Label = $Root/TopLeft/DayLabel
@onready var objective_label: Label = $Root/TopLeft/ObjectiveLabel
@onready var interact_label: Label = $Root/InteractPrompt
@onready var toast_label: Label = $Root/ToastLabel
@onready var hiding_label: Label = $Root/HidingBanner
@onready var stamina_bar: ProgressBar = $Root/BottomCenter/Bars/StaminaBar
@onready var battery_bar: ProgressBar = $Root/BottomCenter/Bars/BatteryBar
@onready var crouch_label: Label = $Root/BottomCenter/StatusRow/CrouchLabel
@onready var light_label: Label = $Root/BottomCenter/StatusRow/LightLabel
@onready var danger_vignette: ColorRect = $Root/DangerVignette

var _toast_timer: float = 0.0

func _ready() -> void:
	toast_label.visible = false
	interact_label.visible = false
	hiding_label.visible = false
	set_day(GameManager.current_day)
	GameManager.state_changed.connect(_refresh_objective)
	InventoryManager.inventory_changed.connect(_refresh_objective)
	_refresh_objective()

func _refresh_objective() -> void:
	if objective_label != null:
		objective_label.text = GameManager.get_objective_summary()

func set_day(day: int) -> void:
	if day_label != null:
		day_label.text = "DAY %d / %d" % [day, GameManager.MAX_DAYS]

func set_interact_prompt(text: String) -> void:
	if interact_label == null:
		return
	interact_label.text = text
	interact_label.visible = text != ""

func set_stamina(current: float, max_val: float) -> void:
	if stamina_bar != null:
		stamina_bar.max_value = max_val
		stamina_bar.value = current

func set_battery(current: float, max_val: float) -> void:
	if battery_bar != null:
		battery_bar.max_value = max_val
		battery_bar.value = current

func set_flashlight_state(is_on: bool) -> void:
	if light_label != null:
		light_label.text = "Light: ON" if is_on else "Light: OFF"

func set_crouch_state(is_crouching: bool) -> void:
	if crouch_label != null:
		crouch_label.text = "Crouching" if is_crouching else "Standing"

func set_hiding_state(is_hiding: bool, spot_name: String) -> void:
	if hiding_label != null:
		hiding_label.visible = is_hiding
		hiding_label.text = "HIDING — " + spot_name + "  (Press E / Interact to exit)"

func set_danger_level(level: float) -> void:
	if danger_vignette != null:
		var a := clampf(level * 0.42, 0.0, 0.42)
		danger_vignette.color = Color(0.55, 0.04, 0.05, a)

func show_toast(text: String) -> void:
	if toast_label == null:
		return
	toast_label.text = text
	toast_label.visible = true
	_toast_timer = 4.2

func _process(delta: float) -> void:
	if _toast_timer > 0.0:
		_toast_timer -= delta
		if _toast_timer <= 0.0 and toast_label != null:
			toast_label.visible = false
