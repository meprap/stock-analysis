const THEME_STORAGE_KEY = 'nepse-theme';
const LIGHT_THEME = 'light';
const DARK_THEME = 'dark';

export function initThemeToggle(button = document.querySelector('#js-theme-toggle')) {
  const root = document.documentElement;
  if (!button) {
    return;
  }

  let theme = root.getAttribute('data-bs-theme') === DARK_THEME ? DARK_THEME : LIGHT_THEME;
  syncButton(button, theme);

  button.addEventListener('click', () => {
    theme = theme === DARK_THEME ? LIGHT_THEME : DARK_THEME;
    root.setAttribute('data-bs-theme', theme);
    syncButton(button, theme);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (error) {
      console.warn('Could not persist theme preference', error);
    }
  });
}

function syncButton(button, theme) {
  const isDark = theme === DARK_THEME;
  button.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
  button.classList.toggle('is-dark', isDark);
  button.classList.toggle('is-light', !isDark);

  const icon = button.querySelector('.js-theme-icon');
  if (icon) {
    icon.textContent = isDark ? '☀' : '☾';
  }
}
