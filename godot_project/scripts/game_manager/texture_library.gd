extends Node

## Generates lightweight procedural textures authentic to an Indian school environment.
## Runs once at startup with small texture sizes (128x128 - 256x256) for fast mobile & laptop performance.

var mat_terrazzo: StandardMaterial3D
var mat_classroom_floor: StandardMaterial3D
var mat_wall_upper: StandardMaterial3D
var mat_wall_dado: StandardMaterial3D
var mat_ceiling: StandardMaterial3D
var mat_teak: StandardMaterial3D
var mat_dark_wood: StandardMaterial3D
var mat_metal_almirah: StandardMaterial3D
var mat_metal_dark: StandardMaterial3D
var mat_chalkboard: StandardMaterial3D
var mat_whiteboard: StandardMaterial3D
var mat_noticeboard: StandardMaterial3D
var mat_tube_on: StandardMaterial3D
var mat_tube_off: StandardMaterial3D
var mat_tile_washroom: StandardMaterial3D
var mat_concrete: StandardMaterial3D
var mat_book_blue: StandardMaterial3D
var mat_book_red: StandardMaterial3D
var mat_bag_canvas: StandardMaterial3D
var mat_rust_iron: StandardMaterial3D
var mat_screen_on: StandardMaterial3D
var mat_screen_off: StandardMaterial3D

var _initialized := false

func _ready() -> void:
	ensure_initialized()

func ensure_initialized() -> void:
	if _initialized:
		return
	_initialized = true

	var rng := RandomNumberGenerator.new()
	rng.seed = 40179

	# Classic Indian mosaic terrazzo corridor floor
	var terrazzo_tex := _make_terrazzo_texture(128, Color(0.50, 0.50, 0.46), rng)
	mat_terrazzo = _make_mat(terrazzo_tex, 0.65, 0.04, true, 0.42)

	# Darker cement classroom floor
	var class_tex := _make_terrazzo_texture(128, Color(0.39, 0.41, 0.39), rng)
	mat_classroom_floor = _make_mat(class_tex, 0.78, 0.02, true, 0.48)

	# Weathered cream distemper upper wall
	var upper_tex := _make_plaster_texture(128, Color(0.73, 0.72, 0.65), 0.045, rng)
	mat_wall_upper = _make_mat(upper_tex, 0.94, 0.0, true, 0.35)

	# Classic muted green-slate lower dado wall
	var dado_tex := _make_plaster_texture(128, Color(0.29, 0.39, 0.34), 0.04, rng)
	mat_wall_dado = _make_mat(dado_tex, 0.86, 0.0, true, 0.35)

	# Slightly stained concrete ceiling
	var ceil_tex := _make_plaster_texture(128, Color(0.64, 0.65, 0.63), 0.06, rng)
	mat_ceiling = _make_mat(ceil_tex, 0.96, 0.0, true, 0.25)

	# Warm scratched teak wood (benches & classroom doors)
	var teak_tex := _make_wood_texture(128, Color(0.38, 0.24, 0.13), Color(0.26, 0.16, 0.08), rng)
	mat_teak = _make_mat(teak_tex, 0.74, 0.0, false, 1.0)

	var dwood_tex := _make_wood_texture(128, Color(0.25, 0.16, 0.10), Color(0.16, 0.10, 0.06), rng)
	mat_dark_wood = _make_mat(dwood_tex, 0.78, 0.0, false, 1.0)

	# Godrej-style steel grey-green almirah cupboard
	mat_metal_almirah = StandardMaterial3D.new()
	mat_metal_almirah.albedo_color = Color(0.30, 0.37, 0.35)
	mat_metal_almirah.metallic = 0.45
	mat_metal_almirah.roughness = 0.52

	mat_metal_dark = StandardMaterial3D.new()
	mat_metal_dark.albedo_color = Color(0.18, 0.21, 0.23)
	mat_metal_dark.metallic = 0.6
	mat_metal_dark.roughness = 0.46

	mat_rust_iron = StandardMaterial3D.new()
	mat_rust_iron.albedo_color = Color(0.30, 0.20, 0.16)
	mat_rust_iron.metallic = 0.55
	mat_rust_iron.roughness = 0.78

	# Dusty green chalkboard
	var chalk_tex := _make_chalkboard_texture(256, 128, rng)
	mat_chalkboard = _make_mat(chalk_tex, 0.94, 0.0, false, 1.0)

	mat_whiteboard = StandardMaterial3D.new()
	mat_whiteboard.albedo_color = Color(0.84, 0.87, 0.87)
	mat_whiteboard.roughness = 0.28

	var notice_tex := _make_noticeboard_texture(128, rng)
	mat_noticeboard = _make_mat(notice_tex, 0.92, 0.0, false, 1.0)

	mat_tube_on = StandardMaterial3D.new()
	mat_tube_on.albedo_color = Color(0.88, 0.95, 1.0)
	mat_tube_on.emission_enabled = true
	mat_tube_on.emission = Color(0.75, 0.89, 1.0)
	mat_tube_on.emission_energy_multiplier = 2.6

	mat_tube_off = StandardMaterial3D.new()
	mat_tube_off.albedo_color = Color(0.38, 0.42, 0.44)
	mat_tube_off.roughness = 0.35

	var tile_tex := _make_tile_texture(128, Color(0.56, 0.62, 0.60), Color(0.38, 0.42, 0.42))
	mat_tile_washroom = _make_mat(tile_tex, 0.45, 0.05, true, 0.6)

	var conc_tex := _make_plaster_texture(128, Color(0.35, 0.36, 0.37), 0.07, rng)
	mat_concrete = _make_mat(conc_tex, 0.92, 0.0, true, 0.4)

	mat_book_blue = StandardMaterial3D.new()
	mat_book_blue.albedo_color = Color(0.18, 0.29, 0.50)
	mat_book_blue.roughness = 0.82

	mat_book_red = StandardMaterial3D.new()
	mat_book_red.albedo_color = Color(0.56, 0.16, 0.15)
	mat_book_red.roughness = 0.78

	mat_bag_canvas = StandardMaterial3D.new()
	mat_bag_canvas.albedo_color = Color(0.19, 0.23, 0.31)
	mat_bag_canvas.roughness = 0.9

	mat_screen_on = StandardMaterial3D.new()
	mat_screen_on.albedo_color = Color(0.12, 0.32, 0.26)
	mat_screen_on.emission_enabled = true
	mat_screen_on.emission = Color(0.24, 0.78, 0.56)
	mat_screen_on.emission_energy_multiplier = 1.6

	mat_screen_off = StandardMaterial3D.new()
	mat_screen_off.albedo_color = Color(0.06, 0.07, 0.08)
	mat_screen_off.roughness = 0.25

func _make_mat(tex: Texture2D, roughness: float, metallic: float, triplanar: bool, scale: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_texture = tex
	m.roughness = roughness
	m.metallic = metallic
	if triplanar:
		m.uv1_triplanar = true
		m.uv1_scale = Vector3(scale, scale, scale)
	return m

func _make_terrazzo_texture(size: int, base: Color, rng: RandomNumberGenerator) -> ImageTexture:
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	for y in size:
		for x in size:
			var n := rng.randf_range(-0.035, 0.035)
			var c := Color(
				clampf(base.r + n, 0.0, 1.0),
				clampf(base.g + n, 0.0, 1.0),
				clampf(base.b + n, 0.0, 1.0),
				1.0
			)
			# Subtle grid grout lines
			if x % 64 == 0 or y % 64 == 0:
				c = c.darkened(0.22)
			img.set_pixel(x, y, c)
	# Terrazzo stone chips
	for i in 220:
		var px := rng.randi_range(1, size - 2)
		var py := rng.randi_range(1, size - 2)
		var chip := base.lightened(0.28) if i % 3 == 0 else (base.darkened(0.25) if i % 3 == 1 else Color(0.68, 0.64, 0.56))
		img.set_pixel(px, py, chip)
		if rng.randf() > 0.5:
			img.set_pixel(px + 1, py, chip)
	return ImageTexture.create_from_image(img)

func _make_plaster_texture(size: int, base: Color, variation: float, rng: RandomNumberGenerator) -> ImageTexture:
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	for y in size:
		var grad := sin(float(y) / float(size) * PI * 2.0) * 0.015
		for x in size:
			var n := rng.randf_range(-variation, variation) + grad
			img.set_pixel(x, y, Color(
				clampf(base.r + n, 0.0, 1.0),
				clampf(base.g + n, 0.0, 1.0),
				clampf(base.b + n, 0.0, 1.0),
				1.0
			))
	return ImageTexture.create_from_image(img)

func _make_wood_texture(size: int, a: Color, b: Color, rng: RandomNumberGenerator) -> ImageTexture:
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	for y in size:
		var streak := 0.5 + 0.5 * sin(float(y) * 0.28 + rng.randf_range(-0.2, 0.2))
		for x in size:
			var t := clampf(streak + rng.randf_range(-0.08, 0.08) + 0.08 * sin(float(x) * 0.08), 0.0, 1.0)
			img.set_pixel(x, y, a.lerp(b, t))
	return ImageTexture.create_from_image(img)

func _make_tile_texture(size: int, tile_col: Color, grout_col: Color) -> ImageTexture:
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	for y in size:
		for x in size:
			if x % 32 <= 1 or y % 32 <= 1:
				img.set_pixel(x, y, grout_col)
			else:
				img.set_pixel(x, y, tile_col)
	return ImageTexture.create_from_image(img)

func _make_chalkboard_texture(w: int, h: int, rng: RandomNumberGenerator) -> ImageTexture:
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	var base := Color(0.10, 0.20, 0.14)
	for y in h:
		for x in w:
			var dust := rng.randf_range(0.0, 0.045)
			var wipe := 0.03 * exp(-pow((float(y) - float(h) * 0.52) / 28.0, 2.0))
			img.set_pixel(x, y, Color(
				clampf(base.r + dust + wipe, 0.0, 1.0),
				clampf(base.g + dust + wipe, 0.0, 1.0),
				clampf(base.b + dust + wipe, 0.0, 1.0),
				1.0
			))
	# Faint chalk lines resembling math equations/diagrams
	for line in 5:
		var ly := 22 + line * 18
		for lx in range(18, w - 34):
			if rng.randf() > 0.28 and (lx % 29) > 4:
				img.set_pixel(lx, ly + rng.randi_range(-1, 1), Color(0.76, 0.80, 0.76))
	return ImageTexture.create_from_image(img)

func _make_noticeboard_texture(size: int, rng: RandomNumberGenerator) -> ImageTexture:
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	for y in size:
		for x in size:
			var n := rng.randf_range(-0.06, 0.06)
			img.set_pixel(x, y, Color(0.45 + n, 0.30 + n, 0.18 + n))
	# Pinned white/yellow school circular notices
	var sheets := [
		Rect2i(12, 14, 34, 42),
		Rect2i(54, 18, 28, 36),
		Rect2i(88, 12, 30, 44),
		Rect2i(22, 66, 40, 44),
		Rect2i(72, 64, 42, 46),
	]
	for idx in sheets.size():
		var r: Rect2i = sheets[idx]
		var paper := Color(0.86, 0.84, 0.76) if idx % 2 == 0 else Color(0.88, 0.81, 0.56)
		for y in range(r.position.y, r.end.y):
			for x in range(r.position.x, r.end.x):
				var is_line := (y - r.position.y) > 8 and (y % 6 == 0) and (x > r.position.x + 4) and (x < r.end.x - 4)
				img.set_pixel(x, y, Color(0.28, 0.28, 0.30) if is_line else paper)
	return ImageTexture.create_from_image(img)

func make_sign_texture(label_text: String, bg_color: Color = Color(0.11, 0.16, 0.22), text_color: Color = Color(0.92, 0.88, 0.72)) -> ImageTexture:
	# Clean compact plaque backing (text is rendered via 3D Label3D for razor sharpness!)
	var img := Image.create(64, 32, false, Image.FORMAT_RGBA8)
	for y in 32:
		for x in 64:
			var border := x < 2 or x >= 62 or y < 2 or y >= 30
			img.set_pixel(x, y, text_color.darkened(0.25) if border else bg_color)
	return ImageTexture.create_from_image(img)
