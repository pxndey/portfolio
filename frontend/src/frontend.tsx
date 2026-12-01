/**
 * This file is the entry point for the React app, it sets up the root
 * element and renders the App component to the DOM.
 *
 * It is included in `src/index.html`.
 */

import { createRoot } from "react-dom/client";
import dmSansUrl from "./assets/fonts/dm-sans-latin.woff2";
import jetBrainsMonoUrl from "./assets/fonts/jetbrains-mono-latin.woff2";
import App  from "./App";

// Register self-hosted fonts before rendering. Importing the files here makes
// Bun emit them as hashed, cacheable assets instead of base64-inlining them
// into the stylesheet (Bun's CSS bundler inlines url() assets under 128 KB).
const fontFaces = [
  new FontFace("DM Sans", `url(${dmSansUrl}) format("woff2")`, {
    weight: "100 1000",
    style: "normal",
    display: "swap",
  }),
  new FontFace("JetBrains Mono", `url(${jetBrainsMonoUrl}) format("woff2")`, {
    weight: "100 800",
    style: "normal",
    display: "swap",
  }),
];
for (const face of fontFaces) {
  document.fonts.add(face);
  void face.load().catch(() => {});
}

const elem = document.getElementById("root")!;
const app = (
  <App />
);

if (import.meta.hot) {
  // With hot module reloading, `import.meta.hot.data` is persisted.
  const root = (import.meta.hot.data.root ??= createRoot(elem));
  root.render(app);
} else {
  // The hot module reloading API is not available in production.
  createRoot(elem).render(app);
}
