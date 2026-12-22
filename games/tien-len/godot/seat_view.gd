extends Control
## A player's plate: their picture in a gold ring that is also the turn clock, their name, points
## and cards left. The cards of the others fan out from behind it, one back for each. `show_state`
## sets what it says; each part is drawn again only when its own part changes.

const Style := preload("style.gd")
const CardView := preload("card_view.gd")

const SIZE := Vector2(158.0, 50.0)
const DISC := Vector2(25.0, 25.0)
const RADIUS := 21.0
const PLACES: Array[String] = ["", "Nhất", "Nhì", "Ba", "Bét"]
const LATE := 0.25

var display_name := ""
var tint := Color.WHITE
var mine := false
## The fan opens below the plate instead of above it.
var hangs := false
## Đồ họa thấp: no pulsing.
var calm := false
var picture: Texture2D:
	set(value):
		picture = value
		queue_redraw()

var count := 0
var points := 0
## 1-4 once the seat has emptied its hand this round.
var place := 0
var passed := false
var active := false
## The deal is over: only then is a single card a warning.
var playing := false
## The turn clock, 1 down to 0; below 0 there is none.
var clock := -1.0

var _fan := Control.new()
var _ring := Control.new()
var _tag := Label.new()
var _alarm: Tween
var _plate := Style.box(Style.PLATE, SIZE.y * 0.5, Color(Style.BRASS, 0.3), 1.0)
var _plate_active := Style.box(Color("#0d2b29", 0.96), SIZE.y * 0.5, Style.BRASS, 2.0)


func _init() -> void:
	custom_minimum_size = SIZE
	size = SIZE
	pivot_offset = SIZE * 0.5
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for style: StyleBoxFlat in [_plate, _plate_active]:
		style.shadow_color = Color(0, 0, 0, 0.35)
		style.shadow_size = 5
		style.shadow_offset = Vector2(0, 3)
	for part: Control in [_fan, _ring]:
		part.mouse_filter = Control.MOUSE_FILTER_IGNORE
		part.size = SIZE
		add_child(part)
	_fan.show_behind_parent = true
	_fan.draw.connect(_draw_fan)
	_ring.draw.connect(_draw_ring)
	_tag.add_theme_font_override("font", Style.plain())
	_tag.add_theme_font_size_override("font_size", 11)
	_tag.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_tag.visible = false
	add_child(_tag)


## Shows how the seat stands now; `state` holds any of count, points, place, passed, active and
## playing.
func show_state(state: Dictionary) -> void:
	var fan := count != int(state.get("count", count)) or passed != bool(state.get("passed", passed))
	var before := [count, points, place, passed, active, playing]
	count = int(state.get("count", count))
	points = int(state.get("points", points))
	place = int(state.get("place", place))
	passed = bool(state.get("passed", passed))
	active = bool(state.get("active", active))
	playing = bool(state.get("playing", playing))
	if before == [count, points, place, passed, active, playing]:
		return
	if fan:
		_fan.queue_redraw()
	if before[4] != active:
		clock = -1.0
	if before[2] == 0 and place > 0:
		_swell(1.14)
	_update_tag()
	queue_redraw()
	_ring.queue_redraw()


## Moves the clock's hand; it is drawn again only when it has moved visibly.
func show_clock(value: float) -> void:
	if value < 0.0 and clock < 0.0:
		return
	if value >= 0.0 and clock >= 0.0 and absf(value - clock) < 0.004:
		return
	clock = value
	_ring.queue_redraw()


## The word under the plate: passed, or down to the last card ("báo").
func _update_tag() -> void:
	var warns := playing and count == 1 and place == 0
	var text := "Báo!" if warns else ("Bỏ lượt" if passed and place == 0 else "")
	if text == "":
		_tag.visible = false
	elif not _tag.visible or _tag.text != text:
		_tag.text = text
		var fill := Style.DANGER if warns else Color("#24403d")
		var style := Style.box(fill, 8.0, Color(0, 0, 0, 0.4), 1.0)
		style.content_margin_left = 8.0
		style.content_margin_right = 8.0
		style.content_margin_top = 0.0
		style.content_margin_bottom = 1.0
		_tag.add_theme_stylebox_override("normal", style)
		_tag.add_theme_color_override("font_color", Style.INK if warns else Style.TEXT)
		_tag.visible = true
		var wide := Style.measure(text, 11) + Vector2(16.0, 1.0)
		_tag.size = wide
		_tag.position = Vector2(SIZE.x - wide.x - 14.0, SIZE.y - 9.0)
		_tag.pivot_offset = wide * 0.5
		_tag.scale = Vector2(0.4, 0.4)
		_tag.create_tween().tween_property(_tag, "scale", Vector2.ONE, 0.24).set_trans(
			Tween.TRANS_BACK
		).set_ease(Tween.EASE_OUT)
		if warns and not calm:
			_sound_alarm()


## The plate flares red a few times: this player is about to go out.
func _sound_alarm() -> void:
	if _alarm != null:
		_alarm.kill()
	_alarm = create_tween().set_loops(3)
	_alarm.tween_property(self, "modulate", Color(1.5, 0.95, 0.85), 0.16)
	_alarm.tween_property(self, "modulate", Color.WHITE, 0.3)


func _swell(factor: float) -> void:
	if calm:
		return
	var grow := create_tween().set_ease(Tween.EASE_OUT)
	grow.tween_property(self, "scale", Vector2(factor, factor), 0.16).set_trans(Tween.TRANS_BACK)
	grow.tween_property(self, "scale", Vector2.ONE, 0.34).set_trans(Tween.TRANS_CUBIC)


## Where cards leave the hand from, and are dealt to.
func hand_spot() -> Vector2:
	if mine:
		return position + SIZE * 0.5
	return position + Vector2(SIZE.x * 0.56, SIZE.y + 4.0 if hangs else -4.0)


func _draw() -> void:
	draw_style_box(_plate_active if active else _plate, Rect2(Vector2.ZERO, SIZE))
	var light := 1.0 if active or mine else 0.86
	draw_circle(DISC, RADIUS + 1.0, tint.darkened(0.25), true, -1.0, true)
	if picture != null:
		Style.draw_disc(self, picture, DISC, RADIUS, Color(light, light, light))
	else:
		var initial := display_name.substr(0, 1).to_upper()
		Style.draw_centered(self, initial if initial != "" else "?", DISC, 20, Style.INK, true)
	var left := 54.0
	draw_string(
		Style.plain(),
		Vector2(left, 21.0),
		display_name,
		HORIZONTAL_ALIGNMENT_LEFT,
		SIZE.x - left - 14.0,
		13,
		Color(Style.TEXT, light)
	)
	var under := left
	if place > 0:
		under += _words(PLACES[place], under, Style.BRASS) + 8.0
	else:
		CardView.draw_cell(self, CardView.BACK, Rect2(under + 1.0, 26.5, 10.0, 14.0))
		var color := Style.DANGER if playing and count == 1 else Style.TEXT
		under += 15.0 + _words(str(count), under + 15.0, color) + 9.0
	under += _words(str(points), under, Style.BRASS) + 3.0
	_words("điểm", under, Style.MUTED)


func _words(text: String, left: float, color: Color) -> float:
	draw_string(
		Style.plain(), Vector2(left, 38.0), text, HORIZONTAL_ALIGNMENT_LEFT, -1, 12, color
	)
	return Style.plain().get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x


func _draw_ring() -> void:
	var edge := Style.BRASS if active else Color(Style.BRASS, 0.45)
	if clock >= 0.0:
		_ring.draw_arc(DISC, RADIUS + 1.5, 0.0, TAU, 40, Color(0, 0, 0, 0.55), 4.0, true)
		var ink := Style.DANGER if clock < LATE else Style.BRASS
		_ring.draw_arc(
			DISC, RADIUS + 1.5, -PI * 0.5, -PI * 0.5 + TAU * clock, 40, ink, 3.6, true
		)
	else:
		_ring.draw_arc(DISC, RADIUS + 0.5, 0.0, TAU, 40, edge, 2.0, true)
	if place > 0:
		Style.draw_sprite(_ring, "medal%d" % place, DISC + Vector2(15.0, 14.0), 22.0)
	if place == 1:
		_ring.draw_set_transform(DISC + Vector2(-9.0, -20.0), -0.34)
		Style.draw_sprite(_ring, "crown", Vector2.ZERO, 25.0)
		_ring.draw_set_transform(Vector2.ZERO)


## The cards in hand, held in a fan behind the plate.
func _draw_fan() -> void:
	if mine or count == 0:
		return
	var card := Vector2(30.0, 42.0)
	var step := minf(0.105, 1.0 / float(maxi(count, 1)))
	var down := PI if hangs else 0.0
	var pivot := Vector2(SIZE.x * 0.56, SIZE.y + 26.0 if not hangs else -26.0)
	var light := 0.55 if passed else 1.0
	for i in count:
		var lean := (float(i) - float(count - 1) * 0.5) * step
		_fan.draw_set_transform(pivot, down + (lean if not hangs else -lean))
		CardView.draw_cell(
			_fan,
			CardView.BACK,
			Rect2(Vector2(-card.x * 0.5, -100.0 + (9.0 if passed else 0.0)), card),
			Color(light, light, light)
		)
	_fan.draw_set_transform(Vector2.ZERO)
