#!/usr/bin/env bash
# Rebuilds intro.js (classic script, works from file:// too) from intro-src/main.js.
# Needs `three` and `esbuild` installed (npm i three esbuild) — set NM to that node_modules folder.
set -e
cd "$(dirname "$0")/.."
NM="${NM:-$PWD/node_modules}"
NODE_PATH="$NM" "$NM/.bin/esbuild" intro-src/main.js --bundle --minify --format=iife --target=es2020 --outfile=intro.js --legal-comments=none
