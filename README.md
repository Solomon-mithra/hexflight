# Hexflight · Starfall Gorge

[Play Hexflight in your browser](https://solomon-mithra.github.io/hexflight/)

Race six rivals on broomsticks through Starfall Gorge. Charge spells at the gates, dodge tornadoes and keep an eye out for the dragon.

[![Play Hexflight in Starfall Gorge](art/cassian-review/hexflight-share.jpg)](https://solomon-mithra.github.io/hexflight/)

Select **Play** to race. Press **P** to pause or resume. Choose **Restart** in the pause menu to start over. To play offline, download [index.html](index.html) and open it in a WebGL 2 browser.

Watch the 10-second trailer in [widescreen](promo/Hexflight.mp4) or [vertical format](promo/Hexflight-Vertical.mp4).

The [game guide](art/cassian-review/README.md) covers controls, cameras, spells, credits and asset generation.

## Development

Run `npm ci` and `npm run dev` from this directory. Both `/` and `/index.html` load the editable source directly during development.

- `npm test` checks flight dynamics, race rules, hazards, rivals and cloth motion.
- `npm run build` generates the self-contained root `index.html` and a web build in `dist/` with separate models, a share image and a sitemap. Edit [the source page](art/cassian-review/flight.html) and its flight modules, then rebuild both versions.
- `npm run preview` serves the web build.
- `npm run test:browser` tests the built game and audio in Chrome. Run the build first.
- `npm run test:site` checks the search metadata, social preview and a playable race at the same path as GitHub Pages. Use `npm run test:site -- --live` to test the published game.

## Publishing

The [Pages workflow](.github/workflows/pages.yml) tests and builds each push to the public `main` branch. Only `dist/` goes to GitHub Pages. The offline file, trailers and editable assets stay in the repository.

The canonical game URL is [https://solomon-mithra.github.io/hexflight/](https://solomon-mithra.github.io/hexflight/). The build creates [the sitemap](https://solomon-mithra.github.io/hexflight/sitemap.xml) from that URL.
