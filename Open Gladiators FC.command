#!/bin/bash
# Double-click this file to open the Gladiators FC site the way a real website is served.
# Opening index.html straight from disk (file://) works, but browsers such as Safari
# do not show the tab icon for pages opened that way. Over http they do.
#
# Leave the Terminal window open while you browse. Close it to stop the local server.

cd "$(dirname "$0")" || exit 1

PY="$(command -v python3 || echo /usr/bin/python3)"

for PORT in 5183 5184 5185 5186; do
  URL="http://127.0.0.1:$PORT/"

  # Already serving this site (from an earlier double-click)? Just open it.
  if curl -fs --max-time 2 "$URL" 2>/dev/null | grep -q "Gladiators FC"; then
    open "$URL"
    echo "Gladiators FC is already running at $URL"
    echo "You can close this window."
    exit 0
  fi

  # Port is free: start the server here and open the browser a moment later.
  if ! lsof -ti "tcp:$PORT" >/dev/null 2>&1; then
    echo "Gladiators FC is running at $URL"
    echo "Keep this window open while you use the site. Close it to stop."
    ( sleep 1; open "$URL" ) &
    exec "$PY" local-server.py "$PORT" 127.0.0.1
  fi
done

echo "Could not find a free port (5183 to 5186). Close other local servers and try again."
read -r -p "Press Return to close."
