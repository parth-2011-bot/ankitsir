extends Node

## Central spatial sound event bus so player actions, doors, and dropped objects notify the Teacher AI.

signal noise_emitted(world_position: Vector3, loudness: float, source_tag: String)

func emit_noise(world_position: Vector3, loudness: float, source_tag: String = "sound") -> void:
	noise_emitted.emit(world_position, loudness, source_tag)
