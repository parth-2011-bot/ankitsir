extends CanvasLayer

signal closed()

@onready var opt_difficulty: OptionButton = $Overlay/Panel/VBox/Grid/OptDifficulty
@onready var opt_graphics: OptionButton = $Overlay/Panel/VBox/Grid/OptGraphics
@onready var opt_controls: OptionButton = $Overlay/Panel/VBox/Grid/OptControls
@onready var sld_render_scale: HSlider = $Overlay/Panel/VBox/Grid/SldRenderScale
@onready var sld_mouse: HSlider = $Overlay/Panel/VBox/Grid/SldMouse
@onready var sld_touch: HSlider = $Overlay/Panel/VBox/Grid/SldTouch
@onready var sld_btn_scale: HSlider = $Overlay/Panel/VBox/Grid/SldBtnScale
@onready var sld_master: HSlider = $Overlay/Panel/VBox/Grid/SldMaster
@onready var sld_sfx: HSlider = $Overlay/Panel/VBox/Grid/SldSfx
@onready var sld_music: HSlider = $Overlay/Panel/VBox/Grid/SldMusic
@onready var btn_save: Button = $Overlay/Panel/VBox/Actions/BtnSave
@onready var btn_close: Button = $Overlay/Panel/VBox/Actions/BtnClose

func _ready() -> void:
	visible = false
	opt_difficulty.clear()
	for label in ["Easy", "Normal", "Hard", "Nightmare"]:
		opt_difficulty.add_item(label)
	opt_graphics.clear()
	for label in ["Low (Best Mobile FPS)", "Medium (Balanced)", "High (Desktop Quality)"]:
		opt_graphics.add_item(label)
	opt_controls.clear()
	for label in ["Auto Detect", "PC (Keyboard + Mouse)", "Mobile (Touch Controls)"]:
		opt_controls.add_item(label)

	btn_save.pressed.connect(_save_and_close)
	btn_close.pressed.connect(close)

func open() -> void:
	opt_difficulty.selected = SettingsManager.difficulty
	opt_graphics.selected = SettingsManager.graphics_quality
	opt_controls.selected = SettingsManager.control_mode
	sld_render_scale.value = SettingsManager.render_scale
	sld_mouse.value = SettingsManager.mouse_sensitivity * 1000.0
	sld_touch.value = SettingsManager.touch_sensitivity * 1000.0
	sld_btn_scale.value = SettingsManager.mobile_button_scale
	sld_master.value = SettingsManager.master_volume
	sld_sfx.value = SettingsManager.sfx_volume
	sld_music.value = SettingsManager.music_volume
	visible = true

func _save_and_close() -> void:
	SettingsManager.difficulty = opt_difficulty.selected
	SettingsManager.graphics_quality = opt_graphics.selected
	SettingsManager.control_mode = opt_controls.selected
	SettingsManager.render_scale = sld_render_scale.value
	SettingsManager.mouse_sensitivity = sld_mouse.value / 1000.0
	SettingsManager.touch_sensitivity = sld_touch.value / 1000.0
	SettingsManager.mobile_button_scale = sld_btn_scale.value
	SettingsManager.master_volume = sld_master.value
	SettingsManager.sfx_volume = sld_sfx.value
	SettingsManager.music_volume = sld_music.value
	SettingsManager.apply_all()
	SettingsManager.save_settings()
	close()

func close() -> void:
	visible = false
	closed.emit()
