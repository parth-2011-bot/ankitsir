class_name PickupItem
extends Interactable

## Collectible key, tool, fuse, manual, battery, distraction item, or readable clue note.

@export var pickup_id: String = ""
@export var item_id: String = "battery"
@export var is_clue_note: bool = false
@export var note_title: String = "School Note"
@export_multiline var note_body: String = ""

@onready var mesh_instance: MeshInstance3D = $MeshInstance3D

func _ready() -> void:
	if not is_clue_note and pickup_id != "" and GameManager.collected_pickups.has(pickup_id):
		queue_free()
		return
	_apply_item_visual()

func _apply_item_visual() -> void:
	if mesh_instance == null:
		return
	var mat := StandardMaterial3D.new()
	if is_clue_note:
		mat.albedo_color = Color(0.90, 0.85, 0.66)
		mat.roughness = 0.9
		mat.emission_enabled = true
		mat.emission = Color(0.28, 0.24, 0.14)
		mat.emission_energy_multiplier = 0.35
	else:
		var info := ItemData.get_info(item_id)
		var col: Color = info.get("color", Color(0.85, 0.72, 0.35))
		mat.albedo_color = col
		mat.roughness = 0.42
		mat.metallic = 0.35 if str(info.get("category", "")) in ["Key", "Tool", "Distraction"] else 0.05
		mat.emission_enabled = true
		mat.emission = col.darkened(0.45)
		mat.emission_energy_multiplier = 0.45
	mesh_instance.material_override = mat

func get_prompt() -> String:
	if is_clue_note:
		return "[E] Read " + note_title
	var info := ItemData.get_info(item_id)
	return "[E] Pick up " + str(info.get("name", item_id))

func interact(player: Node) -> void:
	if is_clue_note:
		GameManager.mark_clue_read(pickup_id)
		if player.has_method("open_note"):
			player.open_note(note_title, note_body)
		return
	if InventoryManager.add_item(item_id):
		if pickup_id != "":
			GameManager.mark_pickup_collected(pickup_id)
		var s := AudioBank.get_stream("pickup")
		if s != null and player.has_node("SfxAudio"):
			var p: AudioStreamPlayer3D = player.get_node("SfxAudio")
			p.stream = s
			p.volume_db = SettingsManager.get_effective_sfx_db(-2.0)
			p.play()
		var info := ItemData.get_info(item_id)
		GameManager.show_toast("Collected: " + str(info.get("name", item_id)))
		queue_free()
	else:
		GameManager.show_toast("Inventory full! Drop an item with [G].")
