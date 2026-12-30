class_name EscapeTrigger
extends Interactable

## Handles both the Standard Main Gate Escape and the Alternative Back Service Gate Escape.

@export var route: String = "main_gate" # "main_gate" or "back_service_gate"

func get_prompt() -> String:
	if route == "main_gate":
		if GameManager.gate_padlock_unlocked and GameManager.gate_keypad_unlocked and GameManager.manual_submitted:
			return "[E] Escape Through Main Gate"
		return "[E] Inspect Main Gate Lock"
	else:
		if InventoryManager.has_item("bolt_cutters") and InventoryManager.has_item("crowbar"):
			return "[E] Break Chain & Escape (Back Gate)"
		return "[E] Inspect Chained Back Service Gate"

func interact(_player: Node) -> void:
	if route == "main_gate":
		if not GameManager.gate_padlock_unlocked:
			if InventoryManager.has_item("gate_key"):
				GameManager.gate_padlock_unlocked = true
				GameManager.save_game()
				GameManager.show_toast("Unlocked the heavy padlock on the Main Gate!")
			else:
				GameManager.show_toast("Needs: Main Gate Padlock Key (Principal's Office).")
				return
		if not GameManager.power_restored:
			GameManager.show_toast("Electronic lock offline. Restore electricity on the 2nd Floor.")
			return
		if not GameManager.gate_keypad_unlocked:
			GameManager.show_toast("Enter the 4-digit code on the adjacent Main Gate Keypad.")
			return
		if not GameManager.manual_submitted:
			GameManager.show_toast("Submit your Maths Lab Manual at the Reception Drop Box first.")
			return
		GameManager.trigger_escape("main_gate")
	else:
		if InventoryManager.has_item("bolt_cutters") and InventoryManager.has_item("crowbar"):
			SoundBus.emit_noise(global_position, 24.0, "chain_snap")
			GameManager.trigger_escape("back_service_gate")
		elif not InventoryManager.has_item("bolt_cutters"):
			GameManager.show_toast("Rusted chain too thick. Needs Bolt Cutters (Ground Corridor Service Locker).")
		else:
			GameManager.show_toast("Gate frame jammed! Use an Iron Crowbar (2nd Floor Storage Room) with the cutters.")
