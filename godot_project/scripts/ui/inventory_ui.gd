extends CanvasLayer

## Touch-friendly Inventory interface showing items, categories, descriptions, Use, and Drop actions.

signal closed()

@onready var item_list: ItemList = $Overlay/Panel/VBox/Body/ItemList
@onready var name_label: Label = $Overlay/Panel/VBox/Body/Detail/ItemName
@onready var cat_label: Label = $Overlay/Panel/VBox/Body/Detail/ItemCategory
@onready var desc_label: Label = $Overlay/Panel/VBox/Body/Detail/ItemDesc
@onready var btn_use: Button = $Overlay/Panel/VBox/Body/Detail/Actions/BtnUse
@onready var btn_drop: Button = $Overlay/Panel/VBox/Body/Detail/Actions/BtnDrop
@onready var btn_close: Button = $Overlay/Panel/VBox/Header/BtnClose
@onready var slots_label: Label = $Overlay/Panel/VBox/Header/SlotsLabel

func _ready() -> void:
	visible = false
	btn_close.pressed.connect(close)
	btn_use.pressed.connect(_on_use)
	btn_drop.pressed.connect(_on_drop)
	item_list.item_selected.connect(_on_item_selected)
	InventoryManager.inventory_changed.connect(_refresh)

func open() -> void:
	visible = true
	_refresh()

func close() -> void:
	visible = false
	closed.emit()

func _refresh() -> void:
	item_list.clear()
	slots_label.text = "%d / %d Slots" % [InventoryManager.items.size(), InventoryManager.MAX_SLOTS]
	for item_id in InventoryManager.items:
		var info := ItemData.get_info(item_id)
		var label := str(info.get("name", item_id))
		item_list.add_item(label)
		var idx := item_list.item_count - 1
		item_list.set_item_custom_fg_color(idx, info.get("color", Color.WHITE))
	if InventoryManager.items.is_empty():
		name_label.text = "Inventory Empty"
		cat_label.text = ""
		desc_label.text = "Explore classrooms, desks, drawers, and cupboards to collect keys, tools, fuses, and your Maths Lab Manual."
		btn_use.disabled = true
		btn_drop.disabled = true
	else:
		var sel := clampi(InventoryManager.selected_index, 0, InventoryManager.items.size() - 1)
		InventoryManager.selected_index = sel
		item_list.select(sel)
		_show_detail(InventoryManager.items[sel])

func _on_item_selected(index: int) -> void:
	InventoryManager.selected_index = index
	if index >= 0 and index < InventoryManager.items.size():
		_show_detail(InventoryManager.items[index])

func _show_detail(item_id: String) -> void:
	var info := ItemData.get_info(item_id)
	name_label.text = str(info.get("name", item_id))
	cat_label.text = str(info.get("category", "Item"))
	desc_label.text = str(info.get("description", ""))
	btn_use.disabled = not bool(info.get("usable", false))
	btn_drop.disabled = not bool(info.get("droppable", true))

func _on_use() -> void:
	InventoryManager.use_selected()

func _on_drop() -> void:
	var players := get_tree().get_nodes_in_group("player")
	if not players.is_empty() and players[0].has_method("drop_current_item"):
		players[0].drop_current_item()
