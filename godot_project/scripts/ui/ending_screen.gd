extends CanvasLayer

@onready var title_label: Label = $Overlay/Panel/VBox/TitleLabel
@onready var summary_label: Label = $Overlay/Panel/VBox/SummaryLabel
@onready var btn_retry: Button = $Overlay/Panel/VBox/BtnRetry
@onready var btn_menu: Button = $Overlay/Panel/VBox/BtnMainMenu

func _ready() -> void:
	visible = false
	btn_retry.pressed.connect(func(): GameManager.start_new_game())
	btn_menu.pressed.connect(func():
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		get_tree().change_scene_to_file("res://scenes/main/main_menu.tscn")
	)

func show_game_over(reason: String) -> void:
	title_label.text = "DETENTION FOREVER"
	summary_label.text = reason
	visible = true

func show_escape(ending_type: String, days_used: int) -> void:
	if ending_type == "back_service_gate":
		title_label.text = "ESCAPED — SECRET ROUTE"
		summary_label.text = "You snapped the rusted chain on the Back Service Gate in %d day(s) and slipped into the night—leaving the Maths Lab Manual behind." % days_used
	else:
		title_label.text = "ESCAPED — MAIN GATE"
		summary_label.text = "You submitted the Maths Lab Manual, restored power, bypassed the keypad, and walked free in %d day(s)." % days_used
	visible = true
