# Folioscape

## Get started

1. Start the app and open it from the sidebar. Import your trades, or add a few by hand. Everything stays on this computer, and it is part of Home Assistant's backups.
2. Open `http://<the address of Home Assistant>:8787/?screen=Wall` on the screen on the wall. Any name will do. It is what the screen is called in Home Assistant.
3. Install the **Folioscape integration** to control the board from Home Assistant: guest mode, screens that follow a presence sensor, casting, and the numbers of the day. It is found by itself under **Settings > Devices & services** afterwards. The [guide](https://github.com/MChrisen/folioscape/blob/main/docs/home-assistant.md) has the link and ready-made automations.

Home Assistant's computer does not draw anything itself. The machine with the screen does, so a Home Assistant Green is enough here, while the wall wants a Raspberry Pi 5 or better.

## Who can see it

Everybody on your home network can open the board, until you choose a PIN in the settings. Home Assistant has a key of its own and is not asked for it.

Do not forward port 8787 to the internet. Use Home Assistant's own remote access and open Folioscape from the sidebar.

## Options

There are none here. Everything is set in Folioscape itself. Under **Network** you can change the port, or close it if you only open the board inside Home Assistant.

## Moving from a Raspberry Pi

Choose **Download a backup** in the settings on the old one, and **Restore a backup** here.
