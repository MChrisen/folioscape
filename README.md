<div align="center">

# Folioscape

**Your stock portfolio as a living landscape on the wall.**

The day's price curve is the land. The weather is your result.<br>You can tell how the day is going from across the room, without reading a number.

### [▶ Try the live demo](https://mchrisen.github.io/folioscape/)

Right in your browser, with nothing to install. Play a day, change the weather or try an earnings day.<br>
Or see it with [stocks you choose yourself](https://mchrisen.github.io/folioscape/?tickers=AAPL:30,NVDA:30,GOOGL:20,AMZN:20). The prices in the demo are invented.

[Quick start](#quick-start) · [Features](#features) · [Guide](docs/guide.md) · [PC & TV](docs/tv.md) · [Raspberry Pi](docs/raspberry-pi.md) · [Make your own theme](docs/development.md#themes)

<a href="https://mchrisen.github.io/folioscape/"><img src="docs/images/a-day.webp" width="100%" alt="Five moments of a trading day: the man asleep by the fire at night, coffee at sunrise, a grey morning, a chase after his hat at midday and a dance by the gramophone at sunset"></a>

<sub>Moments from an ordinary trading day, at the pace you see them on the wall. Every picture on this page is the real board, with an invented portfolio and invented prices.</sub>

</div>

## Why

Portfolio apps want your attention: red and green, blinking prices, one more thing to tap. Folioscape is made to hang on a wall and be nice to live with. Nothing flashes when a price changes. A normal day is calm, a bad day is rain rather than an alarm, and a really good day is worth walking over to look at.

- **No account, no cloud, no API key, no tracking.** Your trades stay on your own machine.
- **Nothing to install** besides Node.js. No dependencies and no build step.
- **Drawn live.** Sky, grass, water and clouds are painted in code by the graphics card, moment by moment. There is no video and no stock photo behind it.

## Features

### The weather is your result

The scale is the same every day, so you learn to read it. A quiet −1.5% is a grey sky over a lake. At −3.5% there is thunder. At +5% the fields are in flower.

<p align="center">
<img src="docs/images/minus-8.webp" width="49%" alt="A day at minus 8 percent: a waterspout over a dark lake, and the man leaning into the rain with his umbrella">
<img src="docs/images/plus-8.webp" width="49%" alt="A day at plus 8 percent: fields of flowers under a towering cloud, and the man cheering on the hill">
</p>

<img src="docs/images/weather.webp" width="100%" alt="Six landscapes: a waterspout at minus 7 percent, a storm at minus 3.5, grey sky at minus 1.5, blue sky at plus 1.5, green meadows at plus 3 and fields of flowers at plus 5">

### It follows the market around the clock

Overnight, pre-market, open and after hours each have their own light. The man with the red scarf walks along the curve and shows how far the day has come. At night he sleeps by the fire.

<img src="docs/images/hours.webp" width="100%" alt="The same landscape overnight, in the pre-market, with the market open and after hours">

### And the seasons where you live

<img src="docs/images/seasons.webp" width="100%" alt="The same landscape in spring, summer, autumn and winter">

### Earnings days change the whole world

When one of your companies reports, the landscape becomes theirs for the day. Eight companies have a world of their own: SpaceX, Tesla, Palantir, Anthropic, Apple, NVIDIA, Alphabet and Amazon.

<img src="docs/images/worlds.webp" width="100%" alt="Mars with a rocket for SpaceX, a green future for Tesla, mountains under surveillance for Palantir, layers of warm paper for Anthropic, a round campus in an orchard valley for Apple, emerald hills and a floating prism for NVIDIA, tent roofs by the bay for Alphabet and glass spheres by the water for Amazon">

The man lives in them too. A drone brings him a parcel on Amazon's day, and a driverless car stops for him on Alphabet's.

<p align="center">
<img src="docs/images/man-drone.webp" width="49%" alt="A drone puts a parcel down beside the man, who kneels and opens it">
<img src="docs/images/man-waymo.webp" width="49%" alt="A driverless car stops beside the man, and he waves">
</p>

Every other company gets a scene for its industry, looked up automatically, so no stock is left out.

<img src="docs/images/industries.webp" width="100%" alt="Ten scenes in the mist: basalt columns for chips, an observatory for software, white terraces for health, a bridge for finance, wind turbines for energy, a platform for oil, cranes for industry, a market town for consumer goods, a quarry for materials and a cedar for everything else">

The board also says whether the report comes before the open or after the close. If a stock rises 5% or more on an ordinary day, its company sends a visitor instead.

### On weekends you see the whole journey

When the market closes for the week, the history of your portfolio grows across the screen from the first purchase until today, one layer of earth for each stock. You also see how the week went and who reports next.

<img src="docs/images/the-years.webp" width="100%" alt="The portfolio growing year by year as layers of earth while the man walks along the top">

### He has a life of his own

Now and then the man gets an idea. There are more than 20 of them, and they never get in the way of the numbers.

<p align="center">
<img src="docs/images/man-balloon.webp" width="49%" alt="The man is lifted off the hill by a red balloon">
<img src="docs/images/man-swing.webp" width="49%" alt="The man swings under a tree he has planted">
</p>

<p align="center">
<img src="docs/images/man-painter.webp" width="49%" alt="The man paints the sunset on an easel">
<img src="docs/images/man-ladder.webp" width="49%" alt="The man climbs a stepladder and looks into the distance through a telescope">
</p>

### The land remembers

Every stock you own has a tree that grows for as long as you keep it. Each new record adds a stone to the cairn. The first time rising prices carry you past a round amount, a boulder with the number stands there for the day.

Some things are rare on purpose: northern lights on a great night, a rainbow when a bad morning turns around, a snowman at Christmas, and mist when the market does nothing at all.

<img src="docs/images/rare.webp" width="100%" alt="Northern lights over a field of flowers, a rainbow over a lake, a snowman in the snow and a landscape in mist">

### Guests see percentages, not your money

One tap on your phone takes every amount off the board. It switches back by itself at 03:00.

<img src="docs/images/guest-mode.webp" width="100%" alt="The board in guest mode, with the day's percentage as the big number and no amounts">

### Your phone is the remote control

Open the settings page on your phone and add it to the home screen. It shows the same numbers as the wall, tells you what is happening up there right now, and lets you dim the screen for the evening or show the weekend view. You can hide the amounts on the phone alone, or keep a single stock off the board.

<img src="docs/images/phone.webp" width="100%" alt="Three phone screens: the portfolio with today's result, a list of what is on the wall right now, and the controls for the room">

### It lives in Home Assistant

Let a presence sensor wake the screen when you walk in. Hide the amounts when there are guests. Put the landscape on the TV when the market opens, or let a lamp take the light of the day. The server can run on your Home Assistant computer, too.

[![Open Folioscape in the Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=MChrisen&repository=folioscape&category=integration) [![Add the Folioscape app to Home Assistant](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FMChrisen%2Ffolioscape)

The [Home Assistant guide](docs/home-assistant.md) has six ready-made automations.

### Set up from your phone or computer

Drop in the file from your broker or type the trades yourself. If the format is new to Folioscape, it guesses the columns, shows you how it reads them and remembers your answer.

<p align="center">
<img src="docs/images/import.webp" width="49%" alt="The import step, where each column of an unknown file has been matched and the trades are read back in plain words">
<img src="docs/images/settings.webp" width="49%" alt="The settings page with four invented stocks, their value and their gain">
</p>

**Also included**

- Stock splits, several brokers at once, and trades by hand mixed with files
- 11 currencies, any time zone, 12 or 24 hour clock, both hemispheres
- English and Danish
- Several screens at once, all updated within seconds
- PIN, night dimming, and backup to one file
- A mode for TVs that is driven with the remote control
- Your own name for a stock, and the choice to leave it off the board
- Keeps the last prices and says how old they are if the network is gone

## Quick start

You need [Node.js](https://nodejs.org) 22 or newer.

Download the folder or clone the repository, then double-click `Start Folioscape.command` (Mac) or `Start Folioscape.bat` (Windows). Your browser opens on the board by itself.

From a terminal:

```bash
git clone https://github.com/MChrisen/folioscape.git
cd folioscape
node server.mjs --open
```

You will see an invented portfolio, with buttons under the board to try the weather, the seasons and the earnings days.

When you are ready for your own, open `http://localhost:8787/config.html`, add your trades and save. The board changes by itself.

**On a computer or TV:** You do not need a Raspberry Pi — Folioscape runs on any Mac, Windows PC, Smart TV or Apple TV. See the [PC & TV guide](docs/tv.md).

**With Home Assistant:** Install Folioscape as an app on the computer Home Assistant already runs on. See the [Home Assistant guide](docs/home-assistant.md).

**On the wall:** Folioscape is also set up for a Raspberry Pi 5 and a 1920 × 1080 screen. The [Raspberry Pi guide](docs/raspberry-pi.md) starts it with the machine and opens it in full screen. It has not been tried on a Pi yet, so tell us how it goes.

## Which brokers?

| Broker | Status |
|---|---|
| Saxo, Nordnet | Read directly, and tried with real exports |
| Avanza, DEGIRO, eToro, Freetrade, Interactive Brokers, Revolut, Schwab, Swissquote, Trading 212 | Should be recognised. Built from public sample files, not yet tried with a real account |
| Any other | You point out which column is which, once |

There is also an empty template to fill in.

## Your data

- Your portfolio is stored in `~/.folioscape` on your own machine, outside the project folder.
- To find prices, industries and company names, the server sends ticker symbols, names, search words and ISIN codes to Yahoo Finance, Wikidata and Wikimedia Commons. It never sends amounts, share counts, trades or account numbers.
- The page loads nothing from other sites.
- **Without a PIN, anyone on your network can see and change the portfolio.** The server is meant for a home network, where it announces itself so Home Assistant can find it, and must not be exposed to the internet.

## Good to know

- Prices come from Yahoo Finance's unofficial interface. It is free, but it can be delayed or stop working without notice.
- Folioscape is built for US-listed stocks. Other exchanges work, but their opening hours and holidays have not been checked against an official source.
- Only shares count. Dividends are listed on the settings page, and options and cash are left out.
- At most eight stocks are shown by name. The rest share one column.

## Learn more

- **[Guide](docs/guide.md):** read the board, add a portfolio, all settings, guest mode
- **[PC & TV](docs/tv.md):** run on a Mac, Windows PC, Smart TV or Apple TV without a Raspberry Pi
- **[Raspberry Pi](docs/raspberry-pi.md):** from an empty Pi to a board on the wall
- **[Home Assistant](docs/home-assistant.md):** control the board, run it on your Home Assistant computer, cast it to a TV
- **[Development](docs/development.md):** make a theme, server options, how the code is organised, tests

Ideas, bug reports and new themes are welcome. Please keep real trades, account numbers and broker exports out of issues and pull requests.

## License

[MIT](LICENSE). Use it, change it and share it, as long as the license text follows along. It covers the code and the artwork made for Folioscape, not the company names and wordmarks or the font listed below.

## Credits

Company names and wordmarks belong to their owners. Folioscape is not affiliated with or endorsed by any of them, nor by any broker or by Yahoo. Nothing on the board is investment advice.

The prices in the example are invented, like the portfolio. `js/logo-pack.js` holds public-domain company wordmarks from Wikimedia Commons, where they are listed as public domain. The address of each file is noted there.

The font is [Albert Sans](https://github.com/usted/Albert-Sans), used under the SIL Open Font License 1.1.
