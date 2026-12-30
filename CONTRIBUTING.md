# Contributing to Folioscape

Thank you for helping make Folioscape a calmer, better wall display.

## Visual principles

Folioscape is built to live on a wall all day — never like a trading terminal. Every change should respect five rules:

1. **One horizon glow.** Keep lighting unified from a single light source at the horizon; avoid competing spotlights or neon accents.
2. **Calm surfaces.** Soft atmospheric transitions, restrained contrast, and readable typography from across the room.
3. **Fixed thresholds.** Weather and special events follow the same scale every day (e.g., a grey sky at −1.5%, thunder at −3.5%, green meadow at +3%, flowers at +5%, visitors at +5%) so the board stays readable without reading numbers.
4. **Nothing flashes.** Price updates roll calmly in the numbers and shape of the land — never flash colors, pulse borders, or blink warnings.
5. **Nothing man-made bends along the curve.** Buildings, tracks, bridges, and structures stay level and grounded rather than warping along the intraday price line.

## Privacy & data rules

- **Never include real trades, real portfolio holdings, account numbers, broker exports, or raw Yahoo Finance snapshots** in issues, tests, screenshots, or pull requests.
- Use completely invented rows, synthetic prices, and anonymized headers only.

## Technical standards

- **Zero external dependencies.** Plain ES modules, WebGL2, and Node.js 22+ built-ins only. No build step or framework.
- **English everywhere in the codebase** (code, comments, docs, tests, commit messages), except Danish localization dictionaries (`js/i18n/*da.js`).
- **Formatting:** Match `.prettierrc.json` (`printWidth: 120`, `singleQuote: true`).
- **Tests:** Run the full test suite before opening a pull request:

```bash
node --test test/*.test.mjs
```

See [docs/development.md](docs/development.md) for the code layout and theme guide.
