/** Reads a color token from theme.css, so Pixi uses the same colors as the CSS. */
export function themeColor(token: string): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--${token}`).trim()
  return Number.parseInt(value.replace('#', ''), 16)
}
