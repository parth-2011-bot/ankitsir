extends CanvasLayer

@onready var day_label: Label = $Overlay/VBox/DayLabel
@onready var message_label: Label = $Overlay/VBox/MessageLabel

var _timer: float = 0.0
var _done_callback: Callable

func _ready() -> void:
	visible = false

func show_day(day: int, message: String, on_done: Callable) -> void:
	day_label.text = "DAY %d OF %d" % [day, GameManager.MAX_DAYS]
	message_label.text = message
	_done_callback = on_done
	_timer = 2.6
	visible = true

func _process(delta: float) -> void:
	if not visible:
		return
	_timer -= delta
	if _timer <= 0.0:
		visible = false
		if _done_callback.is_valid():
			_done_callback.call()
