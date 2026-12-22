extends Control
## One playing card, from the painted sheet `cards.webp`. It moves with `move_to`, which carries
## its center, tilt and size along an arc, and turns over with `flip`.

const SHEET := preload("art/cards.webp")

## The card's own size; a smaller one on the table is a `scale`.
const SIZE := Vector2(72.0, 101.0)
## The sheet's cells, 8 across, and the card in the middle of each.
const CELL := Vector2(264.0, 374.0)
const FACE := Vector2(240.0, 337.0)
const BACK := 52
const SHADOW := 53
const GLOW := 54
const GOLD := Color("#ffcf5a")

var card := -1
var face_up := true
## Lifted by a tap: drawn with a golden glow.
var selected := false:
	set(value):
		if selected != value:
			selected = value
			queue_redraw()
## 0 bright to 1 dark: an earlier play lies in the shade of the last one.
var shade := 0.0:
	set(value):
		if shade != value:
			shade = value
			queue_redraw()
## The width factor of a turn: 1 shows the card flat, 0 edge-on.
var squash := 1.0:
	set(value):
		squash = value
		queue_redraw()
## How far above the table it is, for its shadow.
var height := 0.0:
	set(value):
		if height != value:
			height = value
			queue_redraw()

var _tween: Tween
var _from: Array = []


func _init(value: int = -1, up: bool = true) -> void:
	card = value
	face_up = up
	custom_minimum_size = SIZE
	size = SIZE
	pivot_offset = SIZE * 0.5
	mouse_filter = Control.MOUSE_FILTER_IGNORE


## Draws picture `index` of the sheet so that its card fills `rect`.
static func draw_cell(
	canvas: CanvasItem, index: int, rect: Rect2, color: Color = Color.WHITE
) -> void:
	var origin := Vector2(float(index % 8), float(index / 8)) * CELL
	var margin := rect.size * (CELL / FACE - Vector2.ONE) * 0.5
	canvas.draw_texture_rect_region(
		SHEET,
		Rect2(rect.position - margin, rect.size + margin * 2.0),
		Rect2(origin, CELL),
		color
	)


func center() -> Vector2:
	return position + SIZE * 0.5


## Puts the card at once.
func place(at: Vector2, angle: float, factor: float) -> void:
	if _tween != null:
		_tween.kill()
		_tween = null
	position = at - SIZE * 0.5
	rotation = angle
	scale = Vector2(factor, factor)
	height = 0.0


## Carries the card to `at`, tilted `angle` and sized `factor` times, over `seconds` after `delay`,
## rising by `arc` on the way; no time at all places it at once.
func move_to(
	at: Vector2, angle: float, factor: float, seconds: float, delay: float = 0.0, arc: float = 0.0
) -> void:
	if seconds <= 0.0 and delay <= 0.0:
		place(at, angle, factor)
		return
	_restart(delay)
	(
		_tween
		. tween_method(_fly.bind(at - SIZE * 0.5, angle, factor, arc), 0.0, 1.0, seconds)
		. set_trans(Tween.TRANS_CUBIC if arc <= 0.0 else Tween.TRANS_QUAD)
		. set_ease(Tween.EASE_OUT if arc <= 0.0 else Tween.EASE_IN_OUT)
	)


## Lifts the card high over the table, holds it and brings it down hard on `at`: `lift`, `hold`
## and `drop` seconds.
func slam_to(at: Vector2, angle: float, factor: float, beats: Vector3, raised: Vector2) -> void:
	_restart(0.0)
	var up := _fly.bind(raised - SIZE * 0.5, angle * 2.0, factor * 1.5, 0.0)
	_tween.tween_method(up, 0.0, 1.0, beats.x).set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	_tween.parallel().tween_property(self, "height", 1.6, beats.x)
	_tween.tween_interval(beats.y)
	_tween.tween_callback(_mark)
	var down := _fly.bind(at - SIZE * 0.5, angle, factor, 0.0)
	_tween.tween_method(down, 0.0, 1.0, beats.z).set_trans(Tween.TRANS_QUART).set_ease(
		Tween.EASE_IN
	)
	_tween.parallel().tween_property(self, "height", 0.0, beats.z).set_ease(Tween.EASE_IN)


## Jumps where it lies, `force` high, when something lands hard beside it.
func bounce(force: float) -> void:
	if _tween != null and _tween.is_running():
		return
	var turn := rotation
	var spot := position
	_restart(0.0)
	var hop := func(t: float) -> void:
		position = spot - Vector2(0.0, sin(t * PI) * force)
		rotation = turn + sin(t * TAU) * force * 0.006
		height = sin(t * PI) * force / 30.0
	_tween.tween_method(hop, 0.0, 1.0, 0.24)


## Turns the card over to `up`: it narrows to an edge, swaps faces and widens.
func flip(up: bool, seconds: float, delay: float = 0.0) -> void:
	if face_up == up:
		return
	var turn := create_tween().set_trans(Tween.TRANS_SINE)
	if delay > 0.0:
		turn.tween_interval(delay)
	turn.tween_property(self, "squash", 0.0, seconds * 0.5).set_ease(Tween.EASE_IN)
	turn.tween_callback(func() -> void: face_up = up)
	turn.tween_property(self, "squash", 1.0, seconds * 0.5).set_ease(Tween.EASE_OUT)


## Gathers the card to `heap`, turned face down, then slides it `toward` its taker and frees it.
func retire(heap: Vector2, toward: Vector2, delay: float) -> void:
	flip(false, 0.2, delay)
	_restart(delay)
	(
		_tween
		. tween_method(_fly.bind(heap - SIZE * 0.5, rotation * 0.4, scale.x * 0.9, 0.0), 0.0, 1.0, 0.2)
		. set_trans(Tween.TRANS_CUBIC)
		. set_ease(Tween.EASE_OUT)
	)
	_tween.tween_callback(_mark)
	(
		_tween
		. tween_method(_fly.bind(toward - SIZE * 0.5, rotation - 0.5, 0.3, 14.0), 0.0, 1.0, 0.26)
		. set_trans(Tween.TRANS_QUAD)
		. set_ease(Tween.EASE_IN)
	)
	_tween.parallel().tween_property(self, "modulate:a", 0.0, 0.12).set_delay(0.14)
	_tween.tween_callback(queue_free)


## Stops whatever moves it; the next leg starts from where it is by then.
func _restart(delay: float) -> void:
	if _tween != null:
		_tween.kill()
	_tween = create_tween()
	if delay > 0.0:
		_tween.tween_interval(delay)
	_tween.tween_callback(_mark)


func _mark() -> void:
	_from = [position, rotation, scale.x]


func _fly(t: float, corner: Vector2, angle: float, factor: float, arc: float) -> void:
	var rise := sin(clampf(t, 0.0, 1.0) * PI)
	position = (_from[0] as Vector2).lerp(corner, t) - Vector2(0.0, rise * arc)
	rotation = lerpf(_from[1], angle, t)
	var grown := lerpf(_from[2], factor, t) * (1.0 + rise * arc / 500.0)
	scale = Vector2(grown, grown)
	if arc > 0.0:
		height = rise * arc / 40.0


func _draw() -> void:
	var rect := Rect2(-SIZE * 0.5, SIZE)
	var flat := Vector2(maxf(squash, 0.02), 1.0)
	var fall := Vector2(0.0, 3.0 + height * 9.0).rotated(-rotation)
	draw_set_transform(SIZE * 0.5 + fall, 0.0, flat)
	draw_cell(self, SHADOW, rect.grow(6.0 + height * 5.0), Color(1, 1, 1, 0.62 - height * 0.16))
	draw_set_transform(SIZE * 0.5, 0.0, flat)
	if selected:
		draw_cell(self, GLOW, rect.grow(11.0), GOLD)
	var light := 1.0 - shade * 0.5
	draw_cell(self, card if face_up else BACK, rect, Color(light, light, light))
