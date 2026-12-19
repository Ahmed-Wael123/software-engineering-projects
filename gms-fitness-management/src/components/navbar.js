import { store, setState, getDefaultRouteForRole, logoutUser } from '../utils/state.js';
import { t } from '../utils/i18n.js';

export function renderNavbar() {
  const isLoggedIn = Boolean(store.token && store.user);

  return `
    <header class="navbar">
      <div class="container navbar-inner">
        <div class="brand" id="nav-brand-btn">
          <div class="brand-mark">GMS</div>
          <div>
            <span>GMS PRO</span>
            <span class="brand-sub">${t('brandSub')}</span>
          </div>
        </div>

        <nav class="nav-links">
          <button class="nav-link ${store.route === 'landing' ? 'active' : ''}" data-nav="landing" data-scroll="hero">${t('navHome')}</button>
          <button class="nav-link" data-nav="landing" data-scroll="classes-section">${t('navClasses')}</button>
          <button class="nav-link" data-nav="landing" data-scroll="plans-section">${t('navPlans')}</button>
          <button class="nav-link" data-nav="landing" data-scroll="coaches-section">${t('navCoaches')}</button>
          <button class="nav-link" data-nav="landing" data-scroll="calc-section">${t('navCalc')}</button>
          <button class="nav-link" data-nav="landing" data-scroll="contact-section">${t('navContact')}</button>
        </nav>

        <div class="nav-actions">
          <button class="icon-btn" id="toggle-lang-btn" title="Switch Language / تغيير اللغة">
            ${store.lang === 'ar' ? 'EN' : 'عربي'}
          </button>
          <button class="icon-btn" id="toggle-theme-btn" title="Dark / Light Theme">
            ${store.theme === 'dark' ? '☀️' : '🌙'}
          </button>

          ${
            isLoggedIn
              ? `
            <button class="btn btn-primary btn-sm" id="nav-portal-btn">
              ⚡ ${t('navPortal')} (${store.user.role})
            </button>
            <button class="btn btn-ghost btn-sm" id="nav-logout-btn">${t('signOut')}</button>
          `
              : `
            <button class="btn btn-outline btn-sm" id="nav-signin-btn">${t('signIn')}</button>
            <button class="btn btn-primary btn-sm" id="nav-join-btn">${t('joinNow')}</button>
          `
          }
        </div>
      </div>
    </header>
  `;
}

export function bindNavbarEvents(rerender) {
  document.getElementById('nav-brand-btn')?.addEventListener('click', () => {
    setState({ route: 'landing' });
  });

  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetRoute = btn.getAttribute('data-nav');
      const scrollId = btn.getAttribute('data-scroll');
      if (store.route !== targetRoute) {
        setState({ route: targetRoute });
      }
      if (scrollId) {
        setTimeout(() => {
          document.getElementById(scrollId)?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      }
    });
  });

  document.getElementById('toggle-lang-btn')?.addEventListener('click', () => {
    setState({ lang: store.lang === 'ar' ? 'en' : 'ar' });
  });

  document.getElementById('toggle-theme-btn')?.addEventListener('click', () => {
    setState({ theme: store.theme === 'dark' ? 'light' : 'dark' });
  });

  document.getElementById('nav-signin-btn')?.addEventListener('click', () => {
    setState({ route: 'auth', activeTab: 'login' });
  });

  document.getElementById('nav-join-btn')?.addEventListener('click', () => {
    setState({ route: 'auth', activeTab: 'register' });
  });

  document.getElementById('nav-portal-btn')?.addEventListener('click', () => {
    const portal = getDefaultRouteForRole(store.user?.role);
    setState({ route: portal, activeTab: 'overview' });
  });

  document.getElementById('nav-logout-btn')?.addEventListener('click', () => {
    logoutUser();
    if (typeof rerender === 'function') rerender();
  });
}
