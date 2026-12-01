import themes from '../data/themes.generated'

export type ThemeMode = 'light' | 'dark'

// The dark theme keeps the random F1 accent. Hold onto the pick so toggling
// to light and back doesn't change teams.
let darkAccent: string | undefined

export function getDarkAccent(): string {
  if (darkAccent) return darkAccent
  const theme = themes.item[Math.floor(Math.random() * themes.item.length)]
  darkAccent = theme.accent_color
  return darkAccent
}

/**
 * Dark mode sets the random F1 accent inline. Light mode removes the inline
 * value so the GTA VI pink from index.css takes over.
 */
export function applyThemeAccent(mode: ThemeMode) {
  const root = document.documentElement
  if (mode === 'dark') {
    root.style.setProperty('--accent-color', getDarkAccent())
  } else {
    root.style.removeProperty('--accent-color')
  }
}
