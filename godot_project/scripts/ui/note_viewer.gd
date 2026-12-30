extends CanvasLayer

signal closed()

@onready var title_label: Label = $Overlay/Panel/VBox/TitleLabel
@onready var body_label: Label = $Overlay/Panel/VBox/BodyLabel
@onready var btn_close: Button = $Overlay/Panel/VBox/BtnClose

func _ready() -> void:
	visible = false
	btn_close.pressed.connect(close)

func show_note(title: String, body: String) -> void:
	title_label.text = title
	body_label.text = body
	visible = true

func close() -> void:
	visible = false
	closed.emit()
