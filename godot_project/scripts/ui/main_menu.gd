extends Control

## Main Menu scene controller with New Game, Continue, Settings, and Quit.

@onready var btn_new_game: Button = $CenterContainer/Panel/VBox/BtnNewGame
@onready var btn_continue: Button = $CenterContainer/Panel/VBox/BtnContinue
@onready var btn_settings: Button = $CenterContainer/Panel/VBox/BtnSettings
@onready var btn_quit: Button = $CenterContainer/Panel/VBox/BtnQuit
@onready var settings_menu: CanvasLayer = $SettingsMenu
@onready var info_label: Label = $CenterContainer/Panel/VBox/InfoLabel

func _ready() -> void:
	Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
	btn_continue.disabled = not GameManager.has_save_file()
	btn_new_game.pressed.connect(_on_new_game)
	btn_continue.pressed.connect(_on_continue)
	btn_settings.pressed.connect(_on_settings)
	btn_quit.pressed.connect(_on_quit)
	settings_menu.closed.connect(_on_settings_closed)
	_refresh_info()

func _refresh_info() -> void:
	var mode_str := "Mobile Touch" if SettingsManager.should_use_mobile_controls() else "PC Keyboard/Mouse"
	info_label.text = "Difficulty: %s  |  Controls: %s" % [SettingsManager.get_difficulty_label(), mode_str]

func _on_new_game() -> void:
	GameManager.start_new_game()

func _on_continue() -> void:
	GameManager.continue_game()

func _on_settings() -> void:
	settings_menu.open()

func _on_settings_closed() -> void:
	_refresh_info()

func _on_quit() -> void:
	get_tree().quit()
