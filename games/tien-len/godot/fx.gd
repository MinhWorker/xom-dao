extends Control
## The passing effects over the table: ripples where cards land, gold leaf, sparks, a slash. Each
## is a `Bit` of `effects.webp`, all drawn in one go; with none left it stops working.

const Style := preload("style.gd")

const GOLD: Array[Color] = [Color("#ffe39a"), Color("#f2b84b"), Color("#fff4cf"), Color("#e8923a")]
const PETALS: Array[Color] = [Color("#ffd34a"), Color("#ffc02e"), Color("#ffe58a"), Color("#f59a86")]


class Bit:
	var sprite := ""
	var at := Vector2.ZERO
	var speed := Vector2.ZERO
	var gravity := 0.0
	var drag := 0.0
	var angle := 0.0
	var spin := 0.0
	var from := 0.0
	var to := 0.0
	var color := Color.WHITE
	## Seconds until it shows, then how long it lives and has lived.
	var wait := 0.0
	var life := 1.0
	var age := 0.0
	## A leaf turning in the air: its height follows its own flutter.
	var flutter := 0.0


var _bits: Array[Bit] = []


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_process(false)


func clear() -> void:
	_bits.clear()
	queue_redraw()


func _add(sprite: String, at: Vector2, from: float, to: float, life: float, color: Color) -> Bit:
	var bit := Bit.new()
	bit.sprite = sprite
	bit.at = at
	bit.from = from
	bit.to = to
	bit.life = life
	bit.color = color
	_bits.append(bit)
	set_process(true)
	return bit


## The lacquer pond ripples out from `at`: `count` rings up to `reach` wide.
func ripple(at: Vector2, reach: float, count: int = 1, wait: float = 0.0) -> void:
	for i in count:
		var ring := _add("ring", at, reach * 0.35, reach, 0.5 + float(i) * 0.08, Color("#f4d488", 0.6))
		ring.wait = wait + float(i) * 0.11


## A flash with rays behind something great.
func flash(at: Vector2, extent: float, color: Color, seconds: float = 0.5) -> void:
	_add("lamp", at, extent * 0.7, extent * 1.3, seconds * 0.7, Color(color, 0.85))
	var rays := _add("rays", at, extent * 0.6, extent * 1.5, seconds, Color(color, 0.55))
	rays.spin = 0.9


## The stroke of a chop across `at`.
func slash(at: Vector2, extent: float, wait: float) -> void:
	for i in 2:
		var stroke := _add(
			"slash", at, extent * 0.4, extent * (1.15 - float(i) * 0.1), 0.34,
			Color("#ff8a4a") if i == 0 else Color("#fffbe8")
		)
		stroke.angle = -0.42
		stroke.wait = wait + float(i) * 0.02


## Gold leaf thrown out from `at`.
func burst(at: Vector2, count: int, force: float) -> void:
	for i in count:
		var way := Vector2.from_angle(randf() * TAU)
		var bit := _add(
			"leaf" if i % 3 else "spark", at + way * 14.0, randf_range(7.0, 15.0), 3.0,
			randf_range(0.5, 1.0), GOLD.pick_random()
		)
		bit.speed = way * Vector2(1.0, 0.72) * force * randf_range(0.35, 1.0)
		bit.gravity = 190.0
		bit.drag = 2.6
		bit.angle = randf() * TAU
		bit.spin = randf_range(-8.0, 8.0)
		bit.flutter = randf_range(6.0, 13.0)


## Mai petals falling over the whole table for a winner.
func petals(room: Vector2, count: int) -> void:
	for i in count:
		var bit := _add(
			"petal", Vector2(randf() * room.x, randf_range(-60.0, -12.0)), 13.0, 13.0,
			randf_range(2.1, 3.0), PETALS.pick_random()
		)
		bit.from = randf_range(9.0, 17.0)
		bit.to = bit.from
		bit.speed = Vector2(randf_range(-26.0, 26.0), room.y * randf_range(0.3, 0.52))
		bit.angle = randf() * TAU
		bit.spin = randf_range(-2.4, 2.4)
		bit.flutter = randf_range(3.0, 6.0)
		bit.wait = randf() * 0.9


func _process(delta: float) -> void:
	# A long frame (a tab coming back) must not throw everything off at once.
	var step := minf(delta, 0.05)
	var alive: Array[Bit] = []
	for bit in _bits:
		if bit.wait > 0.0:
			bit.wait -= step
		else:
			bit.age += step
			bit.speed.y += bit.gravity * step
			bit.speed *= maxf(1.0 - bit.drag * step, 0.0)
			bit.at += bit.speed * step
			bit.angle += bit.spin * step
		if bit.age < bit.life:
			alive.append(bit)
	_bits = alive
	set_process(not _bits.is_empty())
	queue_redraw()


func _draw() -> void:
	for bit in _bits:
		if bit.wait > 0.0:
			continue
		var t := bit.age / bit.life
		var region: Rect2 = Style.SPRITES[bit.sprite]
		var wide := lerpf(bit.from, bit.to, 1.0 - (1.0 - t) * (1.0 - t))
		var extent := Vector2(wide, wide * region.size.y / region.size.x)
		var turned := cos(bit.age * bit.flutter) if bit.flutter > 0.0 else 1.0
		draw_set_transform(bit.at, bit.angle, Vector2(1.0, turned))
		draw_texture_rect_region(
			Style.EFFECTS,
			Rect2(-extent * 0.5, extent),
			region,
			Color(bit.color, bit.color.a * minf((1.0 - t) * 1.8, 1.0))
		)
