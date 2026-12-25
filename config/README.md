# config

`api-url.txt` holds one line: the public https address of the leaderboard backend (the Cloudflare Worker in `worker/`), for example `https://worldcrown-api.example.workers.dev`. `tools/build.py` puts it into the game. It is a public address, not a secret. Without the file the game plays offline with no leaderboard.
