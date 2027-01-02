[← Folioscape](../README.md)

# Guide

- [Reading the board](#reading-the-board)
- [Adding your portfolio](#adding-your-portfolio)
- [Settings](#settings)
- [Guest mode](#guest-mode)
- [Your data and privacy](#your-data-and-privacy)
- [Prices](#prices)

## Reading the board

| You see | It means |
|---|---|
| The land | The day's curve. Above the horizon the day is in profit, below it water appears |
| The man with the red scarf | How far the day has come. The land to his right is not written yet |
| The weather | The size of the day's result, on the same scale every day |
| The layers in the ground | Your stocks. The thickest layer is your largest position |
| A visitor in the distance | One of your stocks is up at least 5% |
| A completely different landscape | One of your stocks reports earnings today |
| The weekend | The whole portfolio since your first purchase, how the week went, and who reports in the week to come |

The limits are fixed and the same for every stock, however volatile it is and however little you own of it.

| Result today | What happens |
|---|---|
| Around 0% | Mist and still air |
| +3% | Green meadows and clear light |
| +5% | Flowers everywhere and towering clouds |
| −3.5% | Thunder |
| −7% | A waterspout |

The board also follows the four sessions of the US market (overnight, pre-market, open and after hours) and the seasons where you live. A few things are rare on purpose: a new record, a rainbow after a bad morning, and Christmas.

**The land remembers.** Every stock you own has a tree, at most eight, that grows for as long as you keep it. The cairn gets a stone for every new record. When rising prices carry the portfolio past a round amount for the first time, a boulder with the amount stands there for the day. Amounts reached by buying more do not count. All of it is worked out from your trades and the price history, so it looks the same after a restart or on another machine.

<img src="images/weekend.webp" width="100%" alt="The history of the portfolio as layers of earth">

**The weekend and market holidays.** The history of the portfolio takes the place of the day. It grows across the screen when the weekend begins, and once more at 9:30 on Saturday. The week's result counts price movements only: deposits and purchases are never a gain, and a stock bought during the week counts from the close that day. If prices are missing for more than a tenth of the portfolio, the week is left out.

**Earnings days.** Under the clock the board says whether the report comes before the open or after the close, when Yahoo knows. It says that the earnings are out only when Yahoo has the actual result, never because the expected time has passed, so it can be a little behind the news. If the report came after the close and the share has moved at least 1% since, that is shown too.

<img src="images/evening.webp" width="100%" alt="The board on a summer evening with an invented portfolio">

## Adding your portfolio

**From a file.** Export your transactions as Excel or CSV and drop the file on the settings page. You can add files from several brokers.

| Broker | Status |
|---|---|
| Saxo, Nordnet | Read directly, and tried with real exports |
| Avanza, DEGIRO, eToro, Freetrade, Interactive Brokers, Revolut, Schwab, Swissquote, Trading 212 | Should be recognised. Built from public sample files, not yet tried with a real account |
| Any other | You point out which column is which, and the board remembers it |

You can also fetch an empty template from the settings page and fill it in.

**By hand.** Search for a stock, enter the number of shares, the date and the price. The closing price of that day is suggested. Trades by hand and files can be mixed.

Stock splits are handled automatically. A purchase made today counts as if you had owned the shares since yesterday's close, so the day's result can be slightly off until tomorrow.

## Settings

Everything is set on `config.html`. The first five follow your browser until you choose something yourself.

Two devices can change the portfolio at the same time. The one that saves last sees both changes before anything is saved.

| Setting | Choices |
|---|---|
| Language | English or Danish |
| Currency | The currency the portfolio is counted in, 11 to choose from. Share prices stay in their own currency |
| Time zone | Any |
| Clock | 12 or 24 hours |
| Hemisphere | Decides which season it is |
| Name | Shown above the total. The first setup suggests one |
| Market rhythm | Which exchange the board's day follows. Automatic is the exchange that holds the largest share of the portfolio |
| Flag | The flag the man carries |
| Visitors | Whether rising stocks come to visit |
| The man's antics | Whether he flies a kite, reads a book and so on |
| Christmas | Whether December is celebrated |
| Night dimming | Darkens the screen from 23:00 to 06:30. Off by default, and offered during the first setup. The hours and the strength can be changed |
| Dim tonight | Dims every screen now, until 03:00 |
| Show weekend | Shows the weekend view on the board for five minutes |
| Hide amounts on this device | Only the page you are looking at. The board does not change |
| Guest mode | Percentages only, until 03:00. The switch is at the top of the page |
| PIN | Asked for once on each device. Optional. Choosing or changing it also disconnects the devices that are already connected |
| Backup | One file with your trades and settings, without the PIN and account numbers |

**One stock at a time.** Open a stock on the settings page to give it another name on the board or to keep it off the board. A hidden stock still counts in the total, but it is not named, does not visit and has no earnings day.

**Screens.** Open the board with a name, `?screen=Kitchen`, and it gets a switch of its own on the settings page. A screen that is off fades to black and stops drawing. Touch it to wake it. [Home Assistant](home-assistant.md) can switch and dim the same screens, and a Raspberry Pi can put [the monitor itself](raspberry-pi.md#7-night-sleep-and-hardware-brightness) to sleep.

**On your phone.** Add `config.html` to the home screen and it opens like an app. **On the wall right now** says what moves most, who reports next, how many stones the cairn has and how far it is to the next milestone.

## Guest mode

One tap at the top of `config.html` takes every amount off the board. The day's percentage becomes the big number, the weekend shows each stock's share of the portfolio, a milestone stone is left blank, and share prices stay, because they are public. Every screen follows within seconds.

It switches itself off at 03:00 local time, and a restart of the server in the meantime does not bring the amounts back.

Guest mode changes what the board shows, not who has access. The settings page on your own phone still shows the amounts, and anyone who can open it can read them, so choose a PIN if guests use your network. A device without the PIN gets no portfolio data at all, in guest mode or not.

To always keep one screen in guest mode, open the board with `?guest`.

## Your data and privacy

- The portfolio is stored on your machine in `~/.folioscape`, outside the project folder, so it cannot be committed by accident.
- The server sends ticker symbols, search words, company names and ISIN codes to Yahoo Finance, Wikidata and Wikimedia Commons. It never sends amounts, share counts, trades or account numbers.
- The page itself loads nothing from other sites. The font is part of the project.
- **Without a PIN, anyone on your network can see and change the portfolio.** Choose one on the settings page, or start the server with `HOST=127.0.0.1` so only the machine itself can open it.
- The server speaks plain HTTP and is meant for a home network. Do not expose it to the internet.

## Prices

Prices come from Yahoo Finance's unofficial interface. It is free and needs no key, but it can be delayed, change or stop working without notice. If it fails, the board keeps the last prices and says how old they are. The source is kept apart in `tools/day.mjs` and `tools/fetch.mjs`, so it can be replaced. If there are no prices at all yet, the board shows your portfolio with "Waiting for prices" and fills in by itself.
