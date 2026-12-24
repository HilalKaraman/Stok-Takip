export const THEME_KEY = 'stok.theme';

export function applyTheme(theme) {
  if (theme === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
}

export function applyStoredTheme() {
  try {
    applyTheme(JSON.parse(localStorage.getItem(THEME_KEY)) ?? 'auto');
  } catch {
    applyTheme('auto');
  }
}
