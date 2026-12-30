class_name SchoolDoor
extends Interactable

## Hinged classroom/office door with optional key lock, 3D creak audio, and AI noise emission.

@export var door_id: String = "door"
@export var door_title: String = "Door"
@export var required_key_id: String = ""
@export var open_angle_degrees: float = 88.0

@onready var hinge: Node3D = $Hinge
@onready var audio: AudioStreamPlayer3D = $AudioPlayer

var is_open: bool = false
var is_locked: bool = false
var _closed_rot_y: float = 0.0
var _target_rot_y: float = 0.0

func _ready() -> void:
	_closed_rot_y = hinge.rotation.y if hinge != null else 0.0
	_target_rot_y = _closed_rot_y
	if required_key_id != "" and not GameManager.unlocked_doors.has(door_id):
		is_locked = true

func get_prompt() -> String:
	if is_locked:
		var info := ItemData.get_info(required_key_id)
		return "[E] Unlock " + door_title + " (" + str(info.get("name", required_key_id)) + ")"
	return "[E] Close " + door_title if is_open else "[E] Open " + door_title

func interact(_player: Node) -> void:
	if is_locked:
		if InventoryManager.has_item(required_key_id):
			is_locked = false
			GameManager.mark_door_unlocked(door_id)
			GameManager.show_toast("Unlocked " + door_title + ".")
			_toggle_door()
		else:
			_play("door_locked", -1.0)
			SoundBus.emit_noise(global_position, 6.5, "door_rattle")
			var info := ItemData.get_info(required_key_id)
			GameManager.show_toast("Locked. Needs: " + str(info.get("name", required_key_id)))
		return
	_toggle_door()

func _toggle_door() -> void:
	is_open = not is_open
	_target_rot_y = _closed_rot_y + (deg_to_rad(open_angle_degrees) if is_open else 0.0)
	_play("door_creak", -2.0)
	SoundBus.emit_noise(global_position, 10.5, "door_creak")

func _process(delta: float) -> void:
	if hinge != null:
		hinge.rotation.y = lerp_angle(hinge.rotation.y, _target_rot_y, 6.5 * delta)

func _play(sound_name: String, base_db: float) -> void:
	if audio == null:
		return
	var s := AudioBank.get_stream(sound_name)
	if s != null:
		audio.stream = s
		audio.volume_db = SettingsManager.get_effective_sfx_db(base_db)
		audio.play()
