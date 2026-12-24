// Best score and mute choice. A sandboxed frame may refuse storage, so failures are ignored.
export function load(key: string): string | null {
  try { return localStorage.getItem(`tiny-tow-truck:${key}`); } catch { return null; }
}
export function save(key: string, value: string) {
  try { localStorage.setItem(`tiny-tow-truck:${key}`, value); } catch { /* kept for this visit only */ }
}
