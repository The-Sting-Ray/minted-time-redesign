# Minted_Time redesign

- Preview: `npm install`, then `npm run dev` and open http://localhost:5180
- Publishing: every change to `main` is built and put on GitHub Pages automatically.
- Build: `npm run build` writes a static site to `dist/` that any static host can serve.
- Watches come from `public/assets/products.js` and `public/assets/img/`, the same format the watch updater exports. To apply an update package, upload its `assets` folder into `public/`. The updater is `public/updater/index.html`.
- Watches with extra photos show them as thumbnails. A watch with one photo gets close-ups cut from it; change or remove those in `shotsOf` in `src/interior.js`.
- `src/movement.js` is the watch movement behind the shop.
- `src/watch.js` is the watch, `src/interior.js` the shop inside it (all watches on gears, then one watch in its frame), `src/journey.js` the scroll path, `src/content.js` the text and forms.
