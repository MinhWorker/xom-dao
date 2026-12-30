#!/bin/sh
# Renders every picture of Đàn Kiến Tha Mồi and packs them into ../assets and ../hub. It takes about an hour on
# four cores; to try one thing out, run its script alone (the usage is at its top).
#
#   python3 -m venv /tmp/bv && /tmp/bv/bin/pip install bpy pillow
#   PYTHON=/tmp/bv/bin/python sh games/dan-kien/art/render.sh [work folder]
#
# kit.py has the light, materials and shapes, foods.py and creatures.py the models, sprites.py renders those for
# the atlas, floors.py the six places, rooms.py the nest's rooms and the HUD's signs, hero.py the key art.
set -e
cd "$(dirname "$0")"
work=${1:-/tmp/dan-kien}
python=${PYTHON:-python3}
"$python" sprites.py "$work/sprites"
"$python" floors.py "$work/floors"
"$python" rooms.py "$work/rooms"
"$python" hero.py ../hub/key-art.png
"$python" pack.py "$work/sprites" "$work/floors" "$work/rooms"
