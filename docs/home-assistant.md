# Folioscape in Home Assistant

Let a presence sensor wake the screen, hide the amounts when there are guests, or put the landscape on the TV when the market opens.

There are two parts. Use one or both:

| | What it does | You need |
| --- | --- | --- |
| **The integration** | Controls the board from Home Assistant, wherever the board runs | Home Assistant 2026.11 or newer |
| **The app** | Runs the Folioscape server on your Home Assistant computer | Home Assistant OS |

Home Assistant's computer only serves the page. The machine with the screen draws it, so the app runs well on a Home Assistant Green, while the wall wants a [Raspberry Pi 5](raspberry-pi.md) or better.

## Run it on your Home Assistant computer

[![Add the app repository to Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FMChrisen%2Ffolioscape)

1. Press the button, add the repository, and install **Folioscape**.
2. Start it, and open it from the sidebar to add your trades. Moving from another machine? Download a backup there and restore it here.
3. Open `http://<the address of Home Assistant>:8787/?screen=Wall` on the screen on the wall. `Wall` is the name it gets in Home Assistant.

Your portfolio is part of Home Assistant's own backups.

**Choose a PIN in the settings.** Until you do, everybody on your home network can see and change the portfolio. Never forward port 8787 to the internet.

## Add the integration

[![Open Folioscape in the Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=MChrisen&repository=folioscape&category=integration)

1. Press the button and download **Folioscape**. Home Assistant may warn that it comes from the community and not from them. Restart Home Assistant afterwards.
2. Folioscape is now under **Settings > Devices & services** as discovered. Press **Add**. If it is not there, press **Add integration**, choose **Folioscape** and type the address you open the board on.
3. Type your PIN if you have one. Home Assistant swaps it for a key of its own and forgets the PIN.
4. Choose whether Home Assistant may know your amounts. They are off to begin with, and then it only ever gets percentages.

## Your screens

A screen becomes a device in Home Assistant when its address has a name:

```text
http://<the address of the board>:8787/?screen=Kitchen
```

It can be switched off and on, dimmed, and you can see whether it is open. **Screens** switches all of them at once.

A web page can only turn black, and a black LCD still glows. On a Raspberry Pi the [screen helper](raspberry-pi.md#7-night-sleep-and-hardware-brightness) puts the monitor itself to sleep and sets its real brightness. On a tablet with Fully Kiosk Browser, switch its own screen entity instead.

Touching a screen that is off wakes it.

## Ready-made automations

| | |
| --- | --- |
| **The screen follows a presence sensor** | [Import](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FMChrisen%2Ffolioscape%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Ffolioscape%2Fscreen_follows_presence.yaml) |
| **Guest mode when there are guests** | [Import](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FMChrisen%2Ffolioscape%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Ffolioscape%2Fguest_mode_follows.yaml) |
| **Show the board on a TV or a tablet** | [Import](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FMChrisen%2Ffolioscape%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Ffolioscape%2Fshow_on_a_screen.yaml) |
| **When something happens** (a visit, a record, earnings) | [Import](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FMChrisen%2Ffolioscape%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Ffolioscape%2Ftell_me.yaml) |
| **A reminder before earnings** | [Import](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FMChrisen%2Ffolioscape%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Ffolioscape%2Fearnings_reminder.yaml) |
| **A lamp in the light of the day** | [Import](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2FMChrisen%2Ffolioscape%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Ffolioscape%2Flamp_follows_the_day.yaml) |

## Show it on a TV

The action **Folioscape: Show on a screen** opens the board on:

- Chromecast and Google TV
- Android TV and Fire TV, with a browser installed, such as TV Bro
- LG TVs with webOS
- tablets with Fully Kiosk Browser

```yaml
action: folioscape.cast
data:
  entity_id: media_player.living_room_tv
  screen: Living room
  guest: true # only percentages on this screen, always
```

It gets past the PIN by itself, once, and becomes a screen of its own that can be dimmed and switched off.

This has not been tried on real televisions yet, so [tell us](https://github.com/MChrisen/folioscape/issues) how it goes. The landscape is drawn by the device you cast to. Recent Google TV devices are the best bet. An old Chromecast dongle may be too slow for it. Samsung and Apple do not let Home Assistant open a web page, so use a Chromecast there.

## Everything it adds

**Controls**

- **Screens**, and one switch and one brightness for each screen
- **Guest mode**: hides every amount until 03:00. The action `folioscape.guest_mode` also takes a duration, or stays on until you turn it off
- **Dim tonight**, and night dimming with its hours and strength
- **Show the weekend view**, **Give the man an idea** and **Reload the boards**
- **Market rhythm**, language, currency, clock, seasons, flag, visits, the man's antics and Christmas

**Numbers**

- The day in percent, for the portfolio and for each stock
- The weather in the landscape in one word, best and worst today
- Whether the market is open, and when it opens and closes next
- The next earnings, and a calendar with all of them
- Time-weighted return, gain in percent, stones in the cairn and the way to the next milestone
- Total value, gain and the day in money, if you have said yes to amounts

**Moments**, an event entity that fires when the market opens or closes, a stock comes to visit, earnings are out, a record is set, the meadow is in bloom (+5%) or there is thunder (−3.5%). Each at most once a day.

Stocks you have hidden on the board are hidden here too.

## Put the board on a dashboard

Add a **Webpage** card with `http://<the address of the board>:8787/?guest`, which shows percentages only. It works when you open Home Assistant over `http` at home. If its address starts with `https`, the browser blocks the card. With the app you can still open Folioscape from the sidebar.

## Privacy

Your trades and amounts stay at home. The integration talks only to your own server, and the server looks up prices and company names [as it always does](../README.md#your-data). Home Assistant keeps a history of what its sensors show, and everybody who can log in to it can see them. That is why amounts are off until you turn them on.

Guest mode hides the amounts on the screens, not in Home Assistant.

## If something is wrong

- **It is not found by itself.** Home Assistant and the board must be on the same network. Otherwise type the address.
- **The board has got a new address.** Press the three dots on the integration and choose **Reconfigure**. With a PIN, Home Assistant does not follow by itself, because another device could pretend to be the board.
- **The TV stays black or says it cannot connect.** Open **Configure** on the integration and enter the address a TV can reach, such as `http://192.168.1.10:8787`.
- **A screen has the wrong name.** The name comes from its address. Change it there, and delete the old device.
- **Home Assistant asks for the PIN again.** It does when you change the PIN or sign out other devices.

Report the rest [on GitHub](https://github.com/MChrisen/folioscape/issues). The diagnostics you can download from the integration say nothing about what you own.
