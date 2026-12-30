class_name BreakerPanel
extends Interactable

## 2nd Floor Storage Room electrical breaker panel requiring 2 ceramic fuses.

@export var panel_name: String = "Main Electrical Breaker"

func get_prompt() -> String:
	if GameManager.power_restored:
		return "Breaker Panel (Power Online)"
	return "[E] Insert Fuse / Flip Breaker (%d/2)" % GameManager.fuses_installed

func interact(player: Node) -> void:
	if GameManager.power_restored:
		GameManager.show_toast("Power is already running throughout the school.")
		return
	if GameManager.install_fuse():
		if player.has_node("SfxAudio"):
			var p: AudioStreamPlayer3D = player.get_node("SfxAudio")
			p.stream = AudioBank.get_stream("breaker_power" if GameManager.power_restored else "switch_click")
			p.volume_db = SettingsManager.get_effective_sfx_db(0.0)
			p.play()
