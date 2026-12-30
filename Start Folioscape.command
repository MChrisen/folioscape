#!/bin/bash
cd "$(dirname "$0")" || exit 1

node_major() {
  local v
  v=$("$1" -v 2>/dev/null) || return 1
  v=${v#v}
  v=${v%%.*}
  case "$v" in
    ''|*[!0-9]*) return 1 ;;
  esac
  printf '%s\n' "$v"
}

find_nvm_node() {
  local best="" best_key="" cand dir ver maj rest min pat rel key
  for cand in "$HOME/.nvm/versions/node"/*/bin/node; do
    [ -x "$cand" ] || continue
    dir=${cand%/bin/node}
    ver=${dir##*/}
    ver=${ver#v}
    rel=1
    case "$ver" in *-*) rel=0 ;; esac
    maj=${ver%%.*}
    rest=${ver#"$maj"}
    rest=${rest#.}
    min=${rest%%.*}
    rest=${rest#"$min"}
    pat=${rest#.}
    pat=${pat%%[^0-9]*}
    case "$maj" in ''|*[!0-9]*) continue ;; esac
    case "$min" in ''|*[!0-9]*) min=0 ;; esac
    case "$pat" in ''|*[!0-9]*) pat=0 ;; esac
    key=$(printf '%05d.%05d.%05d.%d' "$((10#$maj))" "$((10#$min))" "$((10#$pat))" "$rel")
    if [ -z "$best_key" ] || [ "$key" \> "$best_key" ]; then
      best_key=$key
      best=$cand
    fi
  done
  [ -n "$best" ] && printf '%s\n' "$best"
}

NODE=""
FOUND_NODE=""
FOUND_MAJOR=""
PATH_NODE=$(command -v node 2>/dev/null || true)
NVM_NODE=$(find_nvm_node)

for cand in "$PATH_NODE" /opt/homebrew/bin/node /usr/local/bin/node "$NVM_NODE"; do
  [ -n "$cand" ] && [ -x "$cand" ] || continue
  major=$(node_major "$cand") || continue
  if [ -z "$FOUND_NODE" ]; then
    FOUND_NODE=$cand
    FOUND_MAJOR=$major
  fi
  if [ "$major" -ge 22 ]; then
    NODE=$cand
    break
  fi
done

if [ -z "$NODE" ]; then
  echo ""
  if [ -n "$FOUND_NODE" ]; then
    echo "Folioscape needs Node.js 22 or newer (found Node.js $FOUND_MAJOR)."
  else
    echo "Folioscape needs Node.js 22 or newer, and Node.js was not found."
  fi
  echo "Opening https://nodejs.org/ so you can install the LTS version."
  echo "Once installed, double-click Start Folioscape.command again."
  echo ""
  open "https://nodejs.org/" 2>/dev/null || true
  read -r -p "Press Enter to close..." _
  exit 1
fi

"$NODE" server.mjs --open
STATUS=$?
if [ "$STATUS" -ne 0 ]; then
  echo ""
  read -r -p "Press Enter to close..." _
fi
exit "$STATUS"
