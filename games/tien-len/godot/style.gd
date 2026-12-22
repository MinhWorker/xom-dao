extends RefCounted
## The look of the table: lacquer over jade, gold and eggshell. Palette, fonts, the sprites of
## `effects.webp` and small helpers.

const EFFECTS := preload("art/effects.webp")

const BRASS := Color("#e9bf62")
const BRASS_DARK := Color("#8a6226")
const IVORY := Color("#fbf3df")
const INK := Color("#2b1708")
const TEXT := Color("#fbf3df")
const MUTED := Color("#a9c2b6")
const PLATE := Color("#07191a", 0.88)
const DANGER := Color("#ff7a5c")
const RED := Color("#c4202c")

## Where each picture is in `effects.webp`, as `scripts/lib/tien-len-paint.js` lays them out.
const SPRITES := {
	"ring": Rect2(0, 0, 256, 256),
	"lamp": Rect2(256, 0, 256, 256),
	"rays": Rect2(512, 0, 256, 256),
	"petal": Rect2(768, 0, 128, 128),
	"leaf": Rect2(896, 0, 128, 128),
	"spark": Rect2(768, 128, 128, 128),
	"puff": Rect2(896, 128, 128, 128),
	"slash": Rect2(0, 256, 512, 128),
	"ribbon": Rect2(0, 384, 512, 128),
	"medal1": Rect2(512, 256, 128, 128),
	"medal2": Rect2(640, 256, 128, 128),
	"medal3": Rect2(768, 256, 128, 128),
	"medal4": Rect2(896, 256, 128, 128),
	"crown": Rect2(512, 384, 128, 128),
}

static var _fonts: Dictionary = {}


## The titles' face.
static func bold() -> Font:
	return _font("black", preload("fonts/latin-900.woff2"), preload("fonts/vietnamese-900.woff2"))


static func plain() -> Font:
	return _font("bold", preload("fonts/latin-800.woff2"), preload("fonts/vietnamese-800.woff2"))


## A face made of its two files, then Godot's own for any other letter of a name.
static func _font(key: String, latin: FontFile, vietnamese: FontFile) -> Font:
	if not _fonts.has(key):
		var fallbacks: Array[Font] = [vietnamese, ThemeDB.fallback_font]
		latin.fallbacks = fallbacks
		_fonts[key] = latin
	return _fonts[key]


## A rounded box: the plates, tags and buttons all come from here.
static func box(
	fill: Color, radius: float, border: Color = Color(0, 0, 0, 0), border_width: float = 0.0
) -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = fill
	style.set_corner_radius_all(int(radius))
	style.set_border_width_all(int(ceilf(border_width)))
	style.border_color = border
	style.anti_aliasing = true
	return style


## A label that ignores the mouse.
static func label(text: String, font_size: int, color: Color = TEXT, heavy: bool = false) -> Label:
	var node := Label.new()
	node.text = text
	node.mouse_filter = Control.MOUSE_FILTER_IGNORE
	node.add_theme_font_size_override("font_size", font_size)
	node.add_theme_color_override("font_color", color)
	node.add_theme_font_override("font", bold() if heavy else plain())
	return node


## How much room `text` takes. (A Label measures itself only once it is on screen.)
static func measure(text: String, font_size: int, heavy: bool = false) -> Vector2:
	var font := bold() if heavy else plain()
	return font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size)


## Draws `text` centered on `center` (its width is measured, so no Label is needed).
static func draw_centered(
	canvas: CanvasItem,
	text: String,
	center: Vector2,
	font_size: int,
	color: Color,
	heavy: bool = false
) -> void:
	var font := bold() if heavy else plain()
	var width := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x
	var ascent := font.get_ascent(font_size)
	var descent := font.get_descent(font_size)
	canvas.draw_string(
		font,
		center + Vector2(-width * 0.5, (ascent - descent) * 0.5),
		text,
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		font_size,
		color
	)


## Draws the sprite `name` in a square `extent` wide (a slash or ribbon is a quarter as tall).
static func draw_sprite(
	canvas: CanvasItem, name: String, center: Vector2, extent: float, color: Color = Color.WHITE
) -> void:
	var region: Rect2 = SPRITES[name]
	var drawn := Vector2(extent, extent * region.size.y / region.size.x)
	canvas.draw_texture_rect_region(EFFECTS, Rect2(center - drawn * 0.5, drawn), region, color)


## Draws an account picture cut to a disc. The pictures leave a margin round their own disc
## (`assets/AGENTS.md`); the computer's fills its square.
static func draw_disc(
	canvas: CanvasItem, picture: Texture2D, center: Vector2, radius: float, color: Color
) -> void:
	var points := PackedVector2Array()
	var corners := PackedVector2Array()
	for i in 40:
		var way := Vector2.from_angle(TAU * float(i) / 40.0)
		points.append(center + way * radius)
		corners.append(Vector2(0.5, 0.5) + way * 0.39)
	canvas.draw_polygon(points, PackedColorArray([color]), corners, picture)


## The sprite `name` as a texture of its own, for a node that wants one.
static func sprite(name: String) -> AtlasTexture:
	var texture := AtlasTexture.new()
	texture.atlas = EFFECTS
	texture.region = SPRITES[name]
	return texture
