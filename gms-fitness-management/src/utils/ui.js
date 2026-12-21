import { formatEgp, formatDate } from './i18n.js';
import { apiRequest } from './api.js';

export function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 240);
  }, 3800);
}

export function openModal({ title, bodyHtml, onMount }) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  root.innerHTML = `
    <div class="modal-backdrop" id="active-modal-backdrop">
      <div class="modal-box" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3 style="font-size:1.18rem;font-weight:800">${title}</h3>
          <button class="icon-btn" id="close-modal-btn" aria-label="Close">✕</button>
        </div>
        <div id="modal-body-content">${bodyHtml}</div>
      </div>
    </div>
  `;

  const close = () => {
    root.innerHTML = '';
  };

  document.getElementById('close-modal-btn')?.addEventListener('click', close);
  document.getElementById('active-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'active-modal-backdrop') close();
  });

  if (typeof onMount === 'function') {
    onMount(close);
  }
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (root) root.innerHTML = '';
}

export function renderSkeletonGrid(count = 3) {
  return `
    <div class="grid-3">
      ${Array.from({ length: count })
        .map(
          () => `
        <div class="card">
          <div class="skeleton" style="height:22px;width:45%;margin-bottom:1rem"></div>
          <div class="skeleton" style="height:36px;width:70%;margin-bottom:1rem"></div>
          <div class="skeleton" style="height:80px;width:100%"></div>
        </div>
      `
        )
        .join('')}
    </div>
  `;
}

export async function openReceiptModal(receiptNumber) {
  try {
    const { receipt } = await apiRequest(`/api/payments/receipt/${encodeURIComponent(receiptNumber)}`);
    openModal({
      title: `إيصال دفع إلكتروني • ${receipt.receiptNumber}`,
      bodyHtml: `
        <div id="printable-receipt" style="background:var(--bg-elevated);padding:1.4rem;border-radius:14px;border:1px solid var(--border-strong)">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px dashed var(--border-strong);padding-bottom:1rem;margin-bottom:1rem">
            <div>
              <strong style="font-size:1.15rem;color:var(--accent)">GMS PRO FITNESS EGYPT</strong>
              <div style="font-size:0.8rem;color:var(--text-secondary)">${receipt.clubInfo.branch} • سجل ضريبي: ${receipt.clubInfo.taxRegNumber}</div>
            </div>
            <span class="badge ${receipt.status === 'PAID' ? 'badge-success' : 'badge-gold'}">${receipt.status}</span>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.75rem;font-size:0.9rem;margin-bottom:1.15rem">
            <div><span style="color:var(--text-secondary)">رقم الإيصال:</span><br><strong>${receipt.receiptNumber}</strong></div>
            <div><span style="color:var(--text-secondary)">تاريخ الإصدار:</span><br><strong>${formatDate(receipt.paidAt || receipt.createdAt)}</strong></div>
            <div><span style="color:var(--text-secondary)">اسم العضو:</span><br><strong>${receipt.user.fullName} (${receipt.user.memberCode})</strong></div>
            <div><span style="color:var(--text-secondary)">وسيلة الدفع:</span><br><strong>${receipt.methodDetails.labelAr}</strong></div>
            <div><span style="color:var(--text-secondary)">المرجع البنكي / البوابة:</span><br><strong>${receipt.gatewayReference || receipt.gatewayOrderId || '—'}</strong></div>
            <div><span style="color:var(--text-secondary)">الباقة:</span><br><strong>${receipt.plan.nameAr} (${receipt.plan.durationDays} يوم)</strong></div>
          </div>

          <div style="background:var(--bg-card-solid);padding:1rem;border-radius:10px;display:flex;justify-content:space-between;align-items:center">
            <span style="font-weight:700">الإجمالي المدفوع (شامل الضريبة):</span>
            <strong style="font-size:1.35rem;color:var(--accent)">${formatEgp(receipt.amountEgp)}</strong>
          </div>
        </div>

        <div style="display:flex;gap:0.75rem;justify-content:flex-end;margin-top:1.25rem">
          <button class="btn btn-primary" onclick="window.print()">🖨️ طباعة / حفظ PDF</button>
        </div>
      `
    });
  } catch (err) {
    showToast(err.message, 'error');
  }
}

export function renderBarChartSvg(items, labelKey = 'hour', valueKey = 'count') {
  const maxVal = Math.max(1, ...items.map((i) => i[valueKey]));
  const barWidth = 26;
  const gap = 12;
  const width = items.length * (barWidth + gap) + 20;
  const height = 170;

  return `
    <div style="overflow-x:auto;padding-bottom:0.5rem">
      <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="display:block;min-width:100%">
        ${items
          .map((item, idx) => {
            const val = item[valueKey];
            const barH = Math.max(6, Math.round((val / maxVal) * 115));
            const x = 10 + idx * (barWidth + gap);
            const y = 132 - barH;
            return `
              <g>
                <rect x="${x}" y="${y}" width="${barWidth}" height="${barH}" rx="6" fill="var(--accent)" opacity="${val === 0 ? '0.2' : '0.88'}" />
                <text x="${x + barWidth / 2}" y="${y - 5}" text-anchor="middle" fill="var(--text-primary)" font-size="10" font-weight="700">${val}</text>
                <text x="${x + barWidth / 2}" y="152" text-anchor="middle" fill="var(--text-secondary)" font-size="9">${item[labelKey]}</text>
              </g>
            `;
          })
          .join('')}
      </svg>
    </div>
  `;
}

export function renderProgressLineSvg(logs) {
  if (!logs || logs.length < 2) {
    return `<p style="color:var(--text-secondary);font-size:0.9rem">أضف قياسين على الأقل لعرض منحنى التطور البياني.</p>`;
  }
  const weights = logs.map((l) => l.weightKg);
  const minW = Math.min(...weights) - 2;
  const maxW = Math.max(...weights) + 2;
  const span = Math.max(1, maxW - minW);
  const width = 560;
  const height = 170;

  const points = logs.map((l, i) => {
    const x = 35 + (i / (logs.length - 1)) * (width - 70);
    const y = 135 - ((l.weightKg - minW) / span) * 100;
    return { x, y, weight: l.weightKg, date: new Date(l.loggedAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  return `
    <div style="overflow-x:auto">
      <svg viewBox="0 0 ${width} ${height}" style="width:100%;max-height:190px;display:block">
        <polyline fill="none" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="${polyline}" />
        ${points
          .map(
            (p) => `
          <circle cx="${p.x}" cy="${p.y}" r="5" fill="var(--gold)" stroke="var(--bg-card-solid)" stroke-width="2" />
          <text x="${p.x}" y="${p.y - 10}" text-anchor="middle" fill="var(--text-primary)" font-size="11" font-weight="700">${p.weight}kg</text>
          <text x="${p.x}" y="158" text-anchor="middle" fill="var(--text-secondary)" font-size="10">${p.date}</text>
        `
          )
          .join('')}
      </svg>
    </div>
  `;
}
