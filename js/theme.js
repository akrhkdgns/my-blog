// 다크 모드: 저장된 선택 → 없으면 시스템 설정 순으로 테마를 정한다.

const STORAGE_KEY = 'theme';
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

const getStoredTheme = () => {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
};

const storeTheme = (theme) => {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 이번 방문에만 적용한다.
  }
};

const systemTheme = () => (systemDark.matches ? 'dark' : 'light');

const applyTheme = (theme, button) => {
  document.documentElement.setAttribute('data-theme', theme);
  if (button) {
    const label = theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
    button.setAttribute('aria-label', label);
    button.title = label;
  }
};

export function initTheme(button) {
  applyTheme(getStoredTheme() ?? systemTheme(), button);

  button?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    storeTheme(next);
    applyTheme(next, button);
  });

  // 사용자가 직접 고른 적이 없으면 시스템 설정 변경을 따라간다.
  systemDark.addEventListener('change', () => {
    if (!getStoredTheme()) applyTheme(systemTheme(), button);
  });
}
