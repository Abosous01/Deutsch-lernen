// Обычный скрипт (не модуль): ставит тему до первой отрисовки, чтобы экран не мигал
(() => {
  const KEY = 'deutsch-lernen.v1';
  const dark = matchMedia('(prefers-color-scheme: dark)');
  let mode = 'auto';
  try { mode = JSON.parse(localStorage.getItem(KEY)).settings.theme || 'auto'; } catch { /* первый запуск */ }
  const apply = () => {
    const theme = mode === 'auto' ? (dark.matches ? 'dark' : 'light') : mode;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name=theme-color]').content = theme === 'dark' ? '#0e0f13' : '#ffffff';
  };
  window.setTheme = m => { mode = m; apply(); };
  dark.addEventListener('change', apply);
  apply();
})();
