# Contributing

Bug reports, words, translations and code are all welcome.

1. For anything bigger than a small fix, open an issue first so we agree on the idea.
2. Fork, branch from `main`, and follow "Run it" in the README.
3. Run `npm run build` (it also checks the types) and play a round in two windows, one of them phone-sized.
4. Open a pull request that says what changes for players and how you checked it.

## Ground rules

- The server decides; never trust a number or text from a browser. Check it in `server/`.
- Never send a player a word they may not see yet.
- `applyOp` in `shared/protocol.ts` must give the same result everywhere. Painting must not depend on the device.
- `PALETTE` and `migrations/` are append only.
- New words go in `server/words/`: easy to draw, fit for all ages, at most 32 letters.
- Few dependencies. Say why if you add one.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
