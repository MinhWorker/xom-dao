extends TextureRect
## The table: the painted lacquer, its medallion laid under the pile, and the inlaid edge. None of
## it moves, so it is drawn once per window size into a picture and shown as one.

const PAINTING := preload("art/table.webp")
const INLAY := preload("art/inlay.webp")
const Style := preload("style.gd")

## The middle of the medallion in the painting.
const MIDDLE := Vector2(960.0, 560.0)
const EDGE := 9.0

var _viewport := SubViewport.new()
var _picture := Control.new()
## Where the medallion goes on the table.
var _at := Vector2.ZERO


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	set_anchors_preset(Control.PRESET_FULL_RECT)
	expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	stretch_mode = TextureRect.STRETCH_SCALE
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_viewport.disable_3d = true
	_viewport.gui_disable_input = true
	_viewport.size_2d_override_stretch = true
	_viewport.render_target_update_mode = SubViewport.UPDATE_DISABLED
	_picture.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	_picture.texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED
	_picture.draw.connect(_paint)
	_viewport.add_child(_picture)
	add_child(_viewport)
	texture = _viewport.get_texture()


## Paints the table again for a screen of `extent`, the medallion at `middle`.
func lay(extent: Vector2, middle: Vector2) -> void:
	_at = middle
	var pixels := Vector2i(extent * get_viewport_transform().get_scale())
	_viewport.size = pixels.max(Vector2i(2, 2))
	_viewport.size_2d_override = Vector2i(extent.ceil())
	_picture.size = extent.ceil()
	_picture.queue_redraw()
	_viewport.render_target_update_mode = SubViewport.UPDATE_ONCE


func _paint() -> void:
	var room := _picture.size
	var painted := PAINTING.get_size()
	# The smallest size that covers the table with the medallion in its place.
	var factor := maxf(
		maxf(_at.x / MIDDLE.x, (room.x - _at.x) / (painted.x - MIDDLE.x)),
		maxf(_at.y / MIDDLE.y, (room.y - _at.y) / (painted.y - MIDDLE.y))
	)
	_picture.draw_texture_rect(PAINTING, Rect2(_at - MIDDLE * factor, painted * factor), false)
	_draw_edge(room)


func _draw_edge(room: Vector2) -> void:
	var shade := Color(0.0, 0.03, 0.04, 0.16)
	for i in 5:
		_picture.draw_rect(
			Rect2(Vector2.ZERO, room).grow(-EDGE - float(i) * 1.5), shade, false, 3.0
		)
	var tile := INLAY.get_size() * EDGE / INLAY.get_size().y
	for side: Array in [
		[Vector2.ZERO, 0.0, room.x],
		[Vector2(room.x, 0.0), PI * 0.5, room.y],
		[room, PI, room.x],
		[Vector2(0.0, room.y), PI * 1.5, room.y],
	]:
		var length: float = side[2]
		var repeats := maxf(roundf(length / tile.x), 1.0)
		_picture.draw_set_transform(side[0], side[1])
		_picture.draw_texture_rect_region(
			INLAY,
			Rect2(0.0, 0.0, length, EDGE),
			Rect2(0.0, 0.0, repeats * INLAY.get_size().x, INLAY.get_size().y)
		)
	_picture.draw_set_transform(Vector2.ZERO)
	for corner: Vector2 in [Vector2.ZERO, Vector2(room.x, 0.0), room, Vector2(0.0, room.y)]:
		var inward := Vector2(1.0 if corner.x == 0.0 else -1.0, 1.0 if corner.y == 0.0 else -1.0)
		var plate := Rect2(corner, inward * (EDGE + 3.0)).abs()
		_picture.draw_rect(plate, Color("#2a130c"))
		_picture.draw_rect(plate.grow(-1.0), Style.BRASS, false, 1.2)
		_picture.draw_circle(plate.get_center(), 2.0, Style.BRASS, true, -1.0, true)
