extends Node

## Manages player inventory, usage, and dropping items that make noise to lure the teacher.

signal inventory_changed()
signal item_picked_up(item_id: String, item_name: String)
signal item_dropped(item_id: String)
signal battery_used(amount: float)

const MAX_SLOTS := 10

var items: Array[String] = []
var selected_index: int = -1

func clear() -> void:
	items.clear()
	selected_index = -1
	inventory_changed.emit()

func add_item(item_id: String) -> bool:
	if items.size() >= MAX_SLOTS:
		return false
	items.append(item_id)
	if selected_index < 0:
		selected_index = 0
	var info := ItemData.get_info(item_id)
	item_picked_up.emit(item_id, str(info.get("name", item_id)))
	inventory_changed.emit()
	return true

func has_item(item_id: String) -> bool:
	return items.has(item_id)

func remove_item(item_id: String) -> bool:
	var idx := items.find(item_id)
	if idx < 0:
		return false
	items.remove_at(idx)
	if items.is_empty():
		selected_index = -1
	elif selected_index >= items.size():
		selected_index = items.size() - 1
	inventory_changed.emit()
	return true

func use_selected() -> bool:
	if selected_index < 0 or selected_index >= items.size():
		return false
	var item_id := items[selected_index]
	if item_id == "battery":
		remove_item("battery")
		battery_used.emit(55.0)
		return true
	return false

func get_selected_id() -> String:
	if selected_index < 0 or selected_index >= items.size():
		return ""
	return items[selected_index]

func drop_selected(drop_pos: Vector3) -> String:
	if selected_index < 0 or selected_index >= items.size():
		return ""
	var item_id := items[selected_index]
	var info := ItemData.get_info(item_id)
	if not bool(info.get("droppable", true)):
		return ""
	remove_item(item_id)
	var loudness := 18.0 if item_id == "steel_tiffin" else 10.5
	SoundBus.emit_noise(drop_pos, loudness, "drop_" + item_id)
	item_dropped.emit(item_id)
	return item_id

func serialize() -> Array[String]:
	return items.duplicate()

func deserialize(data: Array) -> void:
	items.clear()
	for entry in data:
		items.append(str(entry))
	selected_index = 0 if not items.is_empty() else -1
	inventory_changed.emit()
