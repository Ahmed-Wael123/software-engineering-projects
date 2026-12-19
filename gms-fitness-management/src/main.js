import './styles/main.css';
import { store, subscribe, setState, applyInitialPreferences, getDefaultRouteForRole } from './utils/state.js';
import { apiRequest } from './utils/api.js';
import { renderNavbar, bindNavbarEvents } from './components/navbar.js';
import { renderLandingPage, bindLandingEvents } from './pages/landing.js';
import { renderAuthPage, bindAuthEvents } from './pages/auth.js';
import { renderMemberDashboard, bindMemberDashboardEvents, loadMemberDashboard } from './pages/memberDashboard.js';
import { renderTrainerDashboard, bindTrainerDashboardEvents, loadTrainerDashboard } from './pages/trainerDashboard.js';
import { renderAdminDashboard, bindAdminDashboardEvents, loadAdminDashboard } from './pages/adminDashboard.js';

let loadedForRoute = null;

async function fetchBootstrap() {
  try {
    const data = await apiRequest('/api/public/bootstrap');
    setState({ bootstrap: data });
  } catch (err) {
    console.error('Bootstrap fetch error:', err);
  }
}

async function syncCurrentUserSession() {
  if (!store.token) return;
  try {
    const res = await apiRequest('/api/auth/me');
    setState({ user: res.user, subscription: res.subscription });
  } catch (_err) {
    // Handled automatically by apiRequest 401 handler
  }
}

function renderApp() {
  const app = document.getElementById('app');
  if (!app) return;

  // Guard protected routes
  if (['member', 'trainer', 'admin'].includes(store.route) && !store.token) {
    store.route = 'auth';
  }

  let pageHtml = '';
  if (store.route === 'auth') {
    pageHtml = renderAuthPage();
  } else if (store.route === 'member') {
    pageHtml = renderMemberDashboard();
  } else if (store.route === 'trainer') {
    pageHtml = renderTrainerDashboard();
  } else if (store.route === 'admin') {
    pageHtml = renderAdminDashboard();
  } else {
    pageHtml = renderLandingPage();
  }

  app.innerHTML = `
    ${renderNavbar()}
    <main>${pageHtml}</main>
  `;

  bindNavbarEvents(renderApp);

  if (store.route === 'auth') {
    bindAuthEvents();
  } else if (store.route === 'member') {
    bindMemberDashboardEvents(renderApp);
    if (loadedForRoute !== `member:${store.user?.id}`) {
      loadedForRoute = `member:${store.user?.id}`;
      loadMemberDashboard(renderApp);
    }
  } else if (store.route === 'trainer') {
    bindTrainerDashboardEvents(renderApp);
    if (loadedForRoute !== `trainer:${store.user?.id}`) {
      loadedForRoute = `trainer:${store.user?.id}`;
      loadTrainerDashboard(renderApp);
    }
  } else if (store.route === 'admin') {
    bindAdminDashboardEvents(renderApp);
    if (loadedForRoute !== `admin:${store.user?.id}`) {
      loadedForRoute = `admin:${store.user?.id}`;
      loadAdminDashboard(renderApp);
    }
  } else {
    loadedForRoute = null;
    bindLandingEvents(renderApp, fetchBootstrap);
  }
}

async function init() {
  applyInitialPreferences();
  subscribe(() => renderApp());
  renderApp();

  await Promise.all([fetchBootstrap(), syncCurrentUserSession()]);

  if (store.user && store.route === 'auth') {
    setState({ route: getDefaultRouteForRole(store.user.role) });
  }
}

init();
