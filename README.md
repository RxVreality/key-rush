# Key Rush

Give away game keys as a race. Each key sits in a taped-up box behind a mini-game, and the first person to beat it gets the key.

![Picking a box, racing a slot car and winning the key](docs/demo.webp)

I made it to give away 29 game keys on Reddit, and they were gone in under seven minutes. Someone in the comments asked for the code, so here it is, set up so you can run your own.

This is round two, made for my [Boxing Day Key Rush](https://boxing-day-key-rush.fratio.workers.dev): twelve new mini-games, a new look, and a much quicker way to load your keys. You can also still play [round one](https://key-rush.fratio.workers.dev) for fun.

**Your keys stay with you.** You run your own copy in your own Cloudflare account, with your own password. I can't see your keys, and your copy doesn't send me anything.

It's free, and I'm sharing it as is. I don't write code myself: Key Rush is vibe-coded with Claude, and nobody experienced has reviewed it.

## Set up your own

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/RxVreality/key-rush)

You need a free [GitHub](https://github.com/signup) account and a free [Cloudflare](https://dash.cloudflare.com/sign-up) account.

1. Press the button above and sign in to both. Leave the suggested settings as they are.
2. When it asks for `ADMIN_PASSWORD`, replace what's there with a password of at least 12 characters that you don't use anywhere else. Anyone who has it can see your keys.
3. When it finishes, open your site's link with `/admin` on the end and sign in.
4. Paste in your keys, name your giveaway and try the games yourself. Then open the doors.

**Never put keys or your password in the code or in an issue here.** They only go on your owner page.

## Your owner page

![The owner page, with made-up games and keys](docs/owner.webp)

**Paste all your keys at once.** Reveal the keys on your order page, copy the whole page and paste it in. It picks out the games and keys, and you check the list before anything is saved. If a page doesn't copy well, type one game per line, like `Name of the game | AAAAA-BBBBB-CCCCC`.

**Test mode** lets you play every box for real while the doors are closed. Only you can see it, and it never uses up a key. You can even try it before your keys are in.

You can also change:

- the giveaway's name and welcome line
- where the games came from, with links to the shops and a countdown if a bundle is ending
- each game's name, mini-game and key, and whether it's marked VR, VR optional, non-VR or mystery
- when the doors open
- how many keys each person can win (one, unless you change it)
- whether your page shows people how to set up their own

When it's over and your winners have redeemed their keys, **Erase everything** clears it all out.

## The mini-games

![All twelve mini-games](docs/mini-games.webp)

Every game works alone against the clock, with a par time to chase. If someone else picks the same box, you see how far along they are. Some of the mechanics were inspired by classic party video games.

Claimed boxes can still be played for fun. Those games run only in the visitor's browser, so they can't give out a key.

## How fair is it?

- The server deals each game and replays the finished run move by move, so a key can't be found by poking at the page.
- Your page keeps the mini-games hidden until the doors open. The code is public here though, so someone who knows where to look can still study them.
- No box opens faster than a quick person could manage, so a script gains nothing by being instant.
- If two people finish at the same moment, only the first gets the key. I tested that with 24 finishing at once.
- The limit per person is per browser, with a cap of three times that per internet connection. Someone determined can get around it.
- Someone who can write a script to play the mini-games could still win. This slows a script down, but it doesn't stop one.

## Good to know

- **Cost:** Cloudflare's free plan has daily limits. If your page goes over them it stops working until midnight UTC, and you aren't charged unless you chose a paid plan.
- **What it stores:** your games and keys, which boxes were won and how fast, a random number in each player's cookie, and a scrambled code for their connection. No names or emails.
- **Fonts** come from Google Fonts, so visitors' browsers contact Google for those.
- **Updates:** your copy is separate from this one, so it doesn't change when I change something here.
- **If something breaks,** open an issue. I'll look when I can, but I can't promise support.

## Doing it from a terminal

```sh
npm install
npx wrangler login
npx wrangler secret put ADMIN_PASSWORD
npm run deploy
```

To try it on your own computer first, copy `.dev.vars.example` to `.dev.vars`, change the password in it and run `npm run dev`.

`public/` is the site, `src/worker.js` is the server, and `public/games/rules.js` holds the rules of the mini-games, which both use. My tests aren't included, because they contain a script that beats every game.

If you change the code and want the "Run your own" page to point at your version, put its address in `public/config.js`.

## Credits

Built with [Claude Code](https://claude.com/claude-code). I came up with the idea, tried it out and said what to change.

## License

MIT, see [LICENSE](LICENSE).

Not made by or connected with any game shop, publisher or Valve.
