# Princess Restaurant, website proposal

An unofficial design proposal by OneMalachite Studios for Princess Restaurant in Frostburg, Maryland. The restaurant has not approved it. It has five pages: Home, Menu, Our Story, Catering and Visit Us, plus a privacy and photo credits page.

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run build
npm run preview
```

`npm test` checks the opening hours logic. With the preview running, `node scripts/test-menu.mjs` clicks through the menu and every page. `npm run dev` starts the editing server.

## Where things are

- `src/data/restaurant.ts`: phone, address, hours and holiday closings
- `src/data/menu.ts`: every dish. Add `price: '9.50'` to an item to show its price
- `src/data/home.ts`: homepage food pictures
- `src/data/site.ts`: `ownerApproved` stays `false` until the owner agrees. While it is false, search engines are told to stay away and no business data is published for them
- `src/styles/global.css`: colors, type and spacing
- `src/styles/motion.css` and `src/scripts/motion.ts`: how sections arrive on scroll and answer the mouse. `scripts/test-motion.mjs` checks them on every page, and `scripts/record-motion.mjs` films them
- `src/scripts/shake.ts`: plays the milkshake video over the finished photograph
- `art/hero` and `scripts/build-*`: how that video and photograph were made from one master picture. The whipped cream is a 3D model (`scripts/cream.py`, needs Blender). `scripts/test-shake.mjs` compares its last frame with the photograph

Every push to `main` tests the site and publishes it to GitHub Pages. For a custom domain, change `SITE_URL` and `BASE_PATH` in `.github/workflows/deploy.yml`.

Photographs belong to the restaurant and its guests and are not licensed for reuse. Sources, image records and the owner checklist are kept privately.
