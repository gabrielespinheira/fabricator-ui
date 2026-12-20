# PWA demo

The [React demo](../react) packaged as an installable Progressive Web App so you
can add Fabricator UI to an iOS Home Screen, Android launcher or desktop dock
and test the App Shell, safe areas, bottom bar, components and blocks in
standalone mode.

## Run

From the repository root, build the registry once, then start or preview the PWA
demo on port 4110:

```sh
bun run registry:build
bun run demo pwa
```

For production testing with the service worker caching built assets:

```sh
bun run demo pwa:build
bun run demo pwa:preview
```

## Testing on the iOS Simulator

1. Start the production preview (`bun run demo pwa:preview`) or dev server
   (`bun run demo pwa`). Both bind `0.0.0.0:4110`, which the iOS Simulator can
   reach at `http://localhost:4110`.
2. Open `http://localhost:4110` in Mobile Safari on the iOS Simulator.
3. Tap the Share button, then choose **Add to Home Screen** and confirm
   **Fabricator**.
4. Launch **Fabricator** from the Home Screen to run in standalone mode without
   Safari chrome. Open the **PWA** tab to inspect live safe-area insets,
   standalone detection, service worker caching, persistent storage and web APIs.

## What it adds over `demos/react`

- `public/manifest.webmanifest` with standalone display mode, icons and app
  shortcuts.
- `index.html` iOS Home Screen meta tags (`apple-mobile-web-app-capable`,
  `apple-mobile-web-app-status-bar-style`, `apple-touch-icon`, dynamic
  `theme-color`).
- `public/sw.js` service worker that precaches the app shell and serves cached
  assets offline.
- A **PWA** tab (`src/pwa-page.tsx`) showing display mode, live safe-area
  insets, cache stats, origin storage persistence and Web API availability.
