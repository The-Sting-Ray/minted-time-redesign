# Minted_Time redesign

- Preview: `npm install`, then `npm run dev` and open http://localhost:5180
- Publishing: every change to `main` is built and put on GitHub Pages automatically.
- Build: `npm run build` writes a static site to `dist/` that any static host can serve.
- Watches come from `public/assets/products.js` and `public/assets/img/`, the same format the watch updater exports. To apply an update package, upload its `assets` folder into `public/`. The updater is `public/updater/index.html`.
- `src/watch.js` is the watch, `src/interior.js` the shop inside it, `src/journey.js` the scroll path, `src/content.js` the text and forms.
