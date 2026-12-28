[← Folioscape](../README.md)

# Raspberry Pi

These steps are for Raspberry Pi OS with a desktop. **They have not yet been tried on a Pi 5 by the project**, so expect to adjust a path or two.

## 1. Get Folioscape

Install [Node.js](https://nodejs.org) 22 or newer, and then:

```bash
git clone https://github.com/MChrisen/folioscape.git
```

Check where Node.js is, because step 2 needs the path:

```bash
which node
```

## 2. Start the server with the machine

Save this as `/etc/systemd/system/folioscape.service`, with your own user name and folder:

```ini
[Unit]
Description=Folioscape
Wants=network-online.target time-sync.target
After=network-online.target time-sync.target

[Service]
User=pi
WorkingDirectory=/home/pi/folioscape
ExecStart=/usr/bin/node server.mjs
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

The board waits for the clock to be set, because a Pi without a clock battery starts with the wrong time.

```bash
sudo systemctl enable --now systemd-time-wait-sync folioscape
```

## 3. Open the board in full screen

Let the desktop start Chromium when it logs in:

```bash
chromium --kiosk --noerrdialogs --disable-session-crashed-bubble "http://localhost:8787/?screen"
```

`?screen` makes the page fill the screen and hides everything but the board.

## 4. Keep the screen on

Turn off screen blanking in `sudo raspi-config` under *Display Options*.

## 5. Add your portfolio

Open `http://<the address of the Pi>:8787/config.html` on your phone or computer. Choose a PIN if others use your network.
