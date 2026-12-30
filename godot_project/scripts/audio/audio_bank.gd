extends Node

## Generates atmospheric horror sound effects & music procedurally as 16-bit PCM AudioStreamWAV.
## Zero missing audio files! If the user drops custom .ogg/.wav files in res://assets/audio/,
## those are loaded automatically in preference to the synthesized streams.

const SAMPLE_RATE := 22050

var streams: Dictionary = {}

func _ready() -> void:
	_build_all()

func get_stream(sound_name: String) -> AudioStream:
	if streams.has(sound_name):
		return streams[sound_name]
	return null

func _build_all() -> void:
	streams["ambient_hum"] = _load_or_build("ambient_hum", _synth_ambient_hum)
	streams["flicker_buzz"] = _load_or_build("flicker_buzz", _synth_flicker_buzz)
	streams["footstep_player"] = _load_or_build("footstep_player", _synth_footstep_player)
	streams["footstep_teacher"] = _load_or_build("footstep_teacher", _synth_footstep_teacher)
	streams["door_creak"] = _load_or_build("door_creak", _synth_door_creak)
	streams["door_locked"] = _load_or_build("door_locked", _synth_door_locked)
	streams["pickup"] = _load_or_build("pickup", _synth_pickup)
	streams["locker"] = _load_or_build("locker", _synth_locker)
	streams["switch_click"] = _load_or_build("switch_click", _synth_switch_click)
	streams["drop_clatter"] = _load_or_build("drop_clatter", _synth_drop_clatter)
	streams["suspense_music"] = _load_or_build("suspense_music", _synth_suspense_music)
	streams["chase_music"] = _load_or_build("chase_music", _synth_chase_music)
	streams["sting_caught"] = _load_or_build("sting_caught", _synth_sting_caught)
	streams["breaker_power"] = _load_or_build("breaker_power", _synth_breaker_power)

func _load_or_build(sound_name: String, builder: Callable) -> AudioStream:
	for ext in [".ogg", ".wav"]:
		var p := "res://assets/audio/" + sound_name + ext
		if ResourceLoader.exists(p):
			var custom := load(p)
			if custom is AudioStream:
				return custom
	return builder.call()

func _make_wav(samples: PackedFloat32Array, loop: bool) -> AudioStreamWAV:
	var data := PackedByteArray()
	data.resize(samples.size() * 2)
	for i in samples.size():
		var s := clampi(int(round(samples[i] * 32767.0)), -32768, 32767)
		data.encode_s16(i * 2, s)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = SAMPLE_RATE
	wav.stereo = false
	wav.data = data
	if loop:
		wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wav.loop_begin = 0
		wav.loop_end = samples.size()
	return wav

func _synth_ambient_hum() -> AudioStreamWAV:
	var dur := 3.0
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 101
	var lp := 0.0
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var drone := sin(TAU * 50.0 * t) * 0.22 + sin(TAU * 100.0 * t) * 0.08 + sin(TAU * 75.5 * t) * 0.06
		lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.04)
		var swell := 0.72 + 0.28 * sin(TAU * 0.333 * t)
		out[i] = clampf((drone + lp * 0.22) * swell * 0.45, -0.95, 0.95)
	return _make_wav(out, true)

func _synth_flicker_buzz() -> AudioStreamWAV:
	var dur := 1.2
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 202
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var buzz := sin(TAU * 120.0 * t) * 0.35 + sin(TAU * 240.0 * t) * 0.16 + sin(TAU * 360.0 * t) * 0.08
		var gate := 1.0 if sin(TAU * 7.5 * t) > -0.25 else 0.12
		out[i] = (buzz + rng.randf_range(-0.08, 0.08)) * gate * 0.32
	return _make_wav(out, true)

func _synth_footstep_player() -> AudioStreamWAV:
	var dur := 0.16
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 303
	var lp := 0.0
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var env := exp(-t * 28.0)
		lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.28)
		var thud := sin(TAU * (110.0 - 45.0 * (t / dur)) * t) * 0.45
		out[i] = clampf((thud + lp * 0.45) * env * 0.72, -0.95, 0.95)
	return _make_wav(out, false)

func _synth_footstep_teacher() -> AudioStreamWAV:
	var dur := 0.28
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 404
	var lp := 0.0
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var env := exp(-t * 16.0)
		lp = lerpf(lp, rng.randf_range(-1.0, 1.0), 0.18)
		var heel := sin(TAU * (82.0 - 38.0 * (t / dur)) * t) * 0.75
		out[i] = clampf((heel + lp * 0.36) * env * 0.88, -0.95, 0.95)
	return _make_wav(out, false)

func _synth_door_creak() -> AudioStreamWAV:
	var dur := 0.65
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var phase := 0.0
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var freq := 210.0 + 135.0 * sin(t * 9.5) + 42.0 * sin(t * 23.0)
		phase += TAU * freq / float(SAMPLE_RATE)
		var env := sin(PI * (t / dur)) * (0.6 + 0.4 * sin(t * 48.0))
		out[i] = clampf((sin(phase) * 0.45 + sin(phase * 2.02) * 0.22) * env * 0.55, -0.95, 0.95)
	return _make_wav(out, false)

func _synth_door_locked() -> AudioStreamWAV:
	var dur := 0.22
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 505
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var pulse1 := exp(-t * 42.0)
		var pulse2 := exp(-maxf(0.0, t - 0.09) * 42.0) if t >= 0.09 else 0.0
		var body := sin(TAU * 160.0 * t) * 0.45 + rng.randf_range(-0.35, 0.35)
		out[i] = clampf(body * (pulse1 + pulse2 * 0.85) * 0.65, -0.95, 0.95)
	return _make_wav(out, false)

func _synth_pickup() -> AudioStreamWAV:
	var dur := 0.24
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var f := 520.0 if t < 0.09 else 780.0
		var env := exp(-fmod(t, 0.09) * 24.0) if t < 0.18 else exp(-(t - 0.09) * 18.0)
		out[i] = sin(TAU * f * t) * env * 0.35
	return _make_wav(out, false)

func _synth_locker() -> AudioStreamWAV:
	var dur := 0.42
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 606
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var env := exp(-t * 9.0)
		var clang := sin(TAU * 310.0 * t) * 0.38 + sin(TAU * 690.0 * t) * 0.25 + sin(TAU * 1180.0 * t) * 0.12
		out[i] = clampf((clang + rng.randf_range(-0.18, 0.18) * exp(-t * 25.0)) * env * 0.65, -0.95, 0.95)
	return _make_wav(out, false)

func _synth_switch_click() -> AudioStreamWAV:
	var dur := 0.08
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 707
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var env := exp(-t * 95.0)
		out[i] = (sin(TAU * 920.0 * t) * 0.4 + rng.randf_range(-0.5, 0.5)) * env * 0.65
	return _make_wav(out, false)

func _synth_drop_clatter() -> AudioStreamWAV:
	var dur := 0.55
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 808
	var hits := [0.0, 0.16, 0.29, 0.40]
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var v := 0.0
		for h_idx in hits.size():
			var ht: float = hits[h_idx]
			if t >= ht:
				var dt := t - ht
				var amp := pow(0.62, float(h_idx))
				v += (sin(TAU * (520.0 + float(h_idx) * 90.0) * dt) * 0.45 + rng.randf_range(-0.4, 0.4)) * exp(-dt * 28.0) * amp
		out[i] = clampf(v * 0.72, -0.95, 0.95)
	return _make_wav(out, false)

func _synth_suspense_music() -> AudioStreamWAV:
	var dur := 6.0
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var root := sin(TAU * 55.0 * t) * 0.30
		var tritone := sin(TAU * 77.78 * t) * (0.14 + 0.08 * sin(TAU * 0.5 * t))
		var pulse := 0.62 + 0.38 * sin(TAU * 0.666 * t)
		var shimmer := sin(TAU * 329.63 * t) * maxf(0.0, sin(TAU * 0.333 * t)) * 0.06
		out[i] = clampf((root + tritone + shimmer) * pulse * 0.45, -0.95, 0.95)
	return _make_wav(out, true)

func _synth_chase_music() -> AudioStreamWAV:
	var dur := 2.0
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 909
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var beat := fmod(t, 0.5)
		var beat_env := exp(-beat * 14.0)
		var kick := sin(TAU * (98.0 - 52.0 * minf(beat / 0.14, 1.0)) * beat) * beat_env * 0.65
		var off := fmod(t + 0.25, 0.5)
		var screech := sin(TAU * (311.13 + 12.0 * sin(t * 24.0)) * t) * exp(-off * 8.0) * 0.18
		var bass := sin(TAU * 65.41 * t) * 0.25 + rng.randf_range(-0.08, 0.08) * beat_env
		out[i] = clampf((kick + screech + bass) * 0.62, -0.95, 0.95)
	return _make_wav(out, true)

func _synth_sting_caught() -> AudioStreamWAV:
	var dur := 1.15
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	var rng := RandomNumberGenerator.new()
	rng.seed = 999
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var env := exp(-t * 2.2)
		var cluster := sin(TAU * 138.59 * t) * 0.3 + sin(TAU * 146.83 * t) * 0.28 + sin(TAU * 523.25 * t) * 0.22 + rng.randf_range(-0.22, 0.22) * exp(-t * 6.0)
		out[i] = clampf(cluster * env * 0.85, -0.95, 0.95)
	return _make_wav(out, false)

func _synth_breaker_power() -> AudioStreamWAV:
	var dur := 0.85
	var count := int(dur * SAMPLE_RATE)
	var out := PackedFloat32Array()
	out.resize(count)
	for i in count:
		var t := float(i) / float(SAMPLE_RATE)
		var freq := 60.0 + 180.0 * (t / dur)
		var env := minf(t * 8.0, 1.0) * exp(-maxf(0.0, t - 0.18) * 3.0)
		out[i] = clampf((sin(TAU * freq * t) * 0.55 + sin(TAU * freq * 2.0 * t) * 0.22) * env * 0.7, -0.95, 0.95)
	return _make_wav(out, false)
