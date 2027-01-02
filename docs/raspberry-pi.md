[← Folioscape](../README.md)

# Raspberry Pi 5

These steps are for Raspberry Pi OS (64-bit) with a desktop (Wayland / `labwc`). **The project has not yet tried them on a Pi 5 itself**, so expect to adjust a path or two, and please [tell us](https://github.com/MChrisen/folioscape/issues) what you had to change. Ready-to-use service files and scripts live in [`docs/pi/`](pi/).

## 1. Get Folioscape

Install [Node.js](https://nodejs.org) 22 or newer, then clone the repository:

```bash
git clone https://github.com/MChrisen/folioscape.git
cd folioscape
```

Check where Node.js is installed, because step 2 needs the exact path:

```bash
which node
```

## 2. Start the server with the machine

Copy [`docs/pi/folioscape.service`](pi/folioscape.service) into place and adjust `User`, `WorkingDirectory` and `ExecStart` if your user name, folder or Node.js path differs:

```bash
sudo cp docs/pi/folioscape.service /etc/systemd/system/
sudo nano /etc/systemd/system/folioscape.service
```

Enable the time-sync target and the service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now systemd-time-wait-sync folioscape.service
```

The service waits for the network and system clock before starting, stops cleanly, and restarts itself after 5 seconds if anything fails. It also asks for at most 512 MB of memory; Raspberry Pi OS only enforces that when the memory controller is switched on (`cat /sys/fs/cgroup/cgroup.controllers` lists `memory`).

## 3. Open the board as a self-healing kiosk

Make sure the scripts are executable and install [`docs/pi/folioscape-kiosk.service`](pi/folioscape-kiosk.service) as a user service (without `sudo`):

```bash
chmod +x docs/pi/folioscape-kiosk-start.sh docs/pi/folioscape-screen.sh
mkdir -p ~/.config/systemd/user
cp docs/pi/folioscape-kiosk.service ~/.config/systemd/user/
systemctl --user daemon-reload
```

Then let the desktop start it when it logs in. `labwc` does not start user services by itself, so this line is needed:

```bash
mkdir -p ~/.config/labwc
cat >> ~/.config/labwc/autostart <<'EOF'
systemctl --user import-environment WAYLAND_DISPLAY DISPLAY XDG_CURRENT_DESKTOP
systemctl --user --no-block start folioscape-kiosk.service
EOF
```

Reboot once and check that the board comes up on its own.

[`docs/pi/folioscape-kiosk-start.sh`](pi/folioscape-kiosk-start.sh) handles three things automatically:

- **No broken screen after a power cut.** It polls `http://127.0.0.1:8787/api/health` for up to 60 seconds before starting Chromium, so a reboot never lands on `ERR_CONNECTION_REFUSED`.
- **Automatic crash recovery.** Because Chromium runs under `systemd --user` with `Restart=always`, a tab or browser crash brings the board back within seconds.
- **Wayland GPU acceleration and RAM cache.** Chromium opens `http://127.0.0.1:8787/?screen=Wall` with V3D hardware rasterisation and keeps its disk cache in `/tmp/chromium-cache`, away from the SD card when `/tmp` is in memory (see step 6).

**Does the server run somewhere else,** such as on your [Home Assistant computer](home-assistant.md)? Then skip step 2 and tell the kiosk where it is with `systemctl --user edit folioscape-kiosk.service`:

```ini
[Service]
Environment=FOLIOSCAPE_SERVER=http://192.168.1.10:8787
Environment=FOLIOSCAPE_SCREEN=Wall
```

## 4. Daily clean refresh

A browser that runs for weeks can slowly use more memory. Install the refresh timer to restart Chromium cleanly at `06:35` every morning, just after the screen is switched on in step 7:

```bash
cp docs/pi/folioscape-kiosk-refresh.service docs/pi/folioscape-kiosk-refresh.timer ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now folioscape-kiosk-refresh.timer
```

## 5. Measure frame times with `?bench`

To verify smooth rendering on your Pi 5, open the board with `?bench`:

```text
http://127.0.0.1:8787/?bench
```

`?bench` shows live frame timing so you can confirm Chromium is using the Pi 5's V3D GPU rather than falling back to software rendering.

## 6. Protect the SD card and recover from hangs

A wall board runs 24/7. Three small system settings keep writes off the SD card and recover automatically from kernel freezes.

**RAM cache for Chromium.** Set in `folioscape-kiosk-start.sh` with `--disk-cache-dir=/tmp/chromium-cache`. Check with `df -h /tmp` that `/tmp` is mounted on `tmpfs` (RAM); if not, add `tmpfs /tmp tmpfs defaults,noatime,nosuid,nodev,size=256M 0 0` to `/etc/fstab`.

**Keep system logs in RAM (`journald`).** Prevent continuous log writes to the SD card:

```bash
sudo mkdir -p /etc/systemd/journald.conf.d
sudo tee /etc/systemd/journald.conf.d/folioscape.conf >/dev/null <<'EOF'
[Journal]
Storage=volatile
RuntimeMaxUse=32M
EOF
sudo systemctl restart systemd-journald
```

**Enable the Linux hardware watchdog.** If the kernel ever hangs, the Pi's built-in watchdog reboots it automatically after 15 seconds:

```bash
sudo mkdir -p /etc/systemd/system.conf.d
sudo tee /etc/systemd/system.conf.d/watchdog.conf >/dev/null <<'EOF'
[Manager]
RuntimeWatchdogSec=15
RebootWatchdogSec=2min
EOF
```

Reboot once for the watchdog configuration to take effect.

## 7. Night sleep and hardware brightness

First turn off the desktop's own screen blanking in `sudo raspi-config` under *Display Options*, so the board stays awake all day.

Folioscape's **Dim the screen at night** setting darkens the image. There are two ways to also put the display itself to sleep.

**From your phone or from Home Assistant.** The screen helper listens to the board and switches the display when you do, so a presence sensor can decide:

```bash
sudo apt install wlopm ddcutil
sudo usermod -aG i2c "$USER"
cp docs/pi/folioscape-screen-helper.service ~/.config/systemd/user/
systemctl --user daemon-reload
echo 'systemctl --user --no-block start folioscape-screen-helper.service' >> ~/.config/labwc/autostart
```

If the server runs somewhere else, or the screen is not called `Wall`, set the same two `Environment=` lines as for the kiosk with `systemctl --user edit folioscape-screen-helper.service`. With a PIN, run the helper once by hand so it can get a key of its own, and stop it with Ctrl+C:

```bash
FOLIOSCAPE_PIN=… node tools/screen-helper.mjs --server http://192.168.1.10:8787 --screen Wall
```

Then reboot once. The helper has not been tried on a real Pi yet, so [tell us](https://github.com/MChrisen/folioscape/issues) how it goes.

**At fixed times.** Choose one of the two, otherwise they work against each other. [`docs/pi/folioscape-screen.sh`](pi/folioscape-screen.sh) needs nothing but `cron`. It can power the display down completely at night and dim its hardware backlight in the evening:

- **`off` / `on` via `wlr-randr`** switches the display output off at night, so the monitor goes to sleep and there is no glow in a dark room.
- **`dim` / `bright` via `ddcutil`** adjusts the monitor's own hardware brightness (`VCP 10`) if your monitor supports DDC/CI. Install with `sudo apt install ddcutil` and make sure your user is in the `i2c` group (`sudo usermod -aG i2c "$USER"`).

Schedule it with `crontab -e`:

```cron
0  21 * * * /home/pi/folioscape/docs/pi/folioscape-screen.sh dim 25
0  23 * * * /home/pi/folioscape/docs/pi/folioscape-screen.sh off
30  6 * * * /home/pi/folioscape/docs/pi/folioscape-screen.sh on
31  6 * * * /home/pi/folioscape/docs/pi/folioscape-screen.sh bright 80
```

If you prefer systemd user timers over cron, pair a `Type=oneshot` unit calling `folioscape-screen.sh off` (and another for `on`) with an `OnCalendar=` timer in `~/.config/systemd/user/`.

## 8. Add your portfolio and secure the home network

Open `http://<the address of the Pi>:8787/config.html` on your phone or computer.

- **Set a PIN right away.** Without a PIN, anyone on your local network can see and edit the portfolio. `config.html` shows a reminder in the **PIN** section whenever the server is reachable on the LAN without a PIN, and lets you log out other devices at any time.
- **Check board status.** At the bottom of `config.html`, the **System** section shows uptime, latest Yahoo price update, connected screens, memory, free disk space, Pi CPU temperature (and any throttling notice), plus a **Reload board** button.
- **Separate guest Wi-Fi.** Keep the Pi on your main home network so visitors on a guest Wi-Fi cannot reach port `8787`.
- **Keep it off the public internet.** Never port-forward `8787` on your router. If you want to check or update the board away from home, connect over a private VPN such as [Tailscale](https://tailscale.com).
