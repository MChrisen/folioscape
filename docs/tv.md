[← Folioscape](../README.md)

# PC & TV

You do not need a Raspberry Pi to put Folioscape on a desk monitor or a living-room TV. Your Mac or Windows PC runs the server directly, and any screen on the same home Wi-Fi can open the board in a browser.

- [On a Mac or Windows PC](#on-a-mac-or-windows-pc)
- [On a Smart TV](#on-a-smart-tv)
- [On Apple TV](#on-apple-tv)
- [TV mode and remote controls](#tv-mode-and-remote-controls)

## On a Mac or Windows PC

Install [Node.js](https://nodejs.org) 22 or newer, then download the folder or clone the repository.

- **macOS:** double-click `Start Folioscape.command`.
- **Windows:** double-click `Start Folioscape.bat`.
- **From a terminal:** run `node server.mjs --open`.

The launcher starts Folioscape and opens `http://localhost:8787/` in your default browser. If Folioscape is already running, double-clicking the launcher again simply opens the board without starting a second copy. Keep the launcher window open while you want the board and TV address to stay reachable.

**First time after downloading a ZIP:** Operating systems flag scripts downloaded from the web (unlike folders cloned with `git clone`):

- **macOS (Gatekeeper):** Control-click `Start Folioscape.command` and choose **Open**, then confirm. If macOS still blocks it, allow it under *System Settings → Privacy & Security* and double-click it once more.
- **Windows (SmartScreen):** click **More info**, then **Run anyway**.

**Full screen, settings and keeping the display awake:** Once your portfolio is saved, `http://localhost:8787/` opens straight into the full-window board with no demo controls. Open settings anytime at `http://localhost:8787/config` or press `i` (or `,`) on the board. Press `f` for true full screen (or `F11` on Windows / `Control + Command + F` on macOS) and `g` for guest mode. While the board fills the screen, Folioscape uses Screen Wake Lock to keep the display awake on its own. (Add `?demo` if you ever want the demo controls back.)

## On a Smart TV

Keep Folioscape running on your Mac or Windows PC on the same home Wi-Fi. The launcher window prints the address for your TV:

```text
On a TV:      http://<your-computer-ip>:8787/?tv
```

**Google TV, Android TV and Fire TV**

Install **TV Bro**, **BrowseHere** or **Fully Kiosk Browser** from the TV app store and open `http://<your-computer-ip>:8787/?tv`. Bookmark the address so you only enter it once.

**Samsung (Tizen) and LG (webOS)**

Open `http://<your-computer-ip>:8787/?tv` in the TV's built-in web browser and bookmark it. Turn off the TV's *Screen Saver*, *Auto Power Off* and *Eco timer* in TV settings so the screen does not dim or shut itself off during the day.

**Chromecast**

In Chrome or Edge on your computer, open `http://localhost:8787/?tv`, open the browser menu and choose **Cast tab** to send the board to your TV in two clicks.

## On Apple TV

Apple TV does not have a built-in web browser, and direct AirPlay from a browser tab only supports standard video elements — not a live WebGL canvas drawn in code.

From a Mac, use **AirPlay → Extended Display** instead:

1. Open **Control Centre → Screen Mirroring** on your Mac and select your Apple TV.
2. Choose **Use as Separate Display** (Extended Display).
3. Drag a browser window with `http://localhost:8787/?tv` onto the Apple TV display and put it in full screen.

Your Mac stays free for normal use while the Apple TV shows the board at full resolution.

## TV mode and remote controls

Adding `?tv` to the address tunes the board for a television:

- **5% text safe area.** Numbers, labels and status lines stay inside a 5% margin so TV overscan never clips them, while the landscape itself still fills the screen edge to edge.
- **Remote controls.** Use your TV remote directly on the board:

| Remote key | Action |
|---|---|
| **OK / Enter** | Toggle full screen |
| **Up / Down** | Toggle guest mode (percentages only, no amounts) |
| **Right / Left** | Show the phone settings QR code for 15 seconds |

**If a TV browser feels sluggish:** Add `res=720` to the address — `http://<your-computer-ip>:8787/?tv&res=720`. It lowers only the WebGL landscape canvas while keeping every number and label crisp.

**Privacy on your home Wi-Fi:** If guests share your Wi-Fi, set a PIN on `config.html` (scan the QR code on the TV with your phone to open settings).
