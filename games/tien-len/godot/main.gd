extends Control
## The Godot client of Tiến Lên (`games/tien-len/server`). It draws a Match from the server's
## `view` (your own hand and how many cards the others hold) and sends `play {cards}` and `pass`.
##
## Every screen is a function of one `view`: `_apply_view` puts each card where the view says,
## and a card that moves tweens there. The server applies the computer's moves one after another
## with no pause, so `match:state` pushes wait in `_queue` and `_present` shows them one by one,
## each held for as long as a person needs to follow it. An `init` (reconnect, replay) drops
## the queue and redraws at once. The player's own play is shown at the tap (`_show_own_play`), and
## taken back if the server refuses it. Nothing is drawn while nothing moves
## (`low_processor_mode` in project.godot), so animate with tweens that end. `--autoplay` (after `--`, or `?autoplay` on the web page) plays
## by itself, for headless runs.

const Rules := preload("rules.gd")
const Style := preload("style.gd")
const CardView := preload("card_view.gd")
const SeatView := preload("seat_view.gd")
const Overlay := preload("overlay.gd")
const TableView := preload("table_view.gd")
const Effects := preload("fx.gd")
const Guide := preload("guide.gd")

const SOUNDS := {
	"bomb": preload("sounds/bomb.wav"),
	"card-play": preload("sounds/card-play.wav"),
	"card-select": preload("sounds/card-select.wav"),
	"combo": preload("sounds/combo.wav"),
	"deal": preload("sounds/deal.wav"),
	"flip": preload("sounds/flip.wav"),
	"last-card": preload("sounds/last-card.wav"),
	"lose": preload("sounds/lose.wav"),
	"pass": preload("sounds/pass.wav"),
	"special-cut": preload("sounds/special-cut.wav"),
	"special-hand": preload("sounds/special-hand.wav"),
	"tick": preload("sounds/tick.wav"),
	"trick-clear": preload("sounds/trick-clear.wav"),
	"turn": preload("sounds/turn.wav"),
	"whoosh": preload("sounds/whoosh.wav"),
	"win": preload("sounds/win.wav"),
}
## Where each seat sits, from the player's own (bottom) round the table, by how many play.
## Play goes anticlockwise: the next seat is on your right.
const SLOTS := {
	1: ["bottom"],
	2: ["bottom", "top"],
	3: ["bottom", "right", "left"],
	4: ["bottom", "right", "top", "left"],
}
const TINTS: Array[Color] = [
	Color("#e3b25a"),
	Color("#6fb3a2"),
	Color("#d27b66"),
	Color("#8f9fd6"),
]

## The deal on screen (seconds), as `DEAL` and `INTRO` in `server/game/model.ts`: the server
## starts play when both are over.
const DEAL_SHUFFLE := 0.76
const DEAL_STEP := 0.028
const DEAL_FLY := 0.24
const DEAL_FLIP := 0.22
const INTRO_ROUND := 1.2
const INTRO_LEAD := 1.2
## `TURN_MS` in model.ts: the clock runs only with two or more people at the table.
const TURN_SECONDS := 20.0
## How long a move stays on screen before the next one: the player's own, and the others'.
const HOLD_OWN := 0.15
const HOLD_PLAY := 0.7
const HOLD_PASS := 0.5
const HOLD_BIG := 0.5
const MOVE_SEC := 0.28
const LIFT := 26.0
## A big play is lifted high, held and brought down (seconds).
const SLAM := Vector3(0.2, 0.1, 0.11)
## The cards of a set land one after another, this far apart but all within `SPREAD_MAX`.
const SPREAD := 0.032
const SPREAD_MAX := 0.2
## A drag upward past this many pixels picks the selection up to throw it on the table.
const THROW_START := 16.0
## The clock ticks in the player's last seconds.
const TICK_FROM := 5.0
## The play and pass buttons. `scripts/e2e.mjs` taps them and the hand by this layout (`_hand_slot`,
## `_layout_buttons`): change them together.
const BUTTON := Vector2(132.0, 46.0)
const DECK_SCALE := 0.62
const DONE_AFTER_STANDINGS := 3.4
## The bus of the sound effects, set to the Hub's `effects` level.
const EFFECTS_BUS := "Effects"

var _me := -1
var _seats: Array = []
var _match_id := ""
var _view: Dictionary = {}
var _queue: Array[Dictionary] = []
var _busy := false
var _epoch := 0
var _pending := false
var _done_sent := false
var _autoplay := false
var _turn_key := ""
var _turn_since := 0
var _cards: Dictionary = {}
var _selected: Dictionary = {}
var _seat_views: Array[SeatView] = []
var _seat_count := 0
var _players: Dictionary = {}
## Đồ họa thấp: no shaking or pulsing.
var _low := false
## The view under the player's own play while the server has not answered it; empty otherwise.
var _confirmed: Dictionary = {}
## How the newest play comes down: its `cards`, and whether it is `big`.
var _landing: Dictionary = {}
## The account pictures, by avatar id.
var _pictures: Dictionary = {}
var _ticked := -1

var _table := TableView.new()
## The pool of light on whoever's turn it is.
var _lamp := TextureRect.new()
var _seat_layer := Control.new()
var _card_layer := Control.new()
var _fx := Control.new()
var _effects := Effects.new()
## Ripples and rays, under the cards.
var _pond := Effects.new()
var _overlay := Overlay.new()
var _guide := Guide.new()
var _play_button := Button.new()
var _pass_button := Button.new()
var _hint_button := Button.new()
## Where Gợi ý is in its list, for the table as it stands (`_hint_key`).
var _hint_index := 0
var _hint_key := ""
## A drag across the hand selects (true) or puts down (false) the cards it passes over.
var _drag_select := true
var _dragging := false
var _press_at := Vector2.ZERO
var _press_card := -1
var _throwing := false
var _hovered := -1
var _pass_glows := false
var _turn_label: Label
var _round_label: Label


func _ready() -> void:
	_autoplay = "--autoplay" in OS.get_cmdline_user_args()
	if OS.has_feature("web"):
		_autoplay = bool(
			JavaScriptBridge.eval("new URLSearchParams(location.search).has('autoplay')", true)
		)
	clip_contents = true
	mouse_filter = Control.MOUSE_FILTER_STOP
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	add_child(_table)
	_build_lamp()
	for layer: Control in [_pond, _seat_layer, _card_layer, _fx, _effects]:
		layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
		layer.set_anchors_preset(Control.PRESET_FULL_RECT)
		add_child(layer)
	_effects.z_index = 200
	_build_buttons()
	add_child(_overlay)
	_overlay.z_index = 1000
	add_child(_guide)
	_guide.z_index = 1001
	if AudioServer.get_bus_index(EFFECTS_BUS) < 0:
		AudioServer.add_bus()
		AudioServer.set_bus_name(AudioServer.bus_count - 1, EFFECTS_BUS)
		AudioServer.set_bus_send(AudioServer.bus_count - 1, "Master")
	for sound: String in SOUNDS:
		var player := AudioStreamPlayer.new()
		player.stream = SOUNDS[sound]
		player.bus = EFFECTS_BUS
		add_child(player)
		_players[sound] = player
	XomdaoBridge.inited.connect(_on_init)
	XomdaoBridge.message_received.connect(_on_message)
	XomdaoBridge.settings_changed.connect(_apply_settings)
	resized.connect(_relayout)
	mouse_exited.connect(_hover.bind(-1))
	_table.lay(size, _pile_center())
	_refresh_buttons()
	XomdaoBridge.announce_ready()


func _process(_delta: float) -> void:
	if not _clock_runs():
		return
	var turn := int(_view["turn"])
	var elapsed := float(Time.get_ticks_msec() - _turn_since) / 1000.0
	for seat in _seat_views.size():
		_seat_views[seat].show_clock(
			clampf(1.0 - elapsed / TURN_SECONDS, 0.0, 1.0) if seat == turn else -1.0
		)
	var left := ceili(TURN_SECONDS - elapsed)
	if turn == _me and left <= TICK_FROM and left > 0 and left != _ticked:
		_ticked = left
		_sfx("tick")


## The turn clock shows when it runs on the server: a trick under way, two or more people.
func _clock_runs() -> bool:
	if _view.is_empty() or _busy or _view.get("phase") != "play":
		return false
	var people := 0
	for seat: Variant in _seats:
		if seat is Dictionary and not bool((seat as Dictionary).get("bot", false)):
			people += 1
	return people >= 2


# ---------------------------------------------------------------------------------------------
# Bridge


func _on_init(init: Dictionary) -> void:
	_epoch += 1
	_busy = false
	_queue.clear()
	_confirmed = {}
	_landing = {}
	_throwing = false
	_effects.clear()
	_pond.clear()
	_pending = false
	_done_sent = false
	_overlay.hide_board()
	_clear_cards()
	_selected.clear()
	_view = {}
	init = _whole(init)
	var settings: Variant = init.get("settings")
	if settings is Dictionary:
		_apply_settings(settings)
	var player: Dictionary = init.get("player", {})
	var room: Dictionary = init.get("room", {})
	_seats = room.get("seats", [])
	_me = -1
	for seat in _seats.size():
		if str((_seats[seat] as Dictionary).get("id", "")) == str(player.get("id", "")):
			_me = seat
	_build_seats(_seats.size())
	var match_state: Variant = init.get("match")
	if match_state is Dictionary and not (match_state as Dictionary).is_empty():
		_snap(match_state)
	else:
		_light(-1)
		_refresh_buttons()


func _on_message(event: String, data: Variant) -> void:
	if event != "match:state" or not data is Dictionary:
		return
	var push: Dictionary = data
	var id := str(push.get("matchId", ""))
	if id != _match_id:
		_match_id = id
		_done_sent = false
	var status := str(push.get("status", "playing"))
	var view: Variant = push.get("view")
	if not view is Dictionary and status != "over":
		return
	(
		_queue
		. append(
			{
				"view": _whole(view) if view is Dictionary else {},
				"result": _whole(push.get("result")),
			}
		)
	)
	_pump()


## JSON numbers arrive as floats; the view holds only whole numbers, so make them ints (an
## `Array.find` of a seat in `out` would not match 1.0).
func _whole(value: Variant) -> Variant:
	if value is float:
		return int(value)
	if value is Array:
		var list: Array = []
		for item: Variant in value:
			list.append(_whole(item))
		return list
	if value is Dictionary:
		var table: Dictionary = {}
		for key: Variant in value:
			table[key] = _whole(value[key])
		return table
	return value


## The Hub's `effects` level and Đồ họa (volume and mute are already on the Master bus).
func _apply_settings(settings: Dictionary) -> void:
	if settings.has("effects"):
		var bus := AudioServer.get_bus_index(EFFECTS_BUS)
		AudioServer.set_bus_volume_db(bus, linear_to_db(float(settings["effects"])))
	if settings.has("graphics"):
		_low = str(settings["graphics"]) == "low"
		_guide.calm = _low
		for seat_view in _seat_views:
			seat_view.calm = _low


## Shows the queued pushes one by one.
func _pump() -> void:
	if _busy:
		return
	_busy = true
	_refresh_buttons()
	var epoch := _epoch
	while not _queue.is_empty() and epoch == _epoch:
		var item: Dictionary = _queue.pop_front()
		await _present(item["view"], item["result"], epoch)
	if epoch == _epoch:
		_busy = false
		_turn_since = Time.get_ticks_msec()
		_refresh_buttons()


## Waits `seconds` (shorter while the queue is long); false when an `init` arrived meanwhile.
func _pause(seconds: float, epoch: int) -> bool:
	var hurry := 0.25 if _queue.size() >= 3 else 1.0
	if seconds * hurry > 0.0:
		await get_tree().create_timer(seconds * hurry).timeout
	return epoch == _epoch


# ---------------------------------------------------------------------------------------------
# Presenting a push


func _present(view: Dictionary, result: Variant, epoch: int) -> void:
	_pending = false
	if view.is_empty():
		await _present_over(result, epoch)
		return
	var shown := _view
	var prev := shown if _confirmed.is_empty() else _confirmed
	var fresh := shown.is_empty() or int(view["round"]) != int(shown["round"])
	if not fresh and not _confirmed.is_empty():
		if (view["played"] as Array).size() < (shown["played"] as Array).size():
			# Pushed before the server had the player's own play, which is on the table already.
			_confirmed = view
			_pending = true
			return
	_confirmed = {}
	if fresh and view.get("phase") == "deal":
		await _present_deal(view, epoch)
		return
	if fresh:
		_snap(view)
		return
	var count: int = (view["counts"] as Array).size()
	var plays: Array = view["played"]
	var added := plays.size() - (shown["played"] as Array).size()
	var answered := (shown["played"] as Array).size() - (prev["played"] as Array).size()
	var trick_over := int(view["trick"]) != int(prev["trick"])
	var passes: Array[int] = []
	for seat in count:
		if bool((view["passed"] as Array)[seat]) and not bool((prev["passed"] as Array)[seat]):
			passes.append(seat)
	if trick_over and added + answered == 0 and int(prev["turn"]) >= 0:
		# The pass that ends a trick is wiped from the view along with the others.
		passes.append(int(prev["turn"]))
	var hold := 0.0
	for seat in passes:
		if seat < _seat_views.size():
			_seat_views[seat].show_state({"passed": true, "active": false})
		_sfx("pass")
		hold = HOLD_PASS
	if trick_over and added + answered > 0:
		# Nobody is left to answer this play: show it before it is swept away.
		if added > 0:
			hold = _show_play(_unanswered(view, prev), shown)
		else:
			hold = HOLD_PLAY
	if trick_over and hold > 0.0 and not await _pause(hold, epoch):
		return
	if added > 0 and not trick_over:
		hold = _show_play(view, shown)
	else:
		hold = 0.0 if trick_over else hold
		_apply_view(view, true)
	if trick_over:
		_sfx("trick-clear")
	hold += _announce_hands(view, prev)
	if _my_turn_now() and (int(prev["turn"]) != _me or added > 0 or not passes.is_empty()):
		_sfx("turn")
	if not await _pause(hold, epoch):
		return
	if view.get("phase") == "over" and prev.get("phase") != "over":
		_present_round_end(view)


## `view` as it stood for a moment: its last play still on the table of the trick it ended.
func _unanswered(view: Dictionary, prev: Dictionary) -> Dictionary:
	var plays: Array = view["played"]
	var moment := view.duplicate()
	moment["trick"] = prev["trick"]
	moment["passed"] = prev["passed"]
	moment["table"] = plays[plays.size() - 1]
	moment["turn"] = -1
	return moment


## Puts the newest play of `view` on the table with its sound, words and effects; how long to
## hold it on screen.
func _show_play(view: Dictionary, prev: Dictionary) -> float:
	var plays: Array = view["played"]
	var play: Dictionary = plays[plays.size() - 1]
	var under: Array = []
	var table: Variant = prev.get("table")
	if table is Dictionary and int((table as Dictionary)["trick"]) == int(play["trick"]):
		under = (table as Dictionary)["cards"]
	var impact := Rules.impact(play["cards"], under)
	var big: bool = impact["big"] and not _low
	_landing = {"cards": play["cards"], "big": big}
	_apply_view(view, true)
	_landing = {}
	if big:
		_sfx("whoosh")
	var reach := SLAM.x + SLAM.y + SLAM.z if big else MOVE_SEC
	get_tree().create_timer(reach).timeout.connect(_land.bind(play, impact, _epoch))
	var hold := HOLD_OWN if int(play["seat"]) == _me else HOLD_PLAY
	return hold + (HOLD_BIG if impact["big"] else 0.0)


## The newest play hits the table.
func _land(play: Dictionary, impact: Dictionary, epoch: int) -> void:
	if epoch != _epoch:
		return
	var cards: Array = play["cards"]
	var words := str(impact["words"])
	var chop := words.begins_with("Chặt")
	var middle := _pile_center()
	_sfx(str(impact["sound"]))
	if words != "":
		_overlay.banner(
			words,
			46 if impact["big"] else 30,
			impact["color"],
			1.25 if impact["big"] else 0.95,
			middle.y - size.y * 0.215,
			Color("#7a1712") if chop else Color("#3b0f12")
		)
	if _low:
		return
	var heo := Rules.rank_of(int(cards.max())) == Rules.TWO
	_pond.ripple(middle, 190.0 + 14.0 * float(cards.size()), 3 if impact["big"] else 1)
	if impact["big"]:
		_pond.flash(middle, 330.0, Color("#ff9a4a") if chop else Color("#ffd676"))
		_effects.burst(middle, 34, 330.0)
		if chop:
			_effects.slash(middle, 420.0, 0.0)
		_shake(9.0 if chop else 6.0)
		for card: int in _cards:
			if not cards.has(card) and not (_view["hand"] as Array).has(card):
				(_cards[card] as CardView).bounce(34.0)
	elif heo:
		_effects.burst(middle, 14, 210.0)
	elif cards.size() >= 5:
		_effects.burst(middle, 10, 170.0)


## The table jolts under a bomb or a chop.
func _shake(strength: float) -> void:
	if _low:
		return
	for layer: Control in [_card_layer, _seat_layer, _table]:
		var jolt := layer.create_tween()
		for i in 6:
			var fade := 1.0 - float(i) / 6.0
			var offset := Vector2(randf_range(-1.0, 1.0), randf_range(-1.0, 1.0)) * strength * fade
			jolt.tween_property(layer, "position", offset, 0.04)
		jolt.tween_property(layer, "position", Vector2.ZERO, 0.05)


## Marks the seats that just ran out of cards or are down to their last one.
func _announce_hands(view: Dictionary, prev: Dictionary) -> float:
	var hold := 0.0
	var counts: Array = view["counts"]
	var before: Array = prev["counts"]
	for seat in counts.size():
		var now := int(counts[seat])
		if now == 1 and int(before[seat]) > 1:
			_sfx("last-card")
			hold = maxf(hold, 0.4)
		elif now == 0 and int(before[seat]) > 0 and (view["out"] as Array).size() == 1:
			var who := "Bạn" if seat == _me else _name_of(seat)
			_overlay.banner("%s về nhất!" % who, 38, Style.BRASS, 1.5, size.y * 0.25)
			_sfx("special-hand")
			_crown(seat)
			hold = maxf(hold, 0.9)
		elif now == 0 and int(before[seat]) > 0:
			_pop(seat, "Hết bài", Style.BRASS)
			hold = maxf(hold, 0.5)
	return hold


func _present_deal(view: Dictionary, epoch: int) -> void:
	_overlay.hide_board()
	_clear_cards()
	_selected.clear()
	_view = view
	_ensure_seats((view["counts"] as Array).size())
	_sync_seats()
	_light(-1)
	for seat_view in _seat_views:
		seat_view.show_state({"count": 0, "playing": false})
	_turn_key = ""
	_refresh_buttons()
	_sfx("deal")
	var hand: Array = view["hand"]
	var seats := _seat_views.size()
	var total := 0
	for count: Variant in view["counts"]:
		total += int(count)
	_shuffle_deck(DEAL_SHUFFLE + float(total) * DEAL_STEP)
	var deck := _pile_center()
	var mine := 0
	var hand_scale := _hand_scale()
	var landed := DEAL_SHUFFLE + float(total) * DEAL_STEP + DEAL_FLY
	for k in total:
		var seat := k % seats
		var start := DEAL_SHUFFLE + float(k) * DEAL_STEP
		if seat == _me and mine < hand.size():
			var node := CardView.new(int(hand[mine]), false)
			_card_layer.add_child(node)
			node.z_index = 20 + mine
			node.place(deck, 0.0, DECK_SCALE)
			node.modulate.a = 0.0
			node.create_tween().tween_property(node, "modulate:a", 1.0, 0.04).set_delay(start)
			var slot := _hand_slot(mine, hand.size())
			node.move_to(slot["center"], slot["angle"], hand_scale, DEAL_FLY, start, 20.0)
			node.flip(true, DEAL_FLIP, landed + float(mine) * 0.022)
			_cards[int(hand[mine])] = node
			mine += 1
		elif seat < seats:
			var temp := CardView.new(-1, false)
			_fx.add_child(temp)
			temp.place(deck, 0.0, DECK_SCALE)
			temp.modulate.a = 0.0
			var life := temp.create_tween()
			life.tween_property(temp, "modulate:a", 1.0, 0.04).set_delay(start)
			life.tween_interval(DEAL_FLY - 0.04)
			life.tween_callback(temp.queue_free)
			var spot := _seat_views[seat].hand_spot()
			temp.move_to(spot, (spot.x - deck.x) * 0.004, 0.42, DEAL_FLY, start, 16.0)
		get_tree().create_timer(start + DEAL_FLY).timeout.connect(_dealt.bind(seat, epoch))
	get_tree().create_timer(landed).timeout.connect(
		func() -> void:
			if epoch == _epoch and _me >= 0:
				_sfx("flip")
	)
	var dealing := landed + DEAL_FLIP
	if not await _pause(dealing, epoch):
		return
	_sync_seats()
	_refresh_buttons()
	var lead := int(view["lead"])
	var rounds := int(view["rounds"])
	if rounds > 1:
		_overlay.banner(
			"Vòng %d" % int(view["round"]), 46, Style.BRASS, INTRO_ROUND, _pile_center().y
		)
		if not await _pause(INTRO_ROUND, epoch):
			return
	_light(lead)
	_overlay.banner(
		"Bạn đi trước" if lead == _me else "%s đi trước" % _name_of(lead),
		28,
		Style.TEXT,
		INTRO_LEAD,
		_pile_center().y,
		Color("#0b3a38")
	)
	if not await _pause(INTRO_LEAD, epoch):
		return
	_reset_clock()


func _dealt(seat: int, epoch: int) -> void:
	if epoch != _epoch or seat >= _seat_views.size():
		return
	_seat_views[seat].show_state({"count": _seat_views[seat].count + 1})


## The deck in the middle of the table: two halves riffled into each other twice, then dealt out
## until it is gone after `seconds`.
func _shuffle_deck(seconds: float) -> void:
	var deck := _pile_center()
	var thick := 10
	for i in thick:
		var node := CardView.new(-1, false)
		_fx.add_child(node)
		var rest := deck - Vector2(0.0, float(i) * 0.9)
		node.place(rest, 0.0, DECK_SCALE)
		var side := -1.0 if i % 2 else 1.0
		var riffle := node.create_tween().set_trans(Tween.TRANS_SINE)
		for turn in 2:
			var apart := rest + Vector2(side * 46.0, absf(side) * -2.0)
			var late := float(i) * 0.008
			var cut := DEAL_SHUFFLE * 0.5 - 0.17 - 0.08
			riffle.tween_property(node, "position", apart - CardView.SIZE * 0.5, 0.17)
			riffle.parallel().tween_property(node, "rotation", side * 0.16, 0.17)
			riffle.tween_interval(late)
			riffle.tween_property(node, "position", rest - CardView.SIZE * 0.5, cut).set_ease(
				Tween.EASE_IN
			)
			riffle.parallel().tween_property(node, "rotation", 0.0, cut)
			riffle.tween_interval(0.08 - late)
		var gone := DEAL_SHUFFLE + (seconds - DEAL_SHUFFLE) * float(thick - i) / float(thick)
		get_tree().create_timer(gone).timeout.connect(node.queue_free)


func _present_round_end(view: Dictionary) -> void:
	var results: Array = view["results"]
	var last: Dictionary = results[results.size() - 1] if not results.is_empty() else {}
	var order: Array = last.get("order", [])
	if not order.is_empty():
		_sfx("win" if int(order[0]) == _me else "lose")
	if not order.is_empty() and int(order[0]) == _me and not _low:
		_effects.petals(size, 34)
	_show_round_board(view)


## The Match is over. That push has no `view`, only the result (each seat's
## place and score): show the standings, then tell the Hub.
func _present_over(result: Variant, epoch: int) -> void:
	if not result is Dictionary:
		return
	var rows: Array[Dictionary] = []
	var entries: Array = (result as Dictionary).get("seats", [])
	for entry: Dictionary in entries:
		for seat in _seats.size():
			if str((_seats[seat] as Dictionary).get("id", "")) == str(entry.get("player", "")):
				rows.append(
					{
						"seat": seat,
						"place": int(entry["place"]),
						"points": int(entry.get("score", 0))
					}
				)
	rows.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a["place"] < b["place"])
	if rows.is_empty():
		return
	if _view.get("phase") != "over":
		_sfx("win" if int(rows[0]["seat"]) == _me else "lose")
	if int(rows[0]["seat"]) == _me and not _low:
		_effects.petals(size, 60)
	_show_standings(rows)
	if not await _pause(DONE_AFTER_STANDINGS, epoch):
		return
	_finish()


## Tells the Hub the end of the Match has played out.
func _finish() -> void:
	if _done_sent:
		return
	_done_sent = true
	print("TIENLEN done")
	XomdaoBridge.done()


## Draws a view at once: a reconnect, a replay or a round the player did not see dealt.
func _snap(view: Dictionary) -> void:
	_overlay.hide_board()
	_clear_cards()
	_selected.clear()
	_confirmed = {}
	_view = {}
	_ensure_seats((view["counts"] as Array).size())
	_apply_view(view, false)
	_reset_clock()
	if view.get("phase") == "over":
		_show_round_board(view)
	_refresh_buttons()


# ---------------------------------------------------------------------------------------------
# What is on the table


func _apply_view(view: Dictionary, animate: bool) -> void:
	var prev := _view
	_view = view
	_ensure_seats((view["counts"] as Array).size())
	_sync_seats()
	var sweep := _pile_center()
	var table: Variant = prev.get("table")
	if table is Dictionary:
		sweep = _hand_spot(int((table as Dictionary)["seat"]))
	var wanted := _wanted_cards(view)
	var swept := 0
	for card: int in _cards.keys():
		if not wanted.has(card):
			var gone: CardView = _cards[card]
			_cards.erase(card)
			if animate:
				gone.z_index = 1
				gone.retire(_pile_center(), sweep, float(swept) * 0.012)
				swept += 1
			else:
				gone.queue_free()
	for card: int in _selected.keys():
		if not (view["hand"] as Array).has(card):
			_selected.erase(card)
	var landing: Array = _landing.get("cards", [])
	for card: int in wanted:
		_send_card(card, wanted[card], animate, landing.find(card))
	var key := (
		"%d:%d:%d" % [int(view["round"]), (view["played"] as Array).size(), int(view["turn"])]
	)
	if key != _turn_key:
		_turn_key = key
		_reset_clock()
	_light(int(view["turn"]) if view["phase"] == "play" else -1)
	_refresh_buttons()


## Moves one card to where the view wants it (`spec`, from `_wanted_cards`); `rank` is its place
## in the play now landing, or -1.
func _send_card(card: int, spec: Dictionary, animate: bool, rank: int) -> void:
	var node: CardView = _cards.get(card)
	var seconds := MOVE_SEC if animate else 0.0
	if node == null:
		node = CardView.new(card, true)
		_card_layer.add_child(node)
		_cards[card] = node
		var from := int(spec["from"])
		if animate and from >= 0:
			node.place(_hand_spot(from), 0.0, 0.42)
			node.face_up = false
			node.flip(true, 0.2, 0.02)
		else:
			seconds = 0.0
	node.z_index = int(spec["z"])
	node.selected = bool(spec["selected"])
	node.shade = float(spec["shade"])
	if rank < 0 or seconds <= 0.0:
		node.move_to(spec["center"], spec["angle"], spec["scale"], seconds)
		return
	if bool(_landing["big"]):
		var center: Vector2 = spec["center"]
		var raised := _pile_center() + (center - _pile_center()) * 1.5 - Vector2(0.0, 26.0)
		node.z_index += 60
		node.slam_to(center, spec["angle"], spec["scale"], SLAM, raised)
		return
	var count := (_landing["cards"] as Array).size()
	var gap := minf(SPREAD, SPREAD_MAX / float(count))
	node.move_to(
		spec["center"], spec["angle"], spec["scale"], seconds, gap * float(rank), 24.0
	)


## Slides the pool of light to the seat whose turn it is; -1 puts it out.
func _light(seat: int) -> void:
	var on := seat >= 0 and seat < _seat_views.size()
	var fade := _lamp.create_tween().set_parallel(true)
	fade.tween_property(_lamp, "modulate:a", 0.42 if on else 0.0, 0.2)
	if on:
		var spot := _seat_center(seat) - _lamp.size * 0.5
		if _lamp.modulate.a < 0.05:
			_lamp.position = spot
		fade.tween_property(_lamp, "position", spot, 0.34).set_trans(Tween.TRANS_CUBIC).set_ease(
			Tween.EASE_OUT
		)


## Where every card of the view belongs: the hand along the bottom, the last plays of the trick
## in the middle.
func _wanted_cards(view: Dictionary) -> Dictionary:
	var out := {}
	var hand: Array = view["hand"]
	var hand_scale := _hand_scale()
	for i in hand.size():
		var card := int(hand[i])
		var slot := _hand_slot(i, hand.size())
		var picked := _selected.has(card)
		var center: Vector2 = slot["center"]
		if picked:
			center.y -= LIFT
		elif card == _hovered:
			center.y -= 7.0
		out[card] = {
			"center": center,
			"angle": slot["angle"],
			"scale": hand_scale,
			"z": 20 + i,
			"selected": picked,
			"shade": 0.0,
			"from": -1,
		}
	var plays := _trick_plays(view)
	for j in plays.size():
		var play: Dictionary = plays[j]
		var cards: Array = play["cards"]
		var top := j == plays.size() - 1
		var seed_value := int(play["trick"]) * 7 + j + int(play["seat"]) * 3
		var wobble := (
			Vector2(_noise(seed_value) * 26.0, _noise(seed_value + 5) * 12.0)
			if not top
			else Vector2.ZERO
		)
		var angle := _noise(seed_value + 11) * 0.18 if not top else _noise(seed_value + 11) * 0.03
		var scale_value := _pile_scale()
		var step := minf(CardView.SIZE.x * scale_value * 0.46, 36.0)
		for k in cards.size():
			var offset := (float(k) - float(cards.size() - 1) * 0.5) * step
			out[int(cards[k])] = {
				"center": _pile_center() + wobble + Vector2(offset, 0.0).rotated(angle),
				"angle": angle,
				"scale": scale_value * (1.0 if top else 0.93),
				"z": 2 + j * 14 + k,
				"selected": false,
				"shade": 0.0 if top else 0.55 + 0.25 * float(plays.size() - 2 - j),
				"from": int(play["seat"]) if int(play["seat"]) != _me else -1,
			}
	return out


## The last three plays of the trick under way.
func _trick_plays(view: Dictionary) -> Array:
	var list: Array = []
	for play: Dictionary in view["played"]:
		if int(play["trick"]) == int(view["trick"]):
			list.append(play)
	return list.slice(maxi(list.size() - 3, 0))


func _noise(value: int) -> float:
	return fmod(sin(float(value) * 12.9898) * 43758.5453, 1.0)


func _clear_cards() -> void:
	for node: CardView in _cards.values():
		node.queue_free()
	_cards.clear()
	for node in _fx.get_children():
		node.queue_free()


func _sync_seats() -> void:
	var counts: Array = _view["counts"]
	var out: Array = _view["out"]
	var points: Array = _view["points"]
	var passed: Array = _view["passed"]
	for seat in _seat_views.size():
		var place := out.find(seat) + 1
		_seat_views[seat].show_state(
			{
				"count": int(counts[seat]),
				"points": int(points[seat]),
				"place": place,
				"passed": bool(passed[seat]),
				"playing": _view["phase"] == "play",
				"active": _view["phase"] == "play" and int(_view["turn"]) == seat and place == 0,
			}
		)
	var rounds := int(_view["rounds"])
	_round_label.visible = rounds > 1
	_round_label.text = "Vòng %d/%d" % [int(_view["round"]), rounds]


func _reset_clock() -> void:
	_turn_since = Time.get_ticks_msec()
	_ticked = -1
	for seat_view in _seat_views:
		seat_view.show_clock(-1.0)


func _ensure_seats(count: int) -> void:
	if _seat_views.size() != count:
		_build_seats(count)


func _build_seats(count: int) -> void:
	for node in _seat_layer.get_children():
		node.queue_free()
	_seat_views.clear()
	_seat_count = count
	for seat in count:
		var seat_view := SeatView.new()
		var info: Dictionary = _seats[seat] if seat < _seats.size() else {}
		seat_view.display_name = str(info.get("name", ""))
		seat_view.tint = TINTS[seat % TINTS.size()]
		seat_view.mine = seat == _me
		seat_view.calm = _low
		seat_view.hangs = _slot_name(seat) == "top"
		seat_view.position = _seat_spot(seat)
		_seat_layer.add_child(seat_view)
		_seat_views.append(seat_view)
		_load_picture(_avatar_of(seat))


## The picture a seat shows: its account's, or the computer's.
func _avatar_of(seat: int) -> String:
	var info: Dictionary = _seats[seat] if seat < _seats.size() else {}
	return "bot" if bool(info.get("bot", false)) else str(info.get("avatar", ""))


## Fetches an account picture from the Hub once, and puts it on every plate that shows it. A seat
## keeps its initial until then, and outside a browser.
func _load_picture(id: String) -> void:
	if id == "" or not OS.has_feature("web"):
		return
	if not _pictures.has(id):
		_pictures[id] = null
		var request := HTTPRequest.new()
		add_child(request)
		request.request_completed.connect(
			func(_result: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
				request.queue_free()
				var image := Image.new()
				if code != 200 or image.load_webp_from_buffer(body) != OK:
					_pictures.erase(id)
					return
				image.generate_mipmaps()
				_pictures[id] = ImageTexture.create_from_image(image)
				_load_picture(id)
		)
		var origin := str(JavaScriptBridge.eval("location.origin", true))
		if request.request("%s/avatars/%s.webp" % [origin, id.uri_encode()]) != OK:
			request.queue_free()
	elif _pictures[id] != null:
		for seat in _seat_views.size():
			if _avatar_of(seat) == id:
				_seat_views[seat].picture = _pictures[id]


func _relayout() -> void:
	_table.lay(size, _pile_center())
	for seat in _seat_views.size():
		_seat_views[seat].position = _seat_spot(seat)
	if not _view.is_empty():
		_apply_view(_view, false)
	_layout_buttons()
	_follow_guide()


# ---------------------------------------------------------------------------------------------
# Layout


func _hand_scale() -> float:
	return clampf(size.y * 0.185 / CardView.SIZE.x, 0.7, 1.1)


func _pile_scale() -> float:
	return _hand_scale() * 0.84


func _pile_center() -> Vector2:
	return Vector2(size.x * 0.5, size.y * 0.45)


## Center and tilt of card `index` in a hand of `count`, fanned a little along the bottom.
func _hand_slot(index: int, count: int) -> Dictionary:
	var hand_scale := _hand_scale()
	var width := CardView.SIZE.x * hand_scale
	var height := CardView.SIZE.y * hand_scale
	var left := 16.0
	var span := size.x - 16.0 - BUTTON.x - 28.0 - left
	var step := minf(width * 0.7, (span - width) / maxf(float(count - 1), 1.0))
	var total := width + step * float(count - 1)
	var start := left + (span - total) * 0.5 + width * 0.5
	var mid := float(count - 1) * 0.5
	var lean := (float(index) - mid) / maxf(mid, 1.0)
	return {
		"center":
		Vector2(start + step * float(index), size.y - 14.0 - height * 0.5 + lean * lean * 7.0),
		"angle": lean * 0.045,
	}


func _hand_top() -> float:
	return size.y - 14.0 - CardView.SIZE.y * _hand_scale()


func _slot_name(seat: int) -> String:
	var count := _seat_count
	var slots: Array = SLOTS.get(count, SLOTS[4])
	var base := maxi(_me, 0)
	return slots[(seat - base + count) % count]


## The top-left corner of a seat's plate.
func _seat_spot(seat: int) -> Vector2:
	var plate := SeatView.SIZE
	var side_y := size.y * 0.36 - plate.y * 0.5
	match _slot_name(seat):
		"bottom":
			return Vector2(18.0, _hand_top() - LIFT - 10.0 - plate.y)
		"right":
			return Vector2(size.x - 18.0 - plate.x, side_y)
		"left":
			return Vector2(18.0, side_y)
		_:
			return Vector2((size.x - plate.x) * 0.5, 14.0)


func _seat_center(seat: int) -> Vector2:
	return _seat_spot(seat) + SeatView.SIZE * 0.5


## Where a seat's cards leave from and are dealt to.
func _hand_spot(seat: int) -> Vector2:
	return _seat_views[seat].hand_spot() if seat < _seat_views.size() else _pile_center()


func _name_of(seat: int) -> String:
	if seat < _seats.size():
		return str((_seats[seat] as Dictionary).get("name", ""))
	return ""


# ---------------------------------------------------------------------------------------------
# Drawing


func _build_lamp() -> void:
	_lamp.texture = Style.sprite("lamp")
	_lamp.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_lamp.size = Vector2(330.0, 210.0)
	_lamp.modulate = Color("#ffd884", 0.0)
	_lamp.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_lamp)


func _build_buttons() -> void:
	_play_button.text = "Đánh"
	_pass_button.text = "Bỏ lượt"
	_hint_button.text = "Gợi ý"
	_style_button(_play_button, true)
	_style_button(_pass_button, false)
	_style_button(_hint_button, false)
	_play_button.pressed.connect(_on_play)
	_pass_button.pressed.connect(_on_pass)
	_hint_button.pressed.connect(_on_hint)
	_turn_label = Style.label("Lượt của bạn", 14, Style.INK)
	_turn_label.add_theme_stylebox_override("normal", _chip(Style.BRASS))
	_turn_label.visible = false
	_round_label = Style.label("", 13, Style.BRASS)
	_round_label.add_theme_stylebox_override("normal", _chip(Style.PLATE))
	_round_label.position = Vector2(18.0, 17.0)
	_round_label.visible = false
	for node: Control in [_hint_button, _pass_button, _play_button, _turn_label, _round_label]:
		add_child(node)
	_layout_buttons()


func _chip(fill: Color) -> StyleBoxFlat:
	var style := Style.box(fill, 12.0)
	style.content_margin_left = 12.0
	style.content_margin_right = 12.0
	style.content_margin_top = 2.0
	style.content_margin_bottom = 3.0
	return style


## A lacquer key: gold for the one to press now, dark for the others. It sinks when pressed.
func _style_button(button: Button, primary: bool) -> void:
	button.focus_mode = Control.FOCUS_NONE
	button.add_theme_font_override("font", Style.bold() if primary else Style.plain())
	button.add_theme_font_size_override("font_size", 20 if button == _play_button else 15)
	var fill := Color("#efc163") if primary else Color("#0c2c2c")
	var ink := Style.INK if primary else Style.BRASS
	var lip := Color("#a26a22") if primary else Color("#04100f")
	for state: String in ["normal", "hover", "pressed", "disabled"]:
		var shade := fill
		match state:
			"hover":
				shade = fill.lightened(0.12)
			"pressed":
				shade = fill.darkened(0.12)
			"disabled":
				shade = Color("#0c2828", 0.9)
		var style := Style.box(shade, 13.0)
		var sunk := state == "pressed" or state == "disabled"
		if state != "disabled":
			style.border_color = lip
			style.border_width_bottom = 1 if sunk else 4
			style.border_blend = false
			style.shadow_color = Color(0, 0, 0, 0.4)
			style.shadow_size = 4
			style.shadow_offset = Vector2(0, 2)
		style.content_margin_top = 3.0 if sunk else 0.0
		style.content_margin_bottom = 0.0 if sunk else 3.0
		button.add_theme_stylebox_override(state, style)
		var color := ink if state != "disabled" else Color(Style.MUTED, 0.5)
		var key := "font_color" if state == "normal" else "font_%s_color" % state
		button.add_theme_color_override(key, color)


func _layout_buttons() -> void:
	var play_at := Vector2(size.x - 16.0 - BUTTON.x, size.y - 16.0 - BUTTON.y)
	_play_button.position = play_at
	_play_button.size = BUTTON
	_pass_button.position = play_at - Vector2(0.0, BUTTON.y * 0.85 + 10.0)
	_pass_button.size = Vector2(BUTTON.x, BUTTON.y * 0.85)
	_hint_button.position = _pass_button.position - Vector2(0.0, BUTTON.y * 0.85 + 10.0)
	_hint_button.size = _pass_button.size
	_turn_label.size = _turn_label.get_combined_minimum_size()
	_turn_label.pivot_offset = _turn_label.size * 0.5
	_turn_label.position = Vector2(
		(size.x - BUTTON.x - 28.0 + 32.0 - _turn_label.size.x) * 0.5, _hand_top() - LIFT - 28.0
	)


# ---------------------------------------------------------------------------------------------
# Playing


func _is_my_turn() -> bool:
	return (
		_me >= 0
		and not _view.is_empty()
		and not _busy
		and _queue.is_empty()
		and _view.get("phase") == "play"
		and int(_view["turn"]) == _me
	)


## Whether it is the player's turn on the screen as it stands, not waiting on the queue.
func _my_turn_now() -> bool:
	return _me >= 0 and _view.get("phase") == "play" and int(_view["turn"]) == _me


func _selection() -> Array[int]:
	var cards: Array[int] = []
	for card: Variant in _view.get("hand", []):
		if _selected.has(int(card)):
			cards.append(int(card))
	return cards


func _table_cards() -> Array:
	var table: Variant = _view.get("table")
	return (table as Dictionary)["cards"] if table is Dictionary else []


func _refresh_buttons() -> void:
	var mine := _is_my_turn() and not _pending
	var must := -1
	if _view.get("mustPlay") != null:
		must = int(_view["mustPlay"])
	_play_button.disabled = not (mine and Rules.can_play(_selection(), _table_cards(), must))
	_pass_button.disabled = not (mine and _view.get("table") != null)
	var stuck := mine and _hints().is_empty()
	_hint_button.disabled = not mine or stuck
	if _pass_glows != stuck:
		_pass_glows = stuck
		_style_button(_pass_button, stuck)
	if mine and not _turn_label.visible:
		_turn_label.scale = Vector2(0.5, 0.5)
		_turn_label.create_tween().tween_property(_turn_label, "scale", Vector2.ONE, 0.3).set_trans(
			Tween.TRANS_BACK
		).set_ease(Tween.EASE_OUT)
	_turn_label.visible = mine
	_follow_guide()
	if _autoplay and mine:
		_autoplay_move.call_deferred()


## Tells the guide how the table stands, and where its steps' spots are.
func _follow_guide() -> void:
	if _view.get("phase") != "play":
		_guide.rest()
		return
	var hand: Array = _view.get("hand", [])
	var card := CardView.SIZE * _hand_scale()
	var fan := Rect2(_hand_slot(0, hand.size())["center"] - card * 0.5, card)
	fan = fan.merge(Rect2(_hand_slot(hand.size() - 1, hand.size())["center"] - card * 0.5, card))
	var spots := {
		Guide.PICK: [fan.grow_side(SIDE_TOP, LIFT), _hint_button.get_rect()],
		Guide.PLAY: [_play_button.get_rect()],
		Guide.PASS: [_pass_button.get_rect()],
	}
	var mine := _is_my_turn() and not _pending
	var stuck := mine and _hint_button.disabled
	_guide.follow(mine, not _play_button.disabled, stuck, _view.get("table") != null, spots)


func _on_play() -> void:
	if _play_button.disabled:
		return
	_guide.moved(Guide.PLAY)
	var cards := _selection()
	_show_own_play(cards)
	_send("play", {"cards": cards})


## Puts the player's cards on the table before the server answers; `_confirmed` keeps the view
## to go back to.
func _show_own_play(cards: Array[int]) -> void:
	var before := _view
	var view := before.duplicate(true)
	var play := {"seat": _me, "cards": cards, "kind": "", "trick": int(before["trick"])}
	view["hand"] = (before["hand"] as Array).filter(
		func(card: Variant) -> bool: return not cards.has(int(card))
	)
	view["counts"][_me] = (view["hand"] as Array).size()
	(view["played"] as Array).append(play)
	view["table"] = play
	view["turn"] = -1
	view["mustPlay"] = null
	_confirmed = before
	_selected.clear()
	_show_play(view, before)


func _on_pass() -> void:
	if _pass_button.disabled:
		return
	_guide.moved(Guide.PASS)
	_send("pass", {})


## The plays Gợi ý goes through now, weakest first.
func _hints() -> Array:
	var must := -1
	if _view.get("mustPlay") != null:
		must = int(_view["mustPlay"])
	return Rules.hints(_view.get("hand", []), _table_cards(), must)


## Selects the next suggested play, round and round.
func _on_hint() -> void:
	var hints := _hints()
	if _hint_button.disabled or hints.is_empty():
		return
	var key := "%d/%d" % [int(_view.get("trick", 0)), (_view.get("played", []) as Array).size()]
	if key != _hint_key:
		_hint_key = key
		_hint_index = 0
	var cards: Array = hints[_hint_index % hints.size()]
	_hint_index += 1
	_selected.clear()
	for card: Variant in cards:
		_selected[int(card)] = true
	_sfx("card-select")
	_apply_view(_view, true)


func _send(event: String, data: Dictionary) -> void:
	_pending = true
	_refresh_buttons()
	var epoch := _epoch
	var result: Dictionary = await XomdaoBridge.send(event, data)
	if bool(result.get("ok", false)) or epoch != _epoch:
		return
	_pending = false
	if event == "play" and not _confirmed.is_empty():
		var before := _confirmed
		_confirmed = {}
		for card: Variant in data["cards"]:
			_selected[int(card)] = true
		_apply_view(before, true)
	var error := str(result.get("error", ""))
	if error != XomdaoBridge.ERROR_RESET and error != XomdaoBridge.ERROR_UNAVAILABLE:
		_overlay.toast(error, _hand_top() - LIFT - 62.0)
	_refresh_buttons()


func _gui_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		_on_motion(event as InputEventMouseMotion)
		return
	if not event is InputEventMouseButton:
		return
	var click := event as InputEventMouseButton
	if click.button_index != MOUSE_BUTTON_LEFT:
		return
	if not click.pressed:
		_dragging = false
		if _throwing:
			_release_throw(click.position)
		return
	if _me < 0 or _view.is_empty() or not _confirmed.is_empty():
		return
	var card := _hand_card_at(click.position)
	if card < 0:
		if not _selected.is_empty():
			_selected.clear()
			_apply_view(_view, true)
		return
	_dragging = true
	_press_at = click.position
	_press_card = card
	_drag_select = not _selected.has(card)
	_toggle(card)


## A drag along the hand selects; one that sets off upward carries the selection with it.
func _on_motion(motion: InputEventMouseMotion) -> void:
	if _throwing:
		_carry(motion.position)
		return
	if not _dragging:
		if motion.device != InputEvent.DEVICE_ID_EMULATION:
			_hover(_hand_card_at(motion.position))
		return
	var way := motion.position - _press_at
	if _press_card >= 0 and way.y < -THROW_START and absf(way.x) < -way.y:
		_selected[_press_card] = true
		_throwing = true
		_carry(motion.position)
		return
	var card := _hand_card_at(motion.position)
	if card >= 0 and _selected.has(card) != _drag_select:
		_press_card = -1
		_toggle(card)


## The selection follows the finger, closed up like cards held in one hand.
func _carry(at: Vector2) -> void:
	var cards := _selection()
	var gap := minf(CardView.SIZE.x * 0.42, 220.0 / float(maxi(cards.size(), 1)))
	for i in cards.size():
		var node: CardView = _cards.get(cards[i])
		if node == null:
			continue
		var aside := (float(i) - float(cards.size() - 1) * 0.5) * gap
		node.z_index = 80 + i
		node.selected = _can_throw(at)
		node.move_to(at + Vector2(aside, -20.0), aside * 0.0012, _hand_scale(), 0.07)
		node.height = 0.9


func _can_throw(at: Vector2) -> bool:
	return not _play_button.disabled and at.y < _hand_top() - LIFT


func _release_throw(at: Vector2) -> void:
	_throwing = false
	_refresh_buttons()
	if _can_throw(at):
		_on_play()
	else:
		_apply_view(_view, true)


## The card under the mouse rises a little; -1 for none.
func _hover(card: int) -> void:
	if card == _hovered:
		return
	_hovered = card
	if not _view.is_empty() and not _busy:
		_apply_view(_view, true)


func _toggle(card: int) -> void:
	if _selected.has(card):
		_selected.erase(card)
	else:
		_selected[card] = true
	_sfx("card-select")
	_apply_view(_view, true)


## The card in the player's hand under `point`, the top one where they overlap; -1 for none.
func _hand_card_at(point: Vector2) -> int:
	var hand: Array = _view.get("hand", [])
	var hand_scale := _hand_scale()
	var half := CardView.SIZE * hand_scale * 0.5
	for i in range(hand.size() - 1, -1, -1):
		var center: Vector2 = _hand_slot(i, hand.size())["center"]
		if _selected.has(int(hand[i])):
			center.y -= LIFT
		if Rect2(center - half, half * 2.0).has_point(point):
			return int(hand[i])
	return -1


## Leads the lowest card, passes otherwise: enough to finish a Match.
func _autoplay_move() -> void:
	if not _is_my_turn() or _pending:
		return
	_pending = true
	await get_tree().create_timer(0.2).timeout
	_pending = false
	if not _is_my_turn():
		return
	if _view.get("table") == null:
		var hand: Array = _view["hand"]
		print("TIENLEN autoplay play")
		_send("play", {"cards": [hand[0]]})
	else:
		print("TIENLEN autoplay pass")
		_send("pass", {})


# ---------------------------------------------------------------------------------------------
# Words, sounds and boards


## The seat that went out first shines under its crown.
func _crown(seat: int) -> void:
	if _low or seat >= _seat_views.size():
		return
	var middle := _seat_center(seat)
	_pond.flash(middle, 190.0, Color("#ffd676"), 0.9)
	_effects.burst(middle, 22, 240.0)


## A short tag that floats up between a seat and the pile.
func _pop(seat: int, text: String, color: Color) -> void:
	_overlay.pop(text, color, _seat_center(seat).lerp(_pile_center(), 0.55))


func _sfx(sound: String) -> void:
	var player: AudioStreamPlayer = _players.get(sound)
	if player != null:
		player.play()


func _show_round_board(view: Dictionary) -> void:
	var results: Array = view["results"]
	if results.is_empty():
		return
	var last: Dictionary = results[results.size() - 1]
	var order: Array = last["order"]
	var points: Array = last["points"]
	var totals: Array = view["points"]
	var rows: Array[Dictionary] = []
	for place in order.size():
		var seat := int(order[place])
		var cells := ["+%d" % int(points[seat]), str(int(totals[seat]))]
		rows.append(_board_row(place + 1, seat, cells))
	var left: Array = last.get("leftover", [])
	var words := ""
	if not left.is_empty() and last.get("holder") != null:
		var holder := int(last["holder"])
		var heo := left.any(func(card: Variant) -> bool: return Rules.rank_of(int(card)) == Rules.TWO)
		var who := "Bạn" if holder == _me else _name_of(holder)
		words = "%s %s" % [who, "thối heo" if heo else "còn"]
	_overlay.show_board(
		"Hết vòng %d" % int(view["round"]), ["Vòng", "Tổng"], rows, left, words
	)


func _show_standings(places: Array[Dictionary]) -> void:
	var rows: Array[Dictionary] = []
	for entry in places:
		rows.append(_board_row(int(entry["place"]), int(entry["seat"]), [str(entry["points"])]))
	_overlay.show_board("Kết thúc ván", ["Điểm"], rows)


func _board_row(place: int, seat: int, cells: Array) -> Dictionary:
	var mine := seat == _me
	return {
		"place": place,
		"name": "Bạn" if mine else _name_of(seat),
		"mine": mine,
		"cells": cells,
		"picture": _pictures.get(_avatar_of(seat)),
	}
