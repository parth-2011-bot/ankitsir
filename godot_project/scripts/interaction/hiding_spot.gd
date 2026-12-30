class_name HidingSpot
extends Interactable

## Classroom steel almirah, locker, storage cabinet, or under-desk hiding spot.

@export var spot_name: String = "Almirah Cupboard"
@export var hide_offset: Vector3 = Vector3(0.0, 0.0, 0.0)
@export var peek_yaw_offset_deg: float = 0.0

var is_occupied: bool = false

func get_prompt() -> String:
	return "[E] Exit " + spot_name if is_occupied else "[E] Hide in " + spot_name

func interact(player: Node) -> void:
	if is_occupied:
		if player.has_method("exit_hiding"):
			player.exit_hiding()
		return
	is_occupied = true
	var hide_pos := global_position + global_transform.basis * hide_offset
	var look_yaw := global_rotation.y + deg_to_rad(peek_yaw_offset_deg)
	if player.has_method("enter_hiding"):
		player.enter_hiding(self, hide_pos, look_yaw, spot_name)

func on_player_exited() -> void:
	is_occupied = false
