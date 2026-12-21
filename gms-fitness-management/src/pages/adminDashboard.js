import { store } from '../utils/state.js';
import { apiRequest } from '../utils/api.js';
import { formatEgp, formatDate, dayName } from '../utils/i18n.js';
import {
  showToast,
  renderSkeletonGrid,
  renderBarChartSvg,
  openReceiptModal,
  openModal,
  closeModal
} from '../utils/ui.js';
import { renderSidebar, bindSidebarEvents } from '../components/sidebar.js';

let adminData = null;
let memberSearchQuery = '';
let lastScanResult = null;

export async function loadAdminDashboard(rerender) {
  try {
    adminData = await apiRequest('/api/admin/overview');
    if (typeof rerender === 'function') rerender();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

export function renderAdminDashboard() {
  const tab = store.activeTab || 'overview';
  const isAdmin = store.user?.role === 'ADMIN';

  const sidebarItems = [
    { id: 'overview', icon: '📊', label: 'التحليلات والمؤشرات' },
    { id: 'checkin', icon: '📷', label: 'بوابة الدخول QR Check-In' },
    {
      id: 'payments',
      icon: '💳',
      label: 'المدفوعات وموافقات InstaPay',
      badge: adminData?.kpis?.pendingVerificationCount || 0
    },
    { id: 'members', icon: '🏋️', label: 'إدارة الأعضاء', badge: adminData?.members?.length || 0 },
    ...(isAdmin ? [{ id: 'staff', icon: '👔', label: 'المدربون والموظفون' }] : []),
    ...(isAdmin ? [{ id: 'classes', icon: '📅', label: 'إدارة جدول الكلاسات' }] : []),
    { id: 'equipment', icon: '⚙️', label: 'المعدات والصيانة' },
    { id: 'inquiries', icon: '📩', label: 'رسائل العملاء', badge: adminData?.inquiries?.filter((i) => i.status === 'NEW').length || 0 }
  ];

  if (!adminData) {
    return `
      <div class="container portal-layout">
        ${renderSidebar(sidebarItems)}
        <div>${renderSkeletonGrid(4)}</div>
      </div>
    `;
  }

  const { kpis, methodBreakdown, peakHours, members, staff, plans, transactions, attendanceLogs, classes, equipment, inquiries } = adminData;
  let contentHtml = '';

  if (tab === 'overview') {
    const methodEntries = Object.entries(methodBreakdown || {});
    contentHtml = `
      <div class="grid-4" style="margin-bottom:1.5rem">
        <div class="card">
          <div style="font-size:0.82rem;color:var(--text-secondary)">إجمالي الإيرادات المحصلة</div>
          <div style="font-size:1.65rem;font-weight:800;color:var(--accent);margin:0.3rem 0">${formatEgp(kpis.totalRevenueEgp)}</div>
          <span class="badge badge-success">EGP • بوابات مصرية</span>
        </div>
        <div class="card">
          <div style="font-size:0.82rem;color:var(--text-secondary)">الأعضاء النشطون</div>
          <div style="font-size:1.65rem;font-weight:800;margin:0.3rem 0">${kpis.activeMembersCount} / ${kpis.totalMembersCount}</div>
          <span class="badge badge-info">مجمد: ${kpis.frozenMembersCount}</span>
        </div>
        <div class="card">
          <div style="font-size:0.82rem;color:var(--text-secondary)">معدل التسرب (Churn Rate)</div>
          <div style="font-size:1.65rem;font-weight:800;color:var(--gold);margin:0.3rem 0">${kpis.churnRate}%</div>
          <span class="badge badge-gold">منتهي: ${kpis.expiredMembersCount}</span>
        </div>
        <div class="card">
          <div style="font-size:0.82rem;color:var(--text-secondary)">موافقات InstaPay المعلقة</div>
          <div style="font-size:1.65rem;font-weight:800;color:var(--danger);margin:0.3rem 0">${kpis.pendingVerificationCount}</div>
          <span class="badge badge-success">زيارات اليوم: ${kpis.todayCheckIns}</span>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:1.5rem">
        <div class="card">
          <h3 style="font-size:1.15rem;font-weight:800;margin-bottom:1rem">⏰ تحليل ساعات الذروة (Peak Hours Attendance)</h3>
          ${renderBarChartSvg(peakHours, 'hour', 'count')}
        </div>

        <div class="card">
          <h3 style="font-size:1.15rem;font-weight:800;margin-bottom:1rem">🇪🇬 توزيع الإيرادات حسب وسائل الدفع المصرية</h3>
          ${
            methodEntries.length
              ? methodEntries
                  .map(([method, amount]) => {
                    const pct = kpis.totalRevenueEgp > 0 ? Math.round((amount / kpis.totalRevenueEgp) * 100) : 0;
                    return `
                  <div style="margin-bottom:0.85rem">
                    <div style="display:flex;justify-content:space-between;font-size:0.86rem;margin-bottom:0.3rem">
                      <strong>${method}</strong>
                      <span>${formatEgp(amount)} (${pct}%)</span>
                    </div>
                    <div style="height:9px;background:var(--bg-elevated);border-radius:999px;overflow:hidden">
                      <div style="width:${pct}%;height:100%;background:var(--accent)"></div>
                    </div>
                  </div>
                `;
                  })
                  .join('')
              : `<p style="color:var(--text-secondary)">لا توجد مدفوعات مسجلة بعد</p>`
          }
        </div>
      </div>
    `;
  } else if (tab === 'checkin') {
    contentHtml = `
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:0.4rem">📷 ماسح بوابة الدخول الذكية (QR & Member Code Terminal)</h3>
        <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:1.25rem">
          امسح رمز QR من هاتف العضو أو أدخل كود العضوية (مثال: <code>GMS-1001</code> للعضو النشط، أو <code>GMS-1003</code> للاشتراك المنتهي).
        </p>

        <form id="qr-scanner-form" style="display:flex;gap:0.75rem;flex-wrap:wrap;margin-bottom:1.25rem">
          <input type="text" id="qr-scan-input" class="form-control" style="flex:1;min-width:240px;font-family:monospace;font-size:1.05rem" placeholder="GMS-1001 أو GMSQR:..." required />
          <select id="qr-gate-select" class="form-control" style="width:auto">
            <option value="Main Turnstile - New Cairo">بوابة التجمع الخامس</option>
            <option value="West Gate - Sheikh Zayed">بوابة الشيخ زايد</option>
            <option value="Club Gate - Maadi">بوابة المعادي</option>
          </select>
          <button type="submit" class="btn btn-primary">🔍 تحقق وتسجيل دخول</button>
        </form>

        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-bottom:1rem">
          <button type="button" class="btn btn-ghost btn-sm quick-qr-fill" data-code="GMS-1001">تجربة كود نشط (GMS-1001)</button>
          <button type="button" class="btn btn-ghost btn-sm quick-qr-fill" data-code="GMS-1003">تجربة كود منتهي (GMS-1003)</button>
        </div>

        ${
          lastScanResult
            ? `
          <div style="padding:1.25rem;border-radius:14px;border:2px solid ${lastScanResult.granted ? 'var(--accent)' : 'var(--danger)'};background:${
                lastScanResult.granted ? 'var(--accent-glow)' : 'var(--danger-soft)'
              }">
            <div style="font-size:1.2rem;font-weight:800;color:${lastScanResult.granted ? 'var(--accent)' : 'var(--danger)'}">
              ${lastScanResult.granted ? '✅ تم السماح بالدخول (ACCESS GRANTED)' : '⛔ تم رفض الدخول (ACCESS DENIED)'}
            </div>
            <div style="margin-top:0.35rem;font-weight:700">${lastScanResult.message || lastScanResult.error}</div>
          </div>
        `
            : ''
        }
      </div>

      <div class="card">
        <h4 style="font-size:1.1rem;font-weight:800;margin-bottom:0.85rem">سجل حركات البوابة اللحظي</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>الوقت</th><th>الكود</th><th>العضو</th><th>الطريقة</th><th>البوابة</th><th>النتيجة</th></tr></thead>
            <tbody>
              ${attendanceLogs
                .map(
                  (l) => `
                <tr>
                  <td>${new Date(l.checkInTime).toLocaleString('ar-EG')}</td>
                  <td><strong>${l.user?.memberCode}</strong></td>
                  <td>${l.user?.fullName}</td>
                  <td>${l.method}</td>
                  <td>${l.gateName}</td>
                  <td>
                    <span class="badge ${l.status === 'GRANTED' ? 'badge-success' : 'badge-danger'}">
                      ${l.status} ${l.denyReason ? `(${l.denyReason})` : ''}
                    </span>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'payments') {
    contentHtml = `
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">🛎️ تسجيل دفع مباشر بالاستقبال (Cash / POS Terminal)</h3>
        <form id="desk-payment-form" class="grid-4" style="align-items:end">
          <div class="form-group" style="margin:0">
            <label class="form-label">العضو</label>
            <select id="desk-user-id" class="form-control" required>
              ${members.map((m) => `<option value="${m.id}">${m.fullName} (${m.memberCode})</option>`).join('')}
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">الباقة</label>
            <select id="desk-plan-id" class="form-control" required>
              ${plans.map((p) => `<option value="${p.id}">${p.nameAr} (${formatEgp(p.priceEgp)})</option>`).join('')}
            </select>
          </div>
          <div class="form-group" style="margin:0">
            <label class="form-label">طريقة التحصيل</label>
            <select id="desk-method" class="form-control">
              <option value="CASH_DESK">نقدي بالاستقبال (Cash EGP)</option>
              <option value="POS_DESK">ماكينة فيزا الفرع (POS Card)</option>
            </select>
          </div>
          <button type="submit" class="btn btn-primary">تحصيل وتفعيل فوري</button>
        </form>
      </div>

      <div class="card">
        <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">💳 سجل المدفوعات ومراجعة تحويلات InstaPay</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الإيصال</th>
                <th>العضو</th>
                <th>الباقة</th>
                <th>المبلغ</th>
                <th>الوسيلة / المرجع</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              ${transactions
                .map(
                  (tx) => `
                <tr>
                  <td><strong>${tx.receiptNumber}</strong></td>
                  <td>${tx.user?.fullName}<br><small style="color:var(--text-secondary)">${tx.user?.memberCode}</small></td>
                  <td>${tx.plan?.nameAr}</td>
                  <td><strong>${formatEgp(tx.amountEgp)}</strong></td>
                  <td>
                    <strong>${tx.paymentMethod}</strong>
                    <div style="font-size:0.78rem;color:var(--text-secondary)">
                      ${tx.instapayHandle ? `IPA: ${tx.instapayHandle} • ` : ''}
                      ${tx.walletPhone ? `Wallet: ${tx.walletPhone} • ` : ''}
                      Ref: ${tx.gatewayReference || '—'}
                    </div>
                  </td>
                  <td>
                    <span class="badge ${
                      tx.status === 'PAID'
                        ? 'badge-success'
                        : tx.status === 'PENDING_VERIFICATION'
                        ? 'badge-gold'
                        : 'badge-danger'
                    }">${tx.status}</span>
                  </td>
                  <td style="display:flex;gap:0.4rem;flex-wrap:wrap">
                    ${
                      tx.status === 'PENDING_VERIFICATION' || tx.status === 'PENDING'
                        ? `
                      <button class="btn btn-primary btn-sm review-tx-btn" data-tx-id="${tx.id}" data-action="APPROVE">✓ اعتماد</button>
                      <button class="btn btn-danger btn-sm review-tx-btn" data-tx-id="${tx.id}" data-action="REJECT">✕ رفض</button>
                    `
                        : ''
                    }
                    <button class="btn btn-ghost btn-sm admin-receipt-btn" data-receipt="${tx.receiptNumber}">🧾 الإيصال</button>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'members') {
    const filtered = members.filter(
      (m) =>
        m.fullName.toLowerCase().includes(memberSearchQuery.toLowerCase()) ||
        m.memberCode.toLowerCase().includes(memberSearchQuery.toLowerCase()) ||
        m.email.toLowerCase().includes(memberSearchQuery.toLowerCase())
    );

    contentHtml = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;margin-bottom:1.25rem">
          <h3 style="font-size:1.25rem;font-weight:800">🏋️ إدارة الأعضاء والاشتراكات (${members.length})</h3>
          <div style="display:flex;gap:0.65rem;flex-wrap:wrap">
            <input type="search" id="admin-member-search" class="form-control" style="width:240px" placeholder="بحث بالاسم أو الكود..." value="${memberSearchQuery}" />
            <button class="btn btn-primary btn-sm" id="open-add-member-btn">+ إضافة عضو جديد</button>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الكود</th>
                <th>العضو</th>
                <th>الباقة والحالة</th>
                <th>تاريخ الانتهاء</th>
                <th>التحكم بالاشتراك</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((m) => {
                  const sub = m.subscriptions?.[0];
                  return `
                  <tr>
                    <td><strong>${m.memberCode}</strong></td>
                    <td>
                      <strong>${m.fullName}</strong>
                      <div style="font-size:0.78rem;color:var(--text-secondary)">${m.email} • ${m.phone || ''}</div>
                    </td>
                    <td>
                      ${
                        sub
                          ? `<strong>${sub.plan?.nameAr}</strong><br><span class="badge ${
                              sub.status === 'ACTIVE'
                                ? 'badge-success'
                                : sub.status === 'FROZEN'
                                ? 'badge-info'
                                : 'badge-danger'
                            }">${sub.status}</span>`
                          : '<span class="badge badge-danger">بدون اشتراك</span>'
                      }
                    </td>
                    <td>${sub ? formatDate(sub.endDate) : '—'}</td>
                    <td style="display:flex;gap:0.4rem;flex-wrap:wrap">
                      ${
                        sub
                          ? `<button class="btn btn-outline btn-sm member-sub-action" data-user-id="${m.id}" data-action="FREEZE_TOGGLE">❄️ تجميد/فك</button>`
                          : ''
                      }
                      <button class="btn btn-ghost btn-sm member-sub-action" data-user-id="${m.id}" data-action="EXTEND_DAYS">+7 أيام</button>
                      ${
                        isAdmin
                          ? `<button class="btn btn-danger btn-sm delete-user-btn" data-user-id="${m.id}">حذف</button>`
                          : ''
                      }
                    </td>
                  </tr>
                `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'staff') {
    contentHtml = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem">
          <h3 style="font-size:1.25rem;font-weight:800">👔 المدربون وفريق العمل (${staff.length})</h3>
          <button class="btn btn-primary btn-sm" id="open-add-staff-btn">+ إضافة مدرب أو موظف</button>
        </div>

        <div class="table-wrap">
          <table>
            <thead><tr><th>الكود</th><th>الاسم</th><th>الدور الوظيفي</th><th>التخصص</th><th>المتدربون / الكلاسات</th></tr></thead>
            <tbody>
              ${staff
                .map(
                  (s) => `
                <tr>
                  <td><strong>${s.memberCode}</strong></td>
                  <td><strong>${s.fullName}</strong><br><small style="color:var(--text-secondary)">${s.email}</small></td>
                  <td><span class="badge badge-gold">${s.role}</span></td>
                  <td>${s.specialization || 'الإدارة والتشغيل'}</td>
                  <td>${s._count?.assignedMembers || 0} متدرب • ${s._count?.taughtClasses || 0} كلاس</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'classes') {
    const trainers = staff.filter((s) => s.role === 'TRAINER');
    contentHtml = `
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">➕ إضافة كلاس تدريبي جديد للجدول</h3>
        <form id="admin-create-class-form">
          <div class="grid-3">
            <div class="form-group">
              <label class="form-label">اسم الكلاس (عربي)</label>
              <input type="text" id="cls-title-ar" class="form-control" placeholder="كروس فت صباحي" required />
            </div>
            <div class="form-group">
              <label class="form-label">اسم الكلاس (إنجليزي)</label>
              <input type="text" id="cls-title-en" class="form-control" placeholder="Morning CrossFit" required />
            </div>
            <div class="form-group">
              <label class="form-label">التصنيف</label>
              <select id="cls-category" class="form-control">
                <option value="HIIT">HIIT</option>
                <option value="STRENGTH">STRENGTH</option>
                <option value="BOXING">BOXING</option>
                <option value="CROSSFIT">CROSSFIT</option>
                <option value="YOGA">YOGA</option>
                <option value="SPIN">SPIN</option>
              </select>
            </div>
          </div>
          <div class="grid-4">
            <div class="form-group">
              <label class="form-label">المدرب</label>
              <select id="cls-trainer" class="form-control" required>
                ${trainers.map((t) => `<option value="${t.id}">${t.fullName}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">اليوم</label>
              <select id="cls-day" class="form-control">
                ${[0, 1, 2, 3, 4, 5, 6].map((d) => `<option value="${d}">${dayName(d)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">وقت البداية</label>
              <input type="time" id="cls-start" class="form-control" value="18:00" required />
            </div>
            <div class="form-group">
              <label class="form-label">وقت النهاية</label>
              <input type="time" id="cls-end" class="form-control" value="19:00" required />
            </div>
          </div>
          <div class="grid-3">
            <div class="form-group">
              <label class="form-label">القاعة (Room)</label>
              <input type="text" id="cls-room" class="form-control" value="Main Arena" required />
            </div>
            <div class="form-group">
              <label class="form-label">السعة القصوى</label>
              <input type="number" id="cls-cap" class="form-control" value="18" min="2" max="80" required />
            </div>
            <div class="form-group">
              <label class="form-label">الوصف</label>
              <input type="text" id="cls-desc" class="form-control" value="حصة تدريبية جماعية عالية الكفاءة" required />
            </div>
          </div>
          <button type="submit" class="btn btn-primary">إضافة الكلاس إلى الجدول</button>
        </form>
      </div>

      <div class="card">
        <h4 style="font-size:1.1rem;font-weight:800;margin-bottom:0.85rem">الكلاسات النشطة حالياً</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>الكلاس</th><th>التصنيف</th><th>المدرب</th><th>الموعد</th><th>السعة</th><th>إجراء</th></tr></thead>
            <tbody>
              ${classes
                .map(
                  (c) => `
                <tr>
                  <td><strong>${c.titleAr}</strong></td>
                  <td><span class="badge badge-info">${c.category}</span></td>
                  <td>${c.trainer?.fullName}</td>
                  <td>${dayName(c.dayOfWeek)} • ${c.startTime} - ${c.endTime}</td>
                  <td>${c.capacity} مقعد</td>
                  <td><button class="btn btn-danger btn-sm archive-class-btn" data-class-id="${c.id}">أرشفة</button></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'equipment') {
    contentHtml = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem">
          <h3 style="font-size:1.25rem;font-weight:800">⚙️ مخزون الأجهزة الرياضية وجدول الصيانة</h3>
          ${isAdmin ? `<button class="btn btn-primary btn-sm" id="open-add-equip-btn">+ إضافة جهاز جديد</button>` : ''}
        </div>

        <div class="table-wrap">
          <table>
            <thead><tr><th>الكود</th><th>الجهاز</th><th>العلامة</th><th>العدد</th><th>القسم</th><th>الحالة الفنية</th><th>تحديث</th></tr></thead>
            <tbody>
              ${equipment
                .map(
                  (eq) => `
                <tr>
                  <td><strong>${eq.assetCode}</strong></td>
                  <td><strong>${eq.nameAr}</strong><br><small style="color:var(--text-secondary)">${eq.nameEn}</small></td>
                  <td>${eq.brand}</td>
                  <td>${eq.quantity}</td>
                  <td>${eq.locationZone}</td>
                  <td>
                    <span class="badge ${
                      eq.condition === 'OPTIMAL'
                        ? 'badge-success'
                        : eq.condition === 'MAINTENANCE'
                        ? 'badge-gold'
                        : 'badge-danger'
                    }">${eq.condition}</span>
                  </td>
                  <td>
                    <select class="form-control equip-condition-select" data-eq-id="${eq.id}" style="padding:0.35rem 0.6rem;font-size:0.82rem">
                      <option value="OPTIMAL" ${eq.condition === 'OPTIMAL' ? 'selected' : ''}>OPTIMAL</option>
                      <option value="MAINTENANCE" ${eq.condition === 'MAINTENANCE' ? 'selected' : ''}>MAINTENANCE</option>
                      <option value="OUT_OF_ORDER" ${eq.condition === 'OUT_OF_ORDER' ? 'selected' : ''}>OUT OF ORDER</option>
                    </select>
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'inquiries') {
    contentHtml = `
      <div class="card">
        <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:1rem">📩 استفسارات وطلبات الجولات المجانية (${inquiries.length})</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>المرسل</th><th>الهاتف والفرع</th><th>الموضوع والرسالة</th><th>الحالة</th><th>إجراء</th></tr></thead>
            <tbody>
              ${inquiries
                .map(
                  (iq) => `
                <tr>
                  <td><strong>${iq.fullName}</strong><br><small style="color:var(--text-secondary)">${iq.email}</small></td>
                  <td>${iq.phone}<br><span class="badge badge-info">${iq.branch}</span></td>
                  <td><strong>${iq.subject}</strong><p style="font-size:0.82rem;color:var(--text-secondary)">${iq.message}</p></td>
                  <td><span class="badge ${iq.status === 'NEW' ? 'badge-gold' : 'badge-success'}">${iq.status}</span></td>
                  <td>
                    ${
                      iq.status === 'NEW'
                        ? `<button class="btn btn-primary btn-sm mark-inquiry-btn" data-iq-id="${iq.id}">تم التواصل ✓</button>`
                        : '—'
                    }
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  return `
    <div class="container portal-layout">
      ${renderSidebar(sidebarItems)}
      <div>${contentHtml}</div>
    </div>
  `;
}

export function bindAdminDashboardEvents(rerender) {
  bindSidebarEvents();

  document.querySelectorAll('.quick-qr-fill').forEach((btn) => {
    btn.addEventListener('click', () => {
      const inp = document.getElementById('qr-scan-input');
      if (inp) inp.value = btn.getAttribute('data-code');
    });
  });

  document.getElementById('qr-scanner-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const qrInput = document.getElementById('qr-scan-input').value;
    const gateName = document.getElementById('qr-gate-select').value;
    try {
      const res = await apiRequest('/api/attendance/scan', {
        method: 'POST',
        body: { qrInput, gateName }
      });
      lastScanResult = res;
      showToast(res.message);
      await loadAdminDashboard(rerender);
    } catch (err) {
      lastScanResult = { granted: false, error: err.message };
      showToast(err.message, 'error');
      await loadAdminDashboard(rerender);
    }
  });

  document.getElementById('desk-payment-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/api/payments/initiate', {
        method: 'POST',
        body: {
          targetUserId: document.getElementById('desk-user-id').value,
          planId: document.getElementById('desk-plan-id').value,
          paymentMethod: document.getElementById('desk-method').value
        }
      });
      showToast(res.message);
      await loadAdminDashboard(rerender);
      if (res.transaction?.receiptNumber) {
        openReceiptModal(res.transaction.receiptNumber);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('.review-tx-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/api/payments/${btn.getAttribute('data-tx-id')}/review`, {
          method: 'POST',
          body: { action: btn.getAttribute('data-action') }
        });
        showToast(res.message);
        await loadAdminDashboard(rerender);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.admin-receipt-btn').forEach((btn) => {
    btn.addEventListener('click', () => openReceiptModal(btn.getAttribute('data-receipt')));
  });

  document.getElementById('admin-member-search')?.addEventListener('input', (e) => {
    memberSearchQuery = e.target.value;
    rerender();
  });

  document.querySelectorAll('.member-sub-action').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/api/admin/members/${btn.getAttribute('data-user-id')}/subscription-action`, {
          method: 'POST',
          body: { action: btn.getAttribute('data-action'), extraDays: 7 }
        });
        showToast(res.message);
        await loadAdminDashboard(rerender);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.delete-user-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/api/admin/users/${btn.getAttribute('data-user-id')}`, {
          method: 'DELETE'
        });
        showToast(res.message);
        await loadAdminDashboard(rerender);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.getElementById('open-add-member-btn')?.addEventListener('click', () => {
    const plans = adminData?.plans || [];
    openModal({
      title: 'إضافة عضو جديد وتفعيل باقته',
      bodyHtml: `
        <form id="modal-create-member-form">
          <div class="form-group">
            <label class="form-label">الاسم الكامل *</label>
            <input type="text" id="new-m-name" class="form-control" required />
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">البريد الإلكتروني *</label>
              <input type="email" id="new-m-email" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">رقم الموبايل</label>
              <input type="tel" id="new-m-phone" class="form-control" placeholder="010XXXXXXXX" />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">الباقة الأولية</label>
            <select id="new-m-plan" class="form-control">
              <option value="">بدون اشتراك حالياً</option>
              ${plans.map((p) => `<option value="${p.id}">${p.nameAr} (${formatEgp(p.priceEgp)})</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%">حفظ وإنشاء العضوية</button>
        </form>
      `,
      onMount: () => {
        document.getElementById('modal-create-member-form')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const res = await apiRequest('/api/admin/users', {
              method: 'POST',
              body: {
                fullName: document.getElementById('new-m-name').value,
                email: document.getElementById('new-m-email').value,
                phone: document.getElementById('new-m-phone').value || null,
                role: 'MEMBER',
                planId: document.getElementById('new-m-plan').value || null
              }
            });
            showToast(res.message);
            closeModal();
            await loadAdminDashboard(rerender);
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    });
  });

  document.getElementById('open-add-staff-btn')?.addEventListener('click', () => {
    openModal({
      title: 'إضافة مدرب أو موظف استقبال',
      bodyHtml: `
        <form id="modal-create-staff-form">
          <div class="form-group">
            <label class="form-label">الاسم الكامل *</label>
            <input type="text" id="new-s-name" class="form-control" required />
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">البريد الإلكتروني *</label>
              <input type="email" id="new-s-email" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">الدور الوظيفي</label>
              <select id="new-s-role" class="form-control">
                <option value="TRAINER">مدرب (TRAINER)</option>
                <option value="RECEPTIONIST">استقبال (RECEPTIONIST)</option>
                <option value="ADMIN">مدير (ADMIN)</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">التخصص التدريبي</label>
            <input type="text" id="new-s-spec" class="form-control" placeholder="Strength & Conditioning" />
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%">إنشاء حساب الموظف</button>
        </form>
      `,
      onMount: () => {
        document.getElementById('modal-create-staff-form')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const res = await apiRequest('/api/admin/users', {
              method: 'POST',
              body: {
                fullName: document.getElementById('new-s-name').value,
                email: document.getElementById('new-s-email').value,
                role: document.getElementById('new-s-role').value,
                specialization: document.getElementById('new-s-spec').value || null
              }
            });
            showToast(res.message);
            closeModal();
            await loadAdminDashboard(rerender);
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    });
  });

  document.getElementById('admin-create-class-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const desc = document.getElementById('cls-desc').value;
    try {
      const res = await apiRequest('/api/classes', {
        method: 'POST',
        body: {
          titleAr: document.getElementById('cls-title-ar').value,
          titleEn: document.getElementById('cls-title-en').value,
          descriptionAr: desc,
          descriptionEn: desc,
          category: document.getElementById('cls-category').value,
          trainerId: document.getElementById('cls-trainer').value,
          dayOfWeek: Number(document.getElementById('cls-day').value),
          startTime: document.getElementById('cls-start').value,
          endTime: document.getElementById('cls-end').value,
          room: document.getElementById('cls-room').value,
          capacity: Number(document.getElementById('cls-cap').value)
        }
      });
      showToast(res.message);
      await loadAdminDashboard(rerender);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('.archive-class-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/api/classes/${btn.getAttribute('data-class-id')}`, { method: 'DELETE' });
        showToast(res.message);
        await loadAdminDashboard(rerender);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.getElementById('open-add-equip-btn')?.addEventListener('click', () => {
    openModal({
      title: 'إضافة معدة رياضية للمخزون',
      bodyHtml: `
        <form id="modal-add-equip-form">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">كود الأصل (Asset Code)</label>
              <input type="text" id="eq-code" class="form-control" placeholder="EQ-STR-09" required />
            </div>
            <div class="form-group">
              <label class="form-label">العلامة التجارية</label>
              <input type="text" id="eq-brand" class="form-control" placeholder="Technogym" required />
            </div>
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">الاسم بالعربية</label>
              <input type="text" id="eq-name-ar" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">الاسم بالإنجليزية</label>
              <input type="text" id="eq-name-en" class="form-control" required />
            </div>
          </div>
          <div class="grid-3">
            <div class="form-group">
              <label class="form-label">الفئة</label>
              <select id="eq-cat" class="form-control">
                <option value="CARDIO">CARDIO</option>
                <option value="STRENGTH">STRENGTH</option>
                <option value="FREE_WEIGHTS">FREE_WEIGHTS</option>
                <option value="FUNCTIONAL">FUNCTIONAL</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">الكمية</label>
              <input type="number" id="eq-qty" class="form-control" value="2" min="1" required />
            </div>
            <div class="form-group">
              <label class="form-label">المنطقة</label>
              <input type="text" id="eq-zone" class="form-control" value="Strength Arena" required />
            </div>
          </div>
          <button type="submit" class="btn btn-primary" style="width:100%">حفظ المعدة</button>
        </form>
      `,
      onMount: () => {
        document.getElementById('modal-add-equip-form')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          try {
            const res = await apiRequest('/api/admin/equipment', {
              method: 'POST',
              body: {
                assetCode: document.getElementById('eq-code').value,
                brand: document.getElementById('eq-brand').value,
                nameAr: document.getElementById('eq-name-ar').value,
                nameEn: document.getElementById('eq-name-en').value,
                category: document.getElementById('eq-cat').value,
                quantity: Number(document.getElementById('eq-qty').value),
                locationZone: document.getElementById('eq-zone').value
              }
            });
            showToast(res.message);
            closeModal();
            await loadAdminDashboard(rerender);
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }
    });
  });

  document.querySelectorAll('.equip-condition-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        const res = await apiRequest(`/api/admin/equipment/${sel.getAttribute('data-eq-id')}`, {
          method: 'PATCH',
          body: { condition: sel.value }
        });
        showToast(res.message);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.mark-inquiry-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/api/admin/inquiries/${btn.getAttribute('data-iq-id')}`, {
          method: 'PATCH',
          body: { status: 'CONTACTED' }
        });
        showToast(res.message);
        await loadAdminDashboard(rerender);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}
