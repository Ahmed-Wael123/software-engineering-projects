const STORAGE_TOKEN = 'gms_pro_token';
const STORAGE_USER = 'gms_pro_user';
const STORAGE_THEME = 'gms_pro_theme';
const STORAGE_LANG = 'gms_pro_lang';

const listeners = new Set();

export const store = {
  token: localStorage.getItem(STORAGE_TOKEN) || null,
  user: JSON.parse(localStorage.getItem(STORAGE_USER) || 'null'),
  subscription: null,
  theme: localStorage.getItem(STORAGE_THEME) || 'dark',
  lang: localStorage.getItem(STORAGE_LANG) || 'ar',
  route: 'landing', // 'landing' | 'auth' | 'member' | 'trainer' | 'admin'
  activeTab: 'overview',
  bootstrap: null
};

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setState(patch) {
  Object.assign(store, patch);
  if ('token' in patch) {
    if (patch.token) localStorage.setItem(STORAGE_TOKEN, patch.token);
    else localStorage.removeItem(STORAGE_TOKEN);
  }
  if ('user' in patch) {
    if (patch.user) localStorage.setItem(STORAGE_USER, JSON.stringify(patch.user));
    else localStorage.removeItem(STORAGE_USER);
  }
  if ('theme' in patch) {
    localStorage.setItem(STORAGE_THEME, patch.theme);
    document.documentElement.setAttribute('data-theme', patch.theme);
  }
  if ('lang' in patch) {
    localStorage.setItem(STORAGE_LANG, patch.lang);
    document.documentElement.lang = patch.lang;
    document.documentElement.dir = patch.lang === 'ar' ? 'rtl' : 'ltr';
  }
  listeners.forEach((fn) => fn(store));
}

export function applyInitialPreferences() {
  document.documentElement.setAttribute('data-theme', store.theme);
  document.documentElement.lang = store.lang;
  document.documentElement.dir = store.lang === 'ar' ? 'rtl' : 'ltr';
}

export function getDefaultRouteForRole(role) {
  if (role === 'ADMIN' || role === 'RECEPTIONIST') return 'admin';
  if (role === 'TRAINER') return 'trainer';
  return 'member';
}

export function logoutUser() {
  setState({
    token: null,
    user: null,
    subscription: null,
    route: 'landing',
    activeTab: 'overview'
  });
}
