extends CanvasLayer

signal resume_requested()
signal settings_requested()
signal main_menu_requested()

@onready var btn_resume: Button = $Overlay/Panel/VBox/BtnResume
@onready var btn_settings: Button = $Overlay/Panel/VBox/BtnSettings
@onready var btn_menu: Button = $Overlay/Panel/VBox/BtnMainMenu

func _ready() -> void:
	visible = false
	btn_resume.pressed.connect(func(): resume_requested.emit())
	btn_settings.pressed.connect(func(): settings_requested.emit())
	btn_menu.pressed.connect(func(): main_menu_requested.emit())
