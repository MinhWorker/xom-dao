extends Control
## The words on top of the table: big shouts on a brushed ribbon ("Vòng 2", "Chặt heo!"), short
## tags that float up from a seat, the error toast and the ranking board.

const Style := preload("style.gd")
const CardView := preload("card_view.gd")

const TOAST_SEC := 2.2
const ROW_STEP := 0.09

var _toast: Label
var _toast_id := 0
var _board: Control


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)


## Big words across the table at height `y` for `seconds`, on a ribbon of `ribbon`'s colour that
## is brushed in from the left.
func banner(
	text: String, font_size: int, color: Color, seconds: float, y: float, ribbon: Color = Color("#3b0f12")
) -> void:
	var holder := Control.new()
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.position = Vector2(size.x * 0.5, y)
	add_child(holder)
	var words := Style.label(text, font_size, color, true)
	words.add_theme_color_override("font_outline_color", Color("#1c0708", 0.9))
	words.add_theme_constant_override("outline_size", maxi(font_size / 6, 4))
	var extent := Style.measure(text, font_size, true)
	words.size = extent
	words.position = -extent * 0.5
	words.pivot_offset = extent * 0.5
	var stroke := TextureRect.new()
	stroke.texture = Style.sprite("ribbon")
	stroke.mouse_filter = Control.MOUSE_FILTER_IGNORE
	stroke.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	stroke.modulate = Color(ribbon, 0.9)
	var wide := Vector2(extent.x * 1.35 + 90.0, float(font_size) * 1.75)
	stroke.size = wide
	stroke.position = -wide * 0.5
	stroke.pivot_offset = Vector2(0.0, wide.y * 0.5)
	stroke.rotation = -0.02
	holder.add_child(stroke)
	holder.add_child(words)
	stroke.scale = Vector2(0.0, 0.8)
	words.scale = Vector2(1.7, 1.7)
	words.modulate.a = 0.0
	var enter := holder.create_tween().set_parallel(true)
	enter.tween_property(stroke, "scale", Vector2.ONE, 0.2).set_trans(Tween.TRANS_CUBIC).set_ease(
		Tween.EASE_OUT
	)
	enter.tween_property(words, "modulate:a", 1.0, 0.1).set_delay(0.06)
	enter.tween_property(words, "scale", Vector2.ONE, 0.26).set_delay(0.06).set_trans(
		Tween.TRANS_BACK
	).set_ease(Tween.EASE_OUT)
	var life := holder.create_tween()
	life.tween_interval(maxf(seconds - 0.22, 0.3))
	life.tween_property(holder, "modulate:a", 0.0, 0.22)
	life.parallel().tween_property(holder, "position:x", holder.position.x + 26.0, 0.22).set_ease(
		Tween.EASE_IN
	)
	life.tween_callback(holder.queue_free)


## A short tag that floats up from `at`.
func pop(text: String, color: Color, at: Vector2) -> void:
	var node := Style.label(text, 14, color)
	node.add_theme_stylebox_override("normal", _pill(Color("#07191a", 0.94), color))
	add_child(node)
	var wide := Style.measure(text, 14) + Vector2(28.0, 9.0)
	node.size = wide
	node.position = at - wide * 0.5
	node.pivot_offset = wide * 0.5
	node.scale = Vector2(0.5, 0.5)
	var drift := node.create_tween().set_parallel(true)
	drift.tween_property(node, "scale", Vector2.ONE, 0.2).set_trans(Tween.TRANS_BACK).set_ease(
		Tween.EASE_OUT
	)
	drift.tween_property(node, "position:y", node.position.y - 18.0, 1.0).set_ease(Tween.EASE_OUT)
	drift.tween_property(node, "modulate:a", 0.0, 0.3).set_delay(0.7)
	drift.chain().tween_callback(node.queue_free)


## An error from the server, centered at height `y` for a moment.
func toast(text: String, y: float) -> void:
	if _toast == null:
		_toast = Style.label("", 15, Style.TEXT)
		_toast.add_theme_stylebox_override("normal", _pill(Color("#3a1410", 0.96), Style.DANGER))
		add_child(_toast)
	_toast_id += 1
	var id := _toast_id
	_toast.text = text
	_toast.visible = true
	var wide := Style.measure(text, 15) + Vector2(28.0, 9.0)
	_toast.size = wide
	var left := (size.x - wide.x) * 0.5
	_toast.position = Vector2(left, y)
	var shake := _toast.create_tween()
	for reach: float in [-7.0, 6.0, -4.0, 0.0]:
		shake.tween_property(_toast, "position:x", left + reach, 0.05)
	await get_tree().create_timer(TOAST_SEC).timeout
	if id == _toast_id:
		_toast.visible = false


func hide_board() -> void:
	if _board != null:
		var gone := _board
		_board = null
		var leave := gone.create_tween()
		leave.tween_property(gone, "modulate:a", 0.0, 0.18)
		leave.tween_callback(gone.queue_free)


## A ranking in the middle of the table, its rows sliding in from the last place to the first.
## `heads` names the number columns; each row is `{place, name, mine, cells, picture}` with one
## cell per column. `left` holds the cards the last one was caught with, under `left_words`.
func show_board(
	title: String,
	heads: Array[String],
	rows: Array[Dictionary],
	left: Array = [],
	left_words: String = ""
) -> void:
	hide_board()
	var holder := ColorRect.new()
	holder.color = Color("#020c0d", 0.6)
	holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.set_anchors_preset(Control.PRESET_FULL_RECT)
	add_child(holder)
	_board = holder
	var column := VBoxContainer.new()
	column.add_theme_constant_override("separation", 5)
	column.mouse_filter = Control.MOUSE_FILTER_IGNORE
	holder.add_child(column)
	column.add_child(_heading(title, heads))
	for i in rows.size():
		var strip := _row(rows[i])
		column.add_child(strip)
		if is_inside_tree():
			_slide_in(strip, 0.12 + float(rows.size() - 1 - i) * ROW_STEP)
	if not left.is_empty():
		var strip := _leftover(left, left_words)
		column.add_child(strip)
		_slide_in(strip, 0.2 + float(rows.size()) * ROW_STEP)
	column.set_anchors_and_offsets_preset(Control.PRESET_CENTER, Control.PRESET_MODE_MINSIZE)
	holder.modulate.a = 0.0
	holder.create_tween().tween_property(holder, "modulate:a", 1.0, 0.2)


func _slide_in(strip: Control, delay: float) -> void:
	# The box places its rows, so what slides is the row's own content.
	var inner: Control = strip.get_child(0)
	inner.modulate.a = 0.0
	inner.position.x = 70.0
	var slide := inner.create_tween().set_parallel(true)
	slide.tween_property(inner, "modulate:a", 1.0, 0.16).set_delay(delay)
	slide.tween_property(inner, "position:x", 0.0, 0.32).set_delay(delay).set_trans(
		Tween.TRANS_BACK
	).set_ease(Tween.EASE_OUT)


const ROW := Vector2(330.0, 40.0)
const CELL := 58.0


func _heading(title: String, heads: Array[String]) -> Control:
	var strip := Control.new()
	strip.custom_minimum_size = Vector2(ROW.x, 32.0)
	strip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var words := Style.label(title, 24, Style.BRASS, true)
	words.position = Vector2(4.0, -4.0)
	strip.add_child(words)
	for i in heads.size():
		_cell(strip, heads[i], 12, Style.MUTED, heads.size() - i, 12.0)
	return strip


func _row(row: Dictionary) -> Control:
	var strip := Control.new()
	strip.custom_minimum_size = ROW
	strip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var inner := Panel.new()
	inner.size = ROW
	inner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var mine: bool = row["mine"]
	inner.add_theme_stylebox_override(
		"panel",
		Style.box(
			Color("#16443f") if mine else Color("#0a2325"),
			12.0,
			Style.BRASS if mine else Color(Style.BRASS, 0.25),
			2.0 if mine else 1.0
		)
	)
	strip.add_child(inner)
	var place := clampi(int(row["place"]), 1, 4)
	var medal := TextureRect.new()
	medal.texture = Style.sprite("medal%d" % place)
	medal.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	medal.size = Vector2(30.0, 30.0)
	medal.position = Vector2(7.0, 5.0)
	inner.add_child(medal)
	var left := 46.0
	var picture: Texture2D = row.get("picture")
	if picture != null:
		var face := Control.new()
		face.mouse_filter = Control.MOUSE_FILTER_IGNORE
		face.draw.connect(
			Style.draw_disc.bind(face, picture, Vector2(left + 13.0, 20.0), 15.0, Color.WHITE)
		)
		inner.add_child(face)
		left += 38.0
	var words := Style.label(str(row["name"]), 16, Style.BRASS if mine else Style.TEXT)
	words.position = Vector2(left, 8.0)
	words.size = Vector2(ROW.x - left - CELL * float((row["cells"] as Array).size()) - 6.0, 24.0)
	words.clip_text = true
	inner.add_child(words)
	var cells: Array = row["cells"]
	for i in cells.size():
		var color := Style.TEXT if i == cells.size() - 1 else Color("#7fe0a8")
		_cell(inner, str(cells[i]), 18, color, cells.size() - i, 7.0)
	return strip


## A number in the column `from_right` of a row.
func _cell(
	strip: Control, text: String, font_size: int, color: Color, from_right: int, top: float
) -> void:
	var cell := Style.label(text, font_size, color)
	cell.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	cell.position = Vector2(ROW.x - 14.0 - CELL * float(from_right - 1) - CELL, top)
	cell.size = Vector2(CELL, 24.0)
	strip.add_child(cell)


## The cards the last one still held, face up.
func _leftover(cards: Array, words: String) -> Control:
	var strip := Control.new()
	strip.custom_minimum_size = Vector2(ROW.x, 50.0)
	strip.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var inner := Control.new()
	inner.size = strip.custom_minimum_size
	inner.mouse_filter = Control.MOUSE_FILTER_IGNORE
	strip.add_child(inner)
	var label := Style.label(words, 13, Style.MUTED)
	label.position = Vector2(4.0, 16.0)
	label.size = Vector2(148.0, 20.0)
	label.clip_text = true
	inner.add_child(label)
	var card := Vector2(33.0, 46.3)
	var room := ROW.x - 160.0 - card.x
	var step := minf(card.x * 0.6, room / maxf(float(cards.size() - 1), 1.0))
	var fan := Control.new()
	fan.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fan.position = Vector2(156.0, 2.0)
	fan.draw.connect(
		func() -> void:
			for i in cards.size():
				CardView.draw_cell(
					fan, int(cards[i]), Rect2(Vector2(step * float(i), 0.0), card)
				)
	)
	inner.add_child(fan)
	return strip


func _pill(fill: Color, edge: Color) -> StyleBoxFlat:
	var style := Style.box(fill, 14.0, edge, 1.5)
	style.content_margin_left = 14.0
	style.content_margin_right = 14.0
	style.content_margin_top = 4.0
	style.content_margin_bottom = 5.0
	return style
