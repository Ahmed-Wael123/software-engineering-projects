import { store, setState } from '../utils/state.js';

export function renderSidebar(items) {
  const user = store.user;
  return `
    <aside class="sidebar">
      <div style="padding-bottom:1rem;border-bottom:1px solid var(--border-subtle)">
        <span class="badge badge-success" style="margin-bottom:0.45rem">${user?.role || ''}</span>
        <h3 style="font-size:1.05rem;font-weight:800">${user?.fullName || ''}</h3>
        <div style="font-size:0.82rem;color:var(--text-secondary)">${user?.memberCode || ''} • ${user?.email || ''}</div>
      </div>

      <div class="sidebar-nav">
        ${items
          .map(
            (item) => `
          <button class="sidebar-item ${store.activeTab === item.id ? 'active' : ''}" data-tab="${item.id}">
            <span>${item.icon} ${item.label}</span>
            ${item.badge ? `<span class="badge badge-gold">${item.badge}</span>` : ''}
          </button>
        `
          )
          .join('')}
      </div>
    </aside>
  `;
}

export function bindSidebarEvents() {
  document.querySelectorAll('.sidebar-item[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setState({ activeTab: btn.getAttribute('data-tab') });
    });
  });
}
