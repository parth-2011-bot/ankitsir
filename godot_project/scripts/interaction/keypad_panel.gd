class_name KeypadPanel
extends Interactable

## 4-digit or 3-digit code keypad for the Main Gate or Service Corridor Locker.

@export var panel_id: String = "main_gate_keypad"
@export var panel_title: String = "Main Gate Keypad"
@export var mode: String = "main_gate" # "main_gate" or "service_locker"

var is_solved: bool = false

func _ready() -> void:
	if mode == "main_gate" and GameManager.gate_keypad_unlocked:
		is_solved = true
	elif mode == "service_locker" and GameManager.unlocked_doors.has("service_locker"):
		is_solved = true

func get_prompt() -> String:
	if is_solved:
		return panel_title + " (Unlocked)"
	return "[E] Enter Code — " + panel_title

func interact(player: Node) -> void:
	if is_solved:
		GameManager.show_toast(panel_title + " is already unlocked.")
		return
	if mode == "main_gate" and not GameManager.power_restored:
		GameManager.show_toast("No power! Restore electricity at the 2nd Floor Breaker Panel.")
		return
	var expected := GameManager.main_gate_code if mode == "main_gate" else GameManager.service_locker_code
	if player.has_method("open_keypad"):
		player.open_keypad(panel_id, panel_title, expected, _on_unlocked)

func _on_unlocked() -> void:
	is_solved = true
	if mode == "main_gate":
		GameManager.gate_keypad_unlocked = true
		GameManager.save_game()
		GameManager.show_toast("Main Gate keypad disarmed!")
		GameManager.state_changed.emit()
	else:
		GameManager.mark_door_unlocked("service_locker")
		if not InventoryManager.has_item("bolt_cutters") and not GameManager.collected_pickups.has("pickup_bolt_cutters"):
			if InventoryManager.add_item("bolt_cutters"):
				GameManager.mark_pickup_collected("pickup_bolt_cutters")
				GameManager.show_toast("Locker opened! Obtained Bolt Cutters.")
			else:
				GameManager.show_toast("Locker opened! Free an inventory slot to take Bolt Cutters.")
		else:
			GameManager.show_toast("Service locker unlocked.")
