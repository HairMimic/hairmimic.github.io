#!/bin/sh
# Hashes of all styles on all three bodies at the same time, compared with a file from before:
#   sh .plan/hair-physics-3-styles/tools/hashes.sh <new file> [file from before]
H="$(sed 's/^\/\/.*//' .plan/hair-physics-3-styles/tools/hash.js)"
for b in bust woman man; do
	node .plan/hair-cards/tools/shot.mjs "hair.html?body=$b&ui=0" --timeout 90000 --eval "$H" > "$1.$b" < /dev/null &
done
wait
cat "$1.bust" "$1.woman" "$1.man" > "$1"
[ -z "$2" ] || comm -13 "$(sort "$2" > "$2.sorted" && echo "$2.sorted")" "$(sort "$1" > "$1.sorted" && echo "$1.sorted")" | sed 's/^/changed or new: /'
