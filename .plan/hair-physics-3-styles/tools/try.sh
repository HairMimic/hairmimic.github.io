#!/bin/sh
# One sheet (or strip) of a style with changes that are not in the file yet:
#   sh .plan/hair-physics-3-styles/tools/try.sh <out.png> <woman|man|bust> '<options as JSON>' [strip]
# Options as in sheet.js and strip.js, for example '{"style":"long-waves","patch":{"side":30}}'
TOOL="${4:-sheet}"
[ "$TOOL" = strip ] && SIZE=2100x1540 || SIZE=1600x800
[ -n "$SIZE_OF_SHEET" ] && SIZE="$SIZE_OF_SHEET"
node .plan/hair-cards/tools/shot.mjs "hair.html?body=$2&ui=0&spin=0&mode=textured&hand=none&motion=still" "$1" --size "$SIZE" --timeout 120000 \
	--eval "window.__opt=$3; $(sed 's/^\/\/.*//' ".plan/hair-physics-3-styles/tools/$TOOL.js")" < /dev/null
