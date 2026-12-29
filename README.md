# Worldcrown

An original, turn-based world conquest game for your phone's web browser. Pick any real country, grow its economy and army, and take the world by war, trade or diplomacy while computer-run rivals do the same.

No login, no ads, no cookies. Your game saves in your own browser. Three things are sent to the game's server, with no name or account: an anonymous "I'm playing" ping for the live player count, the country and turn number when a game starts or a saved game first reaches the server (so a win can be checked later), and your score if you choose to post a win.

**Play it:** https://kalston96.github.io/worldcrown/ (works on phones and computers)

## How to play
- **Pick a country.** Tap it on the map. Every real country is playable, split into its real states and provinces.
- **Earn gold.** Each province pays gold every turn. Provinces with farmland, oil, metals or a tech hub pay more, and coastal provinces have ports.
- **Grow your economy.** Tap the gold coin to open Economy. Grow Agriculture, Industry, Technology or Trade up to level 5. Trade needs a port, so a landlocked country has to win a coastal province first.
- **Trade.** Sign trade deals with other countries that have ports. Both sides earn gold every turn until someone attacks.
- **Fight.** Tap one of your provinces, then a dashed neighbour, to attack. Check the win chance before you send troops. Capitals defend at 1.5x.
- **Talk.** Gifts warm relations, peace treaties stop attacks for 8 turns, and small friendly countries can be annexed for gold.
- **Win** by holding 60% of the world's provinces.
- **Leaderboard.** After a win, type a short name and post it. Wins are ranked by fewest turns, with separate boards for Easy, Normal and Hard countries. Open it from Menu.

Pinch to zoom: troop counts, resource icons and names appear as pieces get big enough to tap.

## Run it yourself
Open `dist/index.html` in any browser. That one file is the whole game. Every change merged into `main` is published to the play link by `.github/workflows/pages.yml`.

To rebuild it after changing the code:
```
python3 tools/build.py
node --test tests/*.test.js
```

## The leaderboard backend
The leaderboard and the live player count run on a small free Cloudflare Worker in `worker/` (one SQLite-backed Durable Object). `.github/workflows/api.yml` deploys it when `worker/` changes on `main`, using three repository secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `STATS_KEY`. The Worker's public address goes in `config/api-url.txt`. The owner's stats page is the Worker's `/admin` page and asks for the stats key.

To try it on your own computer: `cd worker && npx wrangler dev --var STATS_KEY:anything`.

## How the code is laid out
- `src/logic.js`: the game rules, with no screen code, so tests can run it in Node
- `src/ui.js`, `src/style.css`, `src/template.html`: the screen
- `data/map.json`: the map, made by `tools/mkmap.py` from Natural Earth
- `tools/assets.py`: where real-world oil, metals and farmland sit on the map
- `tools/build.py`: joins everything into one page, `dist/index.html`
- `worker/`: the leaderboard and player count backend (`src/rules.js` holds the score checks the tests cover)
- `docs/PRD.md`: what the game is and where it's going

## Contributing
Ideas and bug reports are welcome as GitHub issues. Changes come in through pull requests, and the tests must pass.

When the owner opens a pull request, Codex reviews it using `AGENTS.md` and `SECURITY.md` (switched on in the owner's Codex account, not in this repo). Claude fixes what it finds, then Claude does one final review. The steps are in `CLAUDE.md`.

## Credits
- Map data: [Natural Earth](https://www.naturalearthdata.com), public domain.
- Fonts: Barlow, Barlow Condensed and Cinzel from Google Fonts, under the SIL Open Font License.

## License
MIT. See [LICENSE](LICENSE).
