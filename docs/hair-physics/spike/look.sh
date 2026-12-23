#!/bin/zsh
# Runs look.js in the real page (headless Chrome through the plan's shot.mjs).
#   docs/hair-physics/spike/look.sh '<options as JSON>' [picture.png] ['more of the page address'] [WIDTHxHEIGHT]
D=${0:A:h}; cd $D/../../..
node .plan/hair-cards/tools/shot.mjs "hair.html?${3:-body=woman&style=long-waves}&hand=none&motion=still&spin=0&ui=0" ${2:+$2} --size ${4:-1400x1000} --timeout 40000 --eval "window.__opt=$1; $(<$D/look.js)" < /dev/null
