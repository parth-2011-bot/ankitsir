extends CanvasLayer

signal closed()

@onready var title_label: Label = $Overlay/Panel/VBox/TitleLabel
@onready var display_label: Label = $Overlay/Panel/VBox/DisplayLabel
@onready var status_label: Label = $Overlay/Panel/VBox/StatusLabel
@onready var keypad_grid: GridContainer = $Overlay/Panel/VBox/KeypadGrid
@onready var btn_close: Button = $Overlay/Panel/VBox/BtnClose

var _entered: String = ""
var _expected: String = ""
var _callback: Callable

func _ready() -> void:
	visible = false
	btn_close.pressed.connect(close)
	for child in keypad_grid.get_children():
		if child is Button:
			var b := child as Button
			b.pressed.connect(func(): _on_key(b.text))

func open(title: String, expected_code: String, on_success: Callable) -> void:
	title_label.text = title
	_expected = expected_code
	_callback = on_success
	_entered = ""
	status_label.text = "Enter %d-digit code" % expected_code.length()
	_update_display()
	visible = true

func _on_key(key: String) -> void:
	if key == "CLR":
		_entered = ""
		_update_display()
		return
	if key == "OK":
		if _entered == _expected:
			if _callback.is_valid():
				_callback.call()
			close()
		else:
			status_label.text = "Wrong code. Check school clues!"
			_entered = ""
			_update_display()
		return
	if _entered.length() < _expected.length():
		_entered += key
		_update_display()

func _update_display() -> void:
	var slots := ""
	for i in _expected.length():
		if i < _entered.length():
			slots += _entered[i] + " "
		else:
			slots += "_ "
	display_label.text = slots.strip_edges()

func close() -> void:
	visible = false
	closed.emit()
