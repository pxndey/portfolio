# Fonts

Both fonts are self-hosted so the site doesn't make a render-blocking request to
Google Fonts.

- `dm-sans-latin.woff2` — DM Sans variable, subset to the characters currently
  used by the site (via the Google Fonts `text=` API, ~31 KB).
- `jetbrains-mono-latin.woff2` — JetBrains Mono variable, Latin subset (~31 KB).

If you add new non-ASCII characters, regenerate the DM Sans subset (or drop in
the full font) so those glyphs don't fall back to a system font. The font files
are registered in `src/frontend.tsx` with the `FontFace` API.
