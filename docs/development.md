[← Folioscape](../README.md)

# Development

- [Run it](#run-it)
- [Themes](#themes)
- [Server options](#server-options)
- [Try any moment](#try-any-moment)

## Run it

Start the board:

```bash
node server.mjs
```

Run the tests:

```bash
node --test test/*.test.mjs
```

Plain ES modules and WebGL2, no framework and no build. Edit a file and reload.

| Where | What |
|---|---|
| `server.mjs`, `tools/` | Serves the page, stores the portfolio, fetches prices, industries and wordmarks |
| `js/main.js` | Puts the board together |
| `js/sky.js`, `js/plus.js`, `js/minus.js` | Sky, land and weather |
| `js/rules.js`, `js/special-days.js` | What belongs to the day |
| `js/themes/` | Company and industry themes |
| `js/portfolio/` | Reads trades and works out holdings, cost and splits |
| `js/i18n/` | The texts. A new language is two files and an entry in `js/i18n.js` |
| `test/` | Tests, with a stand-in for Yahoo |
| `custom_components/folioscape/` | The Home Assistant integration, in Python |
| `home-assistant/`, `Dockerfile`, `repository.yaml` | The Home Assistant app |
| `blueprints/` | Ready-made automations |

Contributions are welcome. Please do not put real trades, account numbers or broker exports in issues, tests or pull requests.

## Themes

A stock reporting earnings changes the whole landscape for the day. A stock up at least 5% sends a visitor into the ordinary one.

**Companies with a world of their own**

| Company | Earnings day | Visitor |
|---|---|---|
| SpaceX | Mars with a Starship | A Starship taking off far away, and a train of Starlink satellites at night |
| Tesla | A green future with Terafab, robotaxis and Optimus | Optimus and a Cybercab |
| Palantir | A mountain range under surveillance | A drone |
| Anthropic | Layers of warm paper and dandelions | A folded paper bird and dandelion seeds |
| Apple | An orchard valley with Apple Park, the Steve Jobs Theater and an apple tree | A blooming apple tree |
| NVIDIA | Emerald hills of large facets, Endeavor and Voyager, and light through a prism | The floating prism and its light |
| Alphabet / Google | The Bay View campus by the wetlands, a Waymo and a Loon balloon | A Waymo and a balloon |
| Amazon | The Seattle waterfront with The Spheres, a delivery van and a drone | A delivery van and a drone |

**Every other company** gets a landscape for its industry: still water in the valley and a motif in the mist. There are ten, among them basalt columns for chips, white terraces for health, wind turbines for energy and harbour cranes for industry. The industry is looked up automatically.

On an earnings day the company's own wordmark is shown if one can be found on Wikimedia Commons. Otherwise the board writes its name.

**Adding one**

- **An industry** is one line in `js/themes/general/sectors.js`, plus a drawing in `pictures.js` if you want a new motif.
- **A company** is one file in `js/themes/`, listed in `js/themes/index.js`. `js/themes/spacex.js` is a good one to start from. Only the themes a portfolio needs are compiled.

Two rules keep the board calm: nothing man-made bends along the price curve, and nothing flashes when a price changes.

## Server options

Set these as environment variables.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8787` | The port |
| `HOST` | `0.0.0.0` | `127.0.0.1` lets only this machine open the page |
| `FOLIOSCAPE_DATA` | `~/.folioscape` | Where the portfolio is stored. It must be outside the project folder |
| `FOLIOSCAPE_NOW` | now | Replay a past trading day from this moment, for example `2026-12-23T14:00Z` |
| `FOLIOSCAPE_SPEED` | `1` | How fast the replay runs. `60` turns an hour into a minute |
| `FOLIOSCAPE_ANNOUNCE` | on | `0` stops the server from telling the home network that it is there. Home Assistant finds it that way |
| `FOLIOSCAPE_OPEN` | off | Set to `1` (or pass `--open`) to open the board in the default browser, reusing an already running server |

## Home Assistant

The integration only talks to the server over HTTP: `GET /api/home` has everything in one answer, and `GET /api/events` says when to ask again. Nothing in it is special to Home Assistant, so other systems can use the same.

`.github/workflows/home-assistant.yml` starts the app and a real Home Assistant in containers, sets the integration up through its dialogue and uses it (`test/home-assistant/live.mjs`). The Python tests need `pytest-homeassistant-custom-component`:

```bash
python -m pytest test/home-assistant -c test/home-assistant/pytest.ini
```

**To release,** change the version in `package.json`, `custom_components/folioscape/manifest.json` and `home-assistant/folioscape/config.yaml`, add it to the app's `CHANGELOG.md`, and write `docs/releases/v<version>.md`. Push the branch to `release/<version>` first. That builds the app's image, which has to be there before Home Assistant hears about the new version. When the change reaches `main`, `release.yml` makes the release.

## Try any moment

Without a portfolio, the buttons under the board play an ordinary day in short clips, and change the time of day and the result. Seasons, themes and rare events are under **More to try**. The same can be done from the address, for example `?time=evening&result=5&lang=en`. `?tickers=AAPL:30,NVO:20&cur=EUR` fills the board with the stocks and weights you name, at invented prices.
