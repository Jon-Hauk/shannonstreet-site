# Shannon Street site

Static site for shannonstreet.ca. No scripts and no build step. Open `index.html` in a browser.

## Add a note

1. Copy a file in `notes/`, then change the title, description, date and text.
2. Add an `<li>` at the top of the list in `index.html`.
3. Run `node tests/check_site.mjs`.

State what was calculated, what was measured and what could be wrong. Link every outside number to its source.

`tools/nv-fit.mjs` runs the fit in the diamond strain note and `tools/fit-figure.mjs` draws its graph.
`node tools/burn-logo.mjs OUT_DIR` turns `assets/logo.webp` into the burning logo (needs ffmpeg); copy its three files into `assets/`.
`node tools/serve.mjs` previews the site at http://localhost:4178.

