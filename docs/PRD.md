# Worldcrown: PRD

## What it is
An original, turn-based world conquest game you play in a phone browser. Pick a nation on a real world map, grow its economy and army, and take the world by war or diplomacy while computer-run rivals do the same.

## Who uses it
Anyone who wants a quick strategy game on their phone. No login, no personal data, no ads. The save lives in the player's own browser.

## Version 1 (built)
- Real world map (Natural Earth, public domain) grouped into 77 playable regions and 75 starting nations, with sea links between coasts.
- Pick any nation; difficulty shows as Easy, Normal or Hard.
- Each turn: gold income, recruit troops, grow a region's economy (5 levels), move troops, attack a neighbour.
- Combat with a live win-chance meter; defenders fight at 1.2x, capitals at 1.5x.
- Diplomacy: gifts, 8-turn peace treaties, break a treaty, annex small friendly nations for gold. Rivals sometimes offer peace.
- Computer rivals with their own aggression, economy and troop movement; they fight each other too.
- Random events (boom years, volunteers, unrest, breakthroughs).
- Turn report, world rankings, win at 58 of 77 regions (75%), lose if you fall. Autosave.
- Touch controls: pinch zoom, drag, tap; portrait-first layout.

## Version 2: real states and provinces, and a real economy (built, Dec 2026)
- Every real country is a nation (176), split into its real states and provinces (1,770 pieces). Pieces too small to tap are merged with a neighbour and keep the name of their capital, biggest city or largest part.
- Real-world assets: farmland, oil, metals and tech hubs placed from real producing regions and big cities; coastal provinces have ports. 43 countries start landlocked.
- Four economy sectors, levels 0 to 5, priced by country size: Agriculture (farm income, food feeds troops), Industry (oil and metals, cheaper recruits), Technology (tech hubs, +5% income per level), Trade (ports, exports, more deals; needs a port).
- Trade deals with port nations pay both sides each turn; they end on attack or when a side loses its last port.
- Economy screen opens from the gold coin, with a full income breakdown.
- The economy is country-wide: sectors are grown once for the whole country and every province, including newly captured ones, earns at those levels. Provinces are only captured, held and used to move troops (no per-province build-ups).
- Computer rivals invest in sectors when their borders are safe and fight harder for ports when landlocked.
- Win at 60% of provinces. Troop counts, icons and names appear only once a piece is big enough on screen to tap.

## Public play link (Dec 2026)
- Anyone can play on a phone or computer at the GitHub Pages link; each merge to main republishes it.

## Leaderboard and player count (Dec 2026)
- Free Cloudflare Worker backend (`worker/`). No sign-in: a player types a short name to post a win. Ranked by fewest turns, separate boards for Easy, Normal and Hard countries.
- Fake scores are limited, not prevented: a server game ID per game, one score per game, only real countries with the difficulty taken from the map (a Hard score must be a Hard country), checks that turns and provinces are believable and not faster than 1.5 seconds a turn, and hourly rate limits per hashed IP address (players on one shared network share a limit). A save from before the leaderboard is timed only from the turn it reached the server, so a quick win right after resuming isn't refused.
- Live player count: anyone with the game open in the last two minutes, counting at most 3 per network (hashed IP address) and 5,000 in all, so made-up pings can't inflate it. The owner's private phone stats page shows players online, games started and won per day, the busiest moment each day and the most picked countries.
- Cost: $0 on Cloudflare's free plan (100,000 requests a day).

## Future ideas (icebox)
Attack or move from many provinces at once, alliances, difficulty setting, sound and battle animation, achievements, game speed (auto-end turns), nation flags and custom names, tech or policy tree, multiplayer with a friend, an offline home-screen app.

## Connections
Google Fonts for the type, and the free Cloudflare Worker for the leaderboard and player count (optional; the game plays without it).

## Hosting and cost
Preview on a claude.ai link: $0/month. Public GitHub repo: $0. Public play link on GitHub Pages: $0.

## Hours
Built in short sessions; each change is small enough to review on a phone.

## Money
Not a money project. It is an open, for-fun learning project.

## Success check
A player finishes a full game on a phone and wants to play again.
