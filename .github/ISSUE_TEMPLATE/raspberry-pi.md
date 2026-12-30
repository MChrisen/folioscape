---
name: Raspberry Pi report
about: Report performance, display setup, or issues on a Raspberry Pi wall screen
title: '[Raspberry Pi] '
labels: raspberry-pi
---

## Hardware & environment

- **Pi model:** (e.g. Raspberry Pi 5 4GB / 8GB, Pi 4)
- **OS & browser:** (e.g. Raspberry Pi OS Bookworm, Chromium version)
- **Node.js version:** (`node -v`)
- **Display resolution & refresh rate:** (e.g. 1920x1080 @ 60Hz, 4K @ 30Hz)
- **URL flags used:** (e.g. `?screen`, `?tv`, `?res=720`)

## Performance (`?bench`) & thermals

Open the board with `?bench` appended to the URL for ~30 seconds and paste the overlay values:

- **p50 frame time:** ms
- **p95 frame time:** ms
- **FPS & canvas resolution:**
- **Pi temperature / throttling** (from `/api/health` or `vcgencmd measure_temp && vcgencmd get_throttled`):

## What happened?

Describe what worked well or what went wrong (no real portfolio data or screenshots with real amounts):
