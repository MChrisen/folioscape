#!/usr/bin/env bash
# Optional display power and hardware brightness helper for Raspberry Pi OS (Wayland).
#
# Usage:
#   folioscape-screen.sh off           # Turn the display off (saves 20-30 W, no night glow, pauses WebGL)
#   folioscape-screen.sh on            # Turn the display back on
#   folioscape-screen.sh dim [level]   # Lower monitor backlight brightness via DDC/CI (default: 25)
#   folioscape-screen.sh bright [level]# Raise monitor backlight brightness via DDC/CI (default: 80)
#
# Environment overrides:
#   FOLIOSCAPE_OUTPUT=HDMI-A-1         # Wayland output name from `wlr-randr` (auto-detected if unset)
#   FOLIOSCAPE_DDC_DISPLAY=1           # Optional ddcutil display number
#
# Example crontab (`crontab -e`):
#   0  21 * * * /home/pi/folioscape/docs/pi/folioscape-screen.sh dim 25
#   0  23 * * * /home/pi/folioscape/docs/pi/folioscape-screen.sh off
#   30  6 * * * /home/pi/folioscape/docs/pi/folioscape-screen.sh on
#   31  6 * * * /home/pi/folioscape/docs/pi/folioscape-screen.sh bright 80

set -euo pipefail

cmd="${1:-}"

ensure_wayland() {
  export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-/run/user/$(id -u)}"
  if [[ -z "${WAYLAND_DISPLAY:-}" ]]; then
    local sock
    for sock in "$XDG_RUNTIME_DIR"/wayland-*; do
      [[ -S "$sock" ]] || continue
      export WAYLAND_DISPLAY="${sock##*/}"
      break
    done
  fi
}

detect_output() {
  if [[ -n "${FOLIOSCAPE_OUTPUT:-}" ]]; then
    printf '%s\n' "$FOLIOSCAPE_OUTPUT"
    return
  fi
  wlr-randr | awk '/^[^[:space:]]/ { print $1; exit }'
}

set_power() {
  local mode="$1"
  command -v wlr-randr >/dev/null 2>&1 || {
    echo "folioscape-screen: wlr-randr is not installed (sudo apt install wlr-randr)" >&2
    exit 1
  }
  ensure_wayland
  local output
  output="$(detect_output)"
  if [[ -z "$output" ]]; then
    echo "folioscape-screen: could not find a Wayland display output" >&2
    exit 1
  fi
  wlr-randr --output "$output" "--$mode"
}

set_brightness() {
  local level="$1"
  if ! [[ "$level" =~ ^[0-9]+$ ]] || ((level < 0 || level > 100)); then
    echo "folioscape-screen: brightness level must be between 0 and 100" >&2
    exit 1
  fi
  command -v ddcutil >/dev/null 2>&1 || {
    echo "folioscape-screen: ddcutil is not installed (sudo apt install ddcutil)" >&2
    exit 1
  }
  local args=()
  if [[ -n "${FOLIOSCAPE_DDC_DISPLAY:-}" ]]; then
    args+=(--display "$FOLIOSCAPE_DDC_DISPLAY")
  fi
  ddcutil "${args[@]}" setvcp 10 "$level"
}

case "$cmd" in
  off)    set_power off ;;
  on)     set_power on ;;
  dim)    set_brightness "${2:-25}" ;;
  bright) set_brightness "${2:-80}" ;;
  *)
    echo "Usage: $0 {off|on|dim [0-100]|bright [0-100]}" >&2
    exit 2
    ;;
esac
