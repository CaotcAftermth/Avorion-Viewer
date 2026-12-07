# Contributing

Use Node.js 22 or newer and Python 3.12. Install documentation dependencies as described in [manual authoring](docs/site/README.md), then run `npm ci` and `npx playwright install chromium`.

Run `npm test`, `npm run test:browser`, and `npm run build` before opening a pull request. Linux browser setup: `npx playwright install --with-deps chromium`. Browser smoke tests use disposable profiles and a local server; they do not touch your open browser.

Use a focused branch and PR. Include the problem, resulting behavior, and validation. Add translations in all eight `src/i18n/` tables when adding preference labels or descriptions. Keep `package.json`, `package-lock.json`, and `src/version.js` versions synchronized.

The browser checks outside `test:browser` include optional visual, hardware, and private-fixture checks. Some require author-owned models or game assets. Do not upload game textures or someone else's designs without redistribution permission. Consult the relevant check before running it; CI smoke tests require no private fixtures.

Report reproducible bugs through GitHub Issues. Use [Discord](https://discord.gg/HEXpgbpCCU) for help and discussion. Report security issues privately as described in [SECURITY.md](SECURITY.md).

Publish user documentation in `docs/site/content/`; use [the engineering index](docs/ENGINEERING.md) for design history and evidence. Preserve existing documentation URLs.

Optional private-fixture checks read `AVORION_FIXTURE_DIR`, never a contributor's home folder. Preserve the relative paths listed in `tests/external-fixtures.json` inside that directory. Fixtures remain private and are not downloaded by tests. A missing variable produces an explicit setup error.

Optional game-texture checks expect an `Avorion/` directory beneath `AVORION_FIXTURE_DIR`, matching your legally installed game layout. Do not commit it.
