class_name DrawerContainer
extends Interactable

## Openable teacher desk drawer or steel cupboard that reveals a hidden key, fuse, or clue.

@export var container_name: String = "Desk Drawer"
@export var contained_item_id: String = ""
@export var contained_pickup_id: String = ""
@export var is_clue: bool = false
@export var clue_title: String = "Note"
@export_multiline var clue_body: String = ""

var is_opened: bool = false
var _item_taken: bool = false

func _ready() -> void:
	if not is_clue and contained_pickup_id != "" and GameManager.collected_pickups.has(contained_pickup_id):
		_item_taken = true
		is_opened = true

func get_prompt() -> String:
	if not is_opened:
		return "[E] Open " + container_name
	if is_clue:
		return "[E] Read " + clue_title
	if contained_item_id != "" and not _item_taken:
		var info := ItemData.get_info(contained_item_id)
		return "[E] Take " + str(info.get("name", contained_item_id))
	return container_name + " (Empty)"

func interact(player: Node) -> void:
	if not is_opened:
		is_opened = true
		SoundBus.emit_noise(global_position, 5.5, "drawer_open")
		if player.has_node("SfxAudio"):
			var p: AudioStreamPlayer3D = player.get_node("SfxAudio")
			p.stream = AudioBank.get_stream("door_creak")
			p.volume_db = SettingsManager.get_effective_sfx_db(-5.0)
			p.play()
		if is_clue:
			GameManager.show_toast("Found a folded note inside " + container_name + ".")
		elif contained_item_id != "" and not _item_taken:
			var info := ItemData.get_info(contained_item_id)
			GameManager.show_toast("Found " + str(info.get("name", contained_item_id)) + "!")
		else:
			GameManager.show_toast(container_name + " is empty.")
		return

	if is_clue:
		if player.has_method("open_note"):
			player.open_note(clue_title, clue_body)
		return

	if contained_item_id != "" and not _item_taken:
		if InventoryManager.add_item(contained_item_id):
			_item_taken = true
			if contained_pickup_id != "":
				GameManager.mark_pickup_collected(contained_pickup_id)
			var info := ItemData.get_info(contained_item_id)
			GameManager.show_toast("Collected: " + str(info.get("name", contained_item_id)))
		else:
			GameManager.show_toast("Inventory full! Drop an item with [G].")
