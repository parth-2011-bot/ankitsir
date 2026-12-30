class_name Interactable
extends Node3D

## Base reusable class for all interactive school objects.

@export var prompt_text: String = "[E] Interact"

func get_prompt() -> String:
	return prompt_text

func interact(_player: Node) -> void:
	pass
