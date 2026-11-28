#!/usr/bin/env bash
# Render every PlantUML diagram under docs/ to a PNG next to its .puml source.
# Needs Java 11+. Downloads a pinned PlantUML jar into .cache/ on first run.
# Usage: docs/diagrams/render.sh            (all diagrams)
#        docs/diagrams/render.sh path.puml  (one or more files)
set -euo pipefail

VERSION="1.2026.9"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
JAR="$ROOT/.cache/plantuml-$VERSION.jar"

if [ ! -f "$JAR" ]; then
  mkdir -p "$ROOT/.cache"
  curl -fsSL -o "$JAR" \
    "https://github.com/plantuml/plantuml/releases/download/v$VERSION/plantuml-$VERSION.jar"
fi

if [ "$#" -gt 0 ]; then
  files=("$@")
else
  mapfile -t files < <(find "$ROOT/docs" -name '*.puml' -not -name '_*' | sort)
fi

java -jar "$JAR" -tpng -charset UTF-8 "${files[@]}"
echo "Rendered ${#files[@]} diagram(s)."
