#!/bin/zsh
cd "${0:A:h}" || exit 1
printf '\033]0;Hexflight | Production\007'
exec node scripts/progress.mjs
