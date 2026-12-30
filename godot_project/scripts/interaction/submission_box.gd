class_name SubmissionBox
extends Interactable

## Reception Drop Box for submitting the recovered Maths Lab Manual.

func get_prompt() -> String:
	if GameManager.manual_submitted:
		return "Lab Manual Submitted (Stamped)"
	if InventoryManager.has_item("maths_manual"):
		return "[E] Submit Maths Lab Manual"
	return "[E] Maths Lab Manual Drop Box"

func interact(player: Node) -> void:
	if GameManager.submit_maths_manual():
		if player.has_node("SfxAudio"):
			var p: AudioStreamPlayer3D = player.get_node("SfxAudio")
			p.stream = AudioBank.get_stream("pickup")
			p.volume_db = SettingsManager.get_effective_sfx_db(-1.0)
			p.play()
