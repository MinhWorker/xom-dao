extends Control
## The guide of a new player, as `packages/bridge/src/guide.ts` gives it to the other Games: the
## screen goes dark but for what to touch, with one short line beside it. `follow` says how the table
## stands and picks the step that fits. Seen once on a device, under the same key as theirs; none with
## `?harness` or `?autoplay`, unless `?guide` asks for one, which leaves no trace.

const Style := preload("style.gd")

const PICK := "pick"
const PLAY := "play"
const GOAL := "goal"
const PASS := "pass"
const TEXTS := {
	PICK: "Chạm bài để chọn, hoặc bấm Gợi ý.",
	PLAY: "Bấm Đánh để ra bài.",
	GOAL: "Ai hết bài trước là về nhất.",
	PASS: "Đánh bài cùng kiểu mà lớn hơn, hoặc Bỏ lượt.",
}
const KEY := "xomdao:guide:tien-len"
## How far the light reaches past the spot.
const PAD := 6.0
const EDGE := 10.0
const GAP := 14.0
const PAPER := Color("#fff4dc")
const RING := Color("#ffd25e")
const DARK := """shader_type canvas_item;
uniform vec4 spots[2];
varying vec2 at;
void vertex() { at = VERTEX; }
void fragment() {
	float lit = 1000.0;
	for (int i = 0; i < 2; i++) {
		vec2 away = abs(at - spots[i].xy - spots[i].zw * 0.5) - spots[i].zw * 0.5 + 12.0;
		float far = length(max(away, 0.0)) + min(max(away.x, away.y), 0.0) - 12.0;
		lit = min(lit, spots[i].z > 0.0 ? far : 1000.0);
	}
	COLOR = vec4(0.03, 0.02, 0.055, 0.74 * smoothstep(-0.5, 0.5, lit));
}"""
const HAND := """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 54" width="44" height="54"><path d="M11 5.5a4.5 4.5 0 0 1 9 0V22c1-2.500 7-2.500 7.500.5 1.500-2 6.500-1.500 7 1.500 2-1.500 6-.5 6 3v11c0 8-5 14-13 14h-4c-5 0-8-2-10.500-6L4 33c-2-3.500 2-6.500 5-3.500l2 2z" fill="#fff" stroke="#22131f" stroke-width="3" stroke-linejoin="round"/></svg>"""

## Đồ họa thấp: the hand stands still.
var calm := false

var _on := false
var _forced := false
var _step := ""
var _seen: Dictionary = {}
## What is lit, at most two spots; a touch goes through them alone.
var _spots: Array[Rect2] = []
var _dark := ColorRect.new()
var _rings := Control.new()
var _note := PanelContainer.new()
var _text: Label
var _skip := Button.new()
var _next := Button.new()
var _hand := TextureRect.new()
var _tap: Tween


func _init() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	visible = false
	var shader := Shader.new()
	shader.code = DARK
	var material_of_dark := ShaderMaterial.new()
	material_of_dark.shader = shader
	_dark.material = material_of_dark
	_rings.draw.connect(_draw_rings)
	var image := Image.new()
	image.load_svg_from_string(HAND, 3.0)
	_hand.texture = ImageTexture.create_from_image(image)
	_hand.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_hand.size = Vector2(44.0, 54.0)
	for layer: Control in [_dark, _rings]:
		layer.set_anchors_preset(Control.PRESET_FULL_RECT)
	for node: Control in [_dark, _rings, _hand]:
		node.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_build_note()
	for node: Control in [_dark, _rings, _note, _hand]:
		add_child(node)


func _ready() -> void:
	if not OS.has_feature("web"):
		return
	_forced = bool(_js("new URLSearchParams(location.search).has('guide')"))
	_on = (
		_forced
		or bool(
			_js(
				(
					"!/[?&](harness|autoplay)\\b/.test(location.search)"
					+ " && localStorage.getItem('%s') !== 'done'" % KEY
				)
			)
		)
	)


## Shows the step for the table as it stands. `turn`: the player may move; `can_play`: the cards
## they picked can go down; `stuck`: no card of theirs can; `answering`: there is a play to beat.
## `spots` has what each step lights.
func follow(turn: bool, can_play: bool, stuck: bool, answering: bool, spots: Dictionary) -> void:
	if not _on:
		return
	var step := ""
	if not turn or _step == GOAL:
		if _seen.has(PLAY) and not _seen.has(GOAL):
			step = GOAL
	elif not _seen.has(PLAY) and not stuck:
		step = PLAY if can_play else PICK
	elif not _seen.has(PASS) and answering:
		step = PASS
	_show(step, spots)


## Nothing to tell now.
func rest() -> void:
	_show("", {})


## The player has played or passed.
func moved(step: String) -> void:
	_seen[step] = true
	if _on and _step == step:
		_show("", {})
		_check_over()


func _show(step: String, spots: Dictionary) -> void:
	var fresh := step != _step
	_step = step
	visible = step != ""
	if not visible:
		return
	_spots.clear()
	for spot: Rect2 in spots.get(step, []):
		_spots.append(spot.grow(PAD))
	var shape := _dark.material as ShaderMaterial
	var lit := PackedVector4Array()
	for i in 2:
		var spot := _spots[i] if i < _spots.size() else Rect2()
		lit.append(Vector4(spot.position.x, spot.position.y, spot.size.x, spot.size.y))
	shape.set_shader_parameter("spots", lit)
	_rings.queue_redraw()
	_text.text = TEXTS[step]
	_next.visible = step == GOAL or step == PASS
	_next.text = "Chơi thôi" if _left() == 1 else "Tiếp"
	_place_note()
	_place_hand()
	if fresh:
		_note.modulate.a = 0.0
		_note.create_tween().tween_property(_note, "modulate:a", 1.0, 0.18)


## The things still to be told: to play, what wins, to pass.
func _left() -> int:
	return [PLAY, GOAL, PASS].filter(func(it: String) -> bool: return not _seen.has(it)).size()


func _place_note() -> void:
	_note.reset_size()
	var wide := _note.get_combined_minimum_size()
	var at := (size - wide) * 0.5
	if not _spots.is_empty():
		var spot := _spots[0]
		at = spot.get_center() - wide * 0.5
		if spot.size.x > size.x * 0.5:
			at.y = spot.position.y - wide.y - GAP
		else:
			at.x = spot.position.x - wide.x - GAP
	_note.position = at.clamp(Vector2.ONE * EDGE, size - wide - Vector2.ONE * EDGE)


func _place_hand() -> void:
	if _tap:
		_tap.kill()
	_hand.visible = not _spots.is_empty() and not _next.visible
	if not _hand.visible:
		return
	var tip := _spots[0].get_center() - Vector2(12.0, 0.0)
	_hand.position = tip
	if calm:
		return
	_tap = _hand.create_tween().set_loops()
	_tap.tween_property(_hand, "position", tip + Vector2(7.0, 11.0), 0.4).set_trans(Tween.TRANS_SINE)
	_tap.tween_property(_hand, "position", tip, 0.4).set_trans(Tween.TRANS_SINE)
	_tap.tween_interval(0.12)


func _draw_rings() -> void:
	var ring := Style.box(Color(0, 0, 0, 0), 12.0, RING, 3.0)
	ring.draw_center = false
	for spot in _spots:
		_rings.draw_style_box(ring, spot)


## A touch on a lit spot goes to the table; everywhere else it stops here.
func _has_point(point: Vector2) -> bool:
	for spot in _spots:
		if spot.has_point(point):
			return false
	return true


func _on_next() -> void:
	moved(_step)


func _stop() -> void:
	for step: String in [PLAY, GOAL, PASS]:
		_seen[step] = true
	_show("", {})
	_check_over()


func _check_over() -> void:
	if _left() > 0:
		return
	_on = false
	if not _forced:
		_js("localStorage.setItem('%s', 'done')" % KEY)


## Storage can be blocked: the guide then comes back the next time.
func _js(code: String) -> Variant:
	return JavaScriptBridge.eval("(() => { try { return %s } catch { return true } })()" % code, true)


func _build_note() -> void:
	var paper := Style.box(PAPER, 12.0)
	paper.shadow_color = Color(0.03, 0.02, 0.055, 0.45)
	paper.shadow_size = 3
	paper.shadow_offset = Vector2(0.0, 4.0)
	paper.content_margin_left = 14.0
	paper.content_margin_right = 14.0
	paper.content_margin_top = 9.0
	paper.content_margin_bottom = 9.0
	_note.add_theme_stylebox_override("panel", paper)
	_text = Style.label("", 16, Style.INK)
	_text.custom_minimum_size.x = 236.0
	_text.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	var row := HBoxContainer.new()
	var gap := Control.new()
	gap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	gap.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for node: Control in [_skip, gap, _next]:
		row.add_child(node)
	var body := VBoxContainer.new()
	body.add_child(_text)
	body.add_child(row)
	_note.add_child(body)
	_skip.text = "Bỏ qua"
	_skip.pressed.connect(_stop)
	_next.pressed.connect(_on_next)
	_dress(_skip, Color(0, 0, 0, 0), Color(Style.INK, 0.65), 14, 0.0)
	_dress(_next, Color("#ffb13d"), Color("#34130a"), 16, 18.0)


func _dress(button: Button, fill: Color, ink: Color, font_size: int, margin: float) -> void:
	button.focus_mode = Control.FOCUS_NONE
	button.custom_minimum_size.y = 36.0
	button.add_theme_font_override("font", Style.plain())
	button.add_theme_font_size_override("font_size", font_size)
	for state: String in ["normal", "hover", "pressed"]:
		var style := Style.box(fill.darkened(0.1) if state == "pressed" else fill, 8.0)
		style.content_margin_left = margin
		style.content_margin_right = margin
		button.add_theme_stylebox_override(state, style)
	for key: String in ["font_color", "font_hover_color", "font_pressed_color"]:
		button.add_theme_color_override(key, ink)
