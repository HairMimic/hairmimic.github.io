#!/bin/zsh
# Runs the test bench in the real page (headless Chrome through the plan's shot.mjs).
#   docs/hair-physics/spike/run.sh '<options as JSON>' [picture.png] [WIDTHxHEIGHT]
D=${0:A:h}; cd $D/../../..
code="(async()=>{window.__opt=$1; $(<$D/sdf.js) $(<$D/solver.js) $(<$D/follow.js) $(<$D/drive.js) })()"
node .plan/hair-cards/tools/shot.mjs 'hair.html?style=ponytail&mode=textured&ui=0&view=left' ${2:+$2} --size ${3:-1680x1040} --timeout 90000 --eval "$code" < /dev/null
