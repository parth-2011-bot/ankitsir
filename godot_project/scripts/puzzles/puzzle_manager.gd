class_name PuzzleManager
extends Node

## Connects dynamic clue text, power-dependent monitors, and school lighting feedback.

var computer_screen_label: Label3D = null
var computer_screen_mesh: MeshInstance3D = null
var powered_lights: Array[OmniLight3D] = []
var powered_tube_meshes: Array[MeshInstance3D] = []
var flicker_lights: Array[Dictionary] = []
var ceiling_fans: Array[Node3D] = []

var _flicker_time: float = 0.0

func _ready() -> void:
	GameManager.power_restored_changed.connect(_on_power_changed)

func apply_power_state() -> void:
	_on_power_changed(GameManager.power_restored)

func _on_power_changed(restored: bool) -> void:
	if computer_screen_mesh != null:
		computer_screen_mesh.material_override = TextureLibrary.mat_screen_on if restored else TextureLibrary.mat_screen_off
	if computer_screen_label != null:
		if restored:
			computer_screen_label.text = "GATE OVERRIDE\nCODE: " + GameManager.main_gate_code + "\nSUBMIT MANUAL FIRST"
			computer_screen_label.modulate = Color(0.55, 1.0, 0.78)
		else:
			computer_screen_label.text = "NO POWER\nCHECK 2F BREAKER"
			computer_screen_label.modulate = Color(0.45, 0.45, 0.45)

	for l in powered_lights:
		if is_instance_valid(l):
			l.visible = restored
	for m in powered_tube_meshes:
		if is_instance_valid(m):
			m.material_override = TextureLibrary.mat_tube_on if restored else TextureLibrary.mat_tube_off

func _process(delta: float) -> void:
	# Rotate Indian school ceiling fans continuously
	for fan in ceiling_fans:
		if is_instance_valid(fan):
			fan.rotate_y(delta * (3.6 if GameManager.power_restored else 0.35))

	# Subtle fluorescent tube flickering (budgeted for mobile performance)
	_flicker_time += delta
	for idx in flicker_lights.size():
		var entry: Dictionary = flicker_lights[idx]
		var l: OmniLight3D = entry.get("light")
		var base_e: float = float(entry.get("energy", 1.2))
		var seed_off: float = float(entry.get("phase", 0.0))
		if is_instance_valid(l) and l.visible:
			var wave := sin((_flicker_time * 9.5) + seed_off) * sin((_flicker_time * 23.0) + seed_off * 1.7)
			if wave > 0.72:
				l.light_energy = base_e * 0.25
			else:
				l.light_energy = base_e
