import { store, setState } from '../utils/state.js';
import { apiRequest } from '../utils/api.js';
import { formatEgp, formatDate, dayName } from '../utils/i18n.js';
import {
  showToast,
  renderSkeletonGrid,
  openReceiptModal,
  renderProgressLineSvg,
  openModal
} from '../utils/ui.js';
import { renderSidebar, bindSidebarEvents } from '../components/sidebar.js';
import { openEgyptCheckoutModal } from './checkoutModal.js';

let memberData = null;

export async function loadMemberDashboard(rerender) {
  try {
    memberData = await apiRequest('/api/members/dashboard');
    if (typeof rerender === 'function') rerender();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

export function renderMemberDashboard() {
  const tab = store.activeTab || 'overview';
  const sidebarItems = [
    { id: 'overview', icon: '🪪', label: 'بطاقتي والاشتراك' },
    { id: 'workouts', icon: '🏋️', label: 'جدول التمارين', badge: memberData?.workoutPlans?.length || 0 },
    { id: 'nutrition', icon: '🥗', label: 'النظام الغذائي', badge: memberData?.mealPlans?.length || 0 },
    { id: 'classes', icon: '📅', label: 'حجز الكلاسات', badge: memberData?.bookings?.length || 0 },
    { id: 'progress', icon: '📈', label: 'تطور الجسم والـ PRs' },
    { id: 'billing', icon: '💳', label: 'المدفوعات والفواتير' }
  ];

  if (!memberData) {
    return `
      <div class="container portal-layout">
        ${renderSidebar(sidebarItems)}
        <div>${renderSkeletonGrid(3)}</div>
      </div>
    `;
  }

  const { subscription, qrCard, workoutPlans, mealPlans, bookings, progressLogs, transactions, attendanceLogs } = memberData;
  const plans = store.bootstrap?.plans || [];

  let contentHtml = '';

  if (tab === 'overview') {
    contentHtml = `
      <div class="grid-2" style="align-items:start">
        <!-- Digital Membership QR Card -->
        <div class="qr-card">
          <div style="display:flex;justify-content:space-between;width:100%;align-items:center">
            <span style="font-weight:800;letter-spacing:0.06em">GMS PRO PASS</span>
            <span class="badge ${qrCard.accessGranted ? 'badge-success' : 'badge-danger'}">
              ${qrCard.accessGranted ? '● ACTIVE GATE ACCESS' : '● ACCESS RESTRICTED'}
            </span>
          </div>

          <div class="qr-frame">
            <img src="${qrCard.qrDataUrl}" alt="Member QR Code" />
          </div>

          <div style="font-family:monospace;font-size:1.1rem;font-weight:800;letter-spacing:0.1em">${qrCard.memberCode}</div>
          <div style="font-size:0.95rem;opacity:0.9;margin-bottom:0.85rem">${qrCard.fullName}</div>

          <div style="display:flex;gap:0.6rem">
            <button class="btn btn-gold btn-sm" id="zoom-qr-btn">🔍 تكبير البطاقة للبوابة</button>
            <button class="btn btn-ghost btn-sm" id="refresh-qr-btn">🔄 تحديث الكود</button>
          </div>
        </div>

        <!-- Subscription Status & Controls -->
        <div class="card">
          <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">حالة الاشتراك الحالي</h3>

          ${
            subscription
              ? `
            <div style="background:var(--bg-elevated);padding:1.15rem;border-radius:14px;margin-bottom:1.15rem">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem">
                <strong style="font-size:1.1rem">${subscription.plan.nameAr}</strong>
                <span class="badge ${
                  subscription.status === 'ACTIVE'
                    ? 'badge-success'
                    : subscription.status === 'FROZEN'
                    ? 'badge-info'
                    : 'badge-danger'
                }">${subscription.status}</span>
              </div>

              <div class="grid-3" style="gap:0.65rem;margin-top:0.85rem">
                <div style="background:var(--bg-card-solid);padding:0.7rem;border-radius:10px">
                  <div style="font-size:0.75rem;color:var(--text-secondary)">المتبقي</div>
                  <strong style="font-size:1.2rem;color:var(--accent)">${subscription.daysRemaining} يوم</strong>
                </div>
                <div style="background:var(--bg-card-solid);padding:0.7rem;border-radius:10px">
                  <div style="font-size:0.75rem;color:var(--text-secondary)">جلسات PT</div>
                  <strong style="font-size:1.2rem;color:var(--gold)">${subscription.ptSessionsRemaining}</strong>
                </div>
                <div style="background:var(--bg-card-solid);padding:0.7rem;border-radius:10px">
                  <div style="font-size:0.75rem;color:var(--text-secondary)">رصيد التجميد</div>
                  <strong style="font-size:1.2rem">${subscription.remainingFreezeDays} يوم</strong>
                </div>
              </div>

              <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:0.85rem">
                تاريخ الانتهاء: <strong>${formatDate(subscription.endDate)}</strong>
              </div>
            </div>

            <div style="display:flex;flex-wrap:wrap;gap:0.65rem">
              ${
                subscription.status === 'ACTIVE' || subscription.status === 'FROZEN'
                  ? `
                <button class="btn btn-outline btn-sm" id="toggle-freeze-btn">
                  ${subscription.status === 'FROZEN' ? '▶️ فك تجميد الاشتراك الآن' : '❄️ تجميد الاشتراك مؤقتاً'}
                </button>
              `
                  : ''
              }
              <button class="btn btn-primary btn-sm" id="goto-upgrade-btn">⚡ تجديد أو ترقية الباقة</button>
            </div>
          `
              : `
            <div style="background:var(--danger-soft);padding:1.15rem;border-radius:12px;margin-bottom:1rem">
              <strong>لا يوجد اشتراك نشط حالياً!</strong>
              <p style="font-size:0.88rem;margin-top:0.35rem">اختر باقة العضوية المناسبة لتفعيل بطاقة الدخول QR وحجز الكلاسات.</p>
            </div>
            <button class="btn btn-primary" id="goto-upgrade-btn">اشترك الآن عبر وسائل الدفع المصرية</button>
          `
          }

          <h4 style="font-size:1rem;font-weight:800;margin:1.5rem 0 0.75rem">آخر زيارات النادي (Check-In History)</h4>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>التاريخ والوقت</th>
                  <th>البوابة</th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>
                ${
                  attendanceLogs.length
                    ? attendanceLogs
                        .slice(0, 5)
                        .map(
                          (log) => `
                  <tr>
                    <td>${new Date(log.checkInTime).toLocaleString('ar-EG')}</td>
                    <td>${log.gateName}</td>
                    <td><span class="badge ${log.status === 'GRANTED' ? 'badge-success' : 'badge-danger'}">${log.status}</span></td>
                  </tr>
                `
                        )
                        .join('')
                    : `<tr><td colspan="3" style="text-align:center;color:var(--text-secondary)">لا توجد زيارات مسجلة بعد</td></tr>`
                }
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  } else if (tab === 'workouts') {
    contentHtml = `
      <div class="card">
        <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:1rem">🏋️ البرنامج التدريبي المخصص لك</h3>
        ${
          workoutPlans.length
            ? workoutPlans
                .map(
                  (wp) => `
            <div style="background:var(--bg-elevated);padding:1.25rem;border-radius:14px;margin-bottom:1.25rem">
              <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.65rem">
                <div>
                  <h4 style="font-size:1.1rem;font-weight:800;color:var(--accent)">${wp.title}</h4>
                  <div style="font-size:0.85rem;color:var(--text-secondary)">الهدف: ${wp.goal} • المدة: ${wp.durationWeeks} أسابيع</div>
                </div>
                <span class="badge badge-gold">إشراف: ${wp.trainer?.fullName || 'Coach'}</span>
              </div>
              ${wp.notes ? `<p style="font-size:0.86rem;margin-bottom:1rem;color:var(--text-secondary)">📝 ${wp.notes}</p>` : ''}

              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>اليوم</th>
                      <th>التمرين</th>
                      <th>المجموعات (Sets)</th>
                      <th>التكرارات (Reps)</th>
                      <th>الراحة</th>
                      <th>ملاحظات الكوتش</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${wp.exercises
                      .map(
                        (ex) => `
                      <tr>
                        <td><strong>${ex.day}</strong></td>
                        <td>${ex.name}</td>
                        <td><span class="badge badge-info">${ex.sets}</span></td>
                        <td><strong>${ex.reps}</strong></td>
                        <td>${ex.restSec}s</td>
                        <td style="color:var(--text-secondary)">${ex.notes || '—'}</td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `
                )
                .join('')
            : `<p style="color:var(--text-secondary)">لم يقم مدربك بتعيين جدول تمارين نشط بعد.</p>`
        }
      </div>
    `;
  } else if (tab === 'nutrition') {
    contentHtml = `
      <div class="card">
        <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:1rem">🥗 خطة التغذية والماكروز اليومية</h3>
        ${
          mealPlans.length
            ? mealPlans
                .map(
                  (mp) => `
            <div style="background:var(--bg-elevated);padding:1.25rem;border-radius:14px;margin-bottom:1.25rem">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem">
                <h4 style="font-size:1.1rem;font-weight:800;color:var(--accent)">${mp.title}</h4>
                <span class="badge badge-gold">إشراف: ${mp.trainer?.fullName || 'Coach'}</span>
              </div>

              <div class="grid-4" style="margin-bottom:1rem">
                <div class="stat-pill"><strong>${mp.dailyCalories}</strong><span>سعرة حرارية (kcal)</span></div>
                <div class="stat-pill"><strong style="color:var(--accent)">${mp.proteinGrams}g</strong><span>بروتين (Protein)</span></div>
                <div class="stat-pill"><strong style="color:var(--info)">${mp.carbsGrams}g</strong><span>كربوهيدرات (Carbs)</span></div>
                <div class="stat-pill"><strong style="color:var(--gold)">${mp.fatsGrams}g</strong><span>دهون صحية (Fats)</span></div>
              </div>

              ${mp.notes ? `<p style="font-size:0.86rem;margin-bottom:1rem;color:var(--text-secondary)">💡 ${mp.notes}</p>` : ''}

              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>التوقيت</th>
                      <th>الوجبة</th>
                      <th>المكونات والكميات</th>
                      <th>السعرات</th>
                      <th>البروتين</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${mp.meals
                      .map(
                        (m) => `
                      <tr>
                        <td><strong>${m.time}</strong></td>
                        <td>${m.mealName}</td>
                        <td>${m.items}</td>
                        <td>${m.calories} kcal</td>
                        <td><span class="badge badge-success">${m.protein}g</span></td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `
                )
                .join('')
            : `<p style="color:var(--text-secondary)">لا توجد خطة غذائية معينة حالياً.</p>`
        }
      </div>
    `;
  } else if (tab === 'classes') {
    const availableClasses = store.bootstrap?.classes || [];
    contentHtml = `
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">حجوزاتي القادمة (${bookings.length})</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الكلاس</th>
                <th>المدرب</th>
                <th>تاريخ الحصة</th>
                <th>التوقيت</th>
                <th>الحالة</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              ${
                bookings.length
                  ? bookings
                      .map(
                        (b) => `
                <tr>
                  <td><strong>${b.gymClass?.titleAr || ''}</strong></td>
                  <td>${b.gymClass?.trainer?.fullName || ''}</td>
                  <td>${b.sessionDate}</td>
                  <td>${b.gymClass?.startTime || ''}</td>
                  <td>
                    <span class="badge ${b.status === 'CONFIRMED' ? 'badge-success' : 'badge-gold'}">
                      ${b.status === 'WAITLISTED' ? `WAITLIST #${b.waitlistPosition}` : b.status}
                    </span>
                  </td>
                  <td>
                    <button class="btn btn-danger btn-sm cancel-booking-btn" data-booking-id="${b.id}">إلغاء الحجز</button>
                  </td>
                </tr>
              `
                      )
                      .join('')
                  : `<tr><td colspan="6" style="text-align:center;color:var(--text-secondary)">لا توجد حجوزات حالياً</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">احجز كلاس جديد</h3>
        <div class="grid-2">
          ${availableClasses
            .map(
              (c) => `
            <div style="background:var(--bg-elevated);padding:1rem;border-radius:12px;display:flex;justify-content:space-between;align-items:center;gap:1rem">
              <div>
                <strong>${c.titleAr}</strong>
                <div style="font-size:0.82rem;color:var(--text-secondary)">
                  ${dayName(c.dayOfWeek)} (${c.nextSessionDate}) • ${c.startTime} • ${c.trainer?.fullName}
                </div>
              </div>
              <button class="btn btn-primary btn-sm member-book-class-btn" data-class-id="${c.id}" data-session-date="${c.nextSessionDate}">
                ${c.spotsRemaining > 0 ? 'حجز' : 'قائمة الانتظار'}
              </button>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    `;
  } else if (tab === 'progress') {
    const latest = progressLogs[progressLogs.length - 1];
    contentHtml = `
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">📈 منحنى تطور الوزن والأداء</h3>
        ${renderProgressLineSvg(progressLogs)}

        ${
          latest
            ? `
          <div class="grid-4" style="margin-top:1rem">
            <div class="stat-pill"><strong>${latest.weightKg} kg</strong><span>الوزن الحالي</span></div>
            <div class="stat-pill"><strong style="color:var(--gold)">${latest.bodyFatPct ?? '—'}%</strong><span>نسبة الدهون</span></div>
            <div class="stat-pill"><strong style="color:var(--info)">${latest.benchPressKg ?? '—'} kg</strong><span>Bench Press PR</span></div>
            <div class="stat-pill"><strong style="color:var(--accent)">${latest.squatKg ?? '—'} kg</strong><span>Squat PR</span></div>
          </div>
        `
            : ''
        }
      </div>

      <div class="card">
        <h3 style="font-size:1.15rem;font-weight:800;margin-bottom:1rem">➕ تسجيل قياس جديد أو رقم قياسي (PR)</h3>
        <form id="member-progress-form">
          <div class="grid-4">
            <div class="form-group">
              <label class="form-label">الوزن (كجم) *</label>
              <input type="number" step="0.1" id="prog-weight" class="form-control" required />
            </div>
            <div class="form-group">
              <label class="form-label">نسبة الدهون %</label>
              <input type="number" step="0.1" id="prog-fat" class="form-control" />
            </div>
            <div class="form-group">
              <label class="form-label">الكتلة العضلية (كجم)</label>
              <input type="number" step="0.1" id="prog-muscle" class="form-control" />
            </div>
            <div class="form-group">
              <label class="form-label">Bench Press (كجم)</label>
              <input type="number" step="0.5" id="prog-bench" class="form-control" />
            </div>
          </div>
          <div class="grid-3">
            <div class="form-group">
              <label class="form-label">Squat (كجم)</label>
              <input type="number" step="0.5" id="prog-squat" class="form-control" />
            </div>
            <div class="form-group">
              <label class="form-label">Deadlift (كجم)</label>
              <input type="number" step="0.5" id="prog-deadlift" class="form-control" />
            </div>
            <div class="form-group">
              <label class="form-label">ملاحظات</label>
              <input type="text" id="prog-notes" class="form-control" placeholder="مثال: قياس InBody شهري" />
            </div>
          </div>
          <button type="submit" class="btn btn-primary">حفظ القياس الجديد</button>
        </form>
      </div>
    `;
  } else if (tab === 'billing') {
    contentHtml = `
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">⚡ تجديد أو ترقية الاشتراك (الدفع المصري)</h3>
        <div class="grid-2">
          ${plans
            .map(
              (p) => `
            <div style="background:var(--bg-elevated);padding:1.15rem;border-radius:14px;display:flex;justify-content:space-between;align-items:center;gap:1rem">
              <div>
                <strong>${p.nameAr}</strong>
                <div style="font-size:0.84rem;color:var(--text-secondary)">${p.durationDays} يوم • ${p.ptSessionsIncluded} جلسات PT</div>
                <div style="font-weight:800;color:var(--accent);margin-top:0.25rem">${formatEgp(p.priceEgp)}</div>
              </div>
              <button class="btn btn-primary btn-sm member-checkout-plan-btn" data-plan-id="${p.id}">اشترك / جدد</button>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="card">
        <h3 style="font-size:1.2rem;font-weight:800;margin-bottom:1rem">🧾 سجل المدفوعات والإيصالات الإلكترونية</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>رقم الإيصال</th>
                <th>الباقة</th>
                <th>المبلغ</th>
                <th>وسيلة الدفع</th>
                <th>الحالة</th>
                <th>التاريخ</th>
                <th>الإيصال</th>
              </tr>
            </thead>
            <tbody>
              ${
                transactions.length
                  ? transactions
                      .map(
                        (tx) => `
                <tr>
                  <td><strong>${tx.receiptNumber}</strong></td>
                  <td>${tx.plan?.nameAr || ''}</td>
                  <td><strong>${formatEgp(tx.amountEgp)}</strong></td>
                  <td>${tx.paymentMethod}</td>
                  <td>
                    <span class="badge ${
                      tx.status === 'PAID'
                        ? 'badge-success'
                        : tx.status === 'PENDING_VERIFICATION'
                        ? 'badge-gold'
                        : 'badge-danger'
                    }">${tx.status}</span>
                  </td>
                  <td>${formatDate(tx.createdAt)}</td>
                  <td>
                    <button class="btn btn-ghost btn-sm view-receipt-btn" data-receipt="${tx.receiptNumber}">عرض الإيصال</button>
                  </td>
                </tr>
              `
                      )
                      .join('')
                  : `<tr><td colspan="7" style="text-align:center;color:var(--text-secondary)">لا توجد معاملات مالية بعد</td></tr>`
              }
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

export function bindMemberDashboardEvents(rerender) {
  bindSidebarEvents();

  document.getElementById('zoom-qr-btn')?.addEventListener('click', () => {
    if (!memberData?.qrCard) return;
    openModal({
      title: 'بطاقة الدخول الرقمية — GMS Pro Gate Pass',
      bodyHtml: `
        <div style="text-align:center;padding:1rem">
          <div style="background:#fff;padding:1.25rem;border-radius:18px;display:inline-block;margin-bottom:1rem">
            <img src="${memberData.qrCard.qrDataUrl}" style="width:260px;height:260px;display:block" />
          </div>
          <div style="font-family:monospace;font-size:1.3rem;font-weight:800">${memberData.qrCard.memberCode}</div>
          <p style="color:var(--text-secondary);font-size:0.9rem;margin-top:0.35rem">وجّه الكود نحو قارئ البوابة الإلكترونية</p>
        </div>
      `
    });
  });

  document.getElementById('refresh-qr-btn')?.addEventListener('click', () => loadMemberDashboard(rerender));

  document.getElementById('toggle-freeze-btn')?.addEventListener('click', async () => {
    try {
      const res = await apiRequest('/api/members/subscription/toggle-freeze', { method: 'POST' });
      showToast(res.message);
      await loadMemberDashboard(rerender);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('goto-upgrade-btn')?.addEventListener('click', () => {
    setState({ activeTab: 'billing' });
  });

  document.querySelectorAll('.member-checkout-plan-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const plan = store.bootstrap?.plans?.find((p) => p.id === btn.getAttribute('data-plan-id'));
      if (plan) {
        openEgyptCheckoutModal(plan, () => loadMemberDashboard(rerender));
      }
    });
  });

  document.querySelectorAll('.view-receipt-btn').forEach((btn) => {
    btn.addEventListener('click', () => openReceiptModal(btn.getAttribute('data-receipt')));
  });

  document.querySelectorAll('.cancel-booking-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/api/classes/bookings/${btn.getAttribute('data-booking-id')}/cancel`, {
          method: 'POST'
        });
        showToast(res.message);
        await loadMemberDashboard(rerender);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.querySelectorAll('.member-book-class-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/api/classes/${btn.getAttribute('data-class-id')}/book`, {
          method: 'POST',
          body: { sessionDate: btn.getAttribute('data-session-date') }
        });
        showToast(res.message);
        await loadMemberDashboard(rerender);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.getElementById('member-progress-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const numOrNull = (id) => {
      const v = document.getElementById(id)?.value;
      return v === '' || v === null || v === undefined ? null : Number(v);
    };
    try {
      const res = await apiRequest('/api/members/progress', {
        method: 'POST',
        body: {
          weightKg: Number(document.getElementById('prog-weight').value),
          bodyFatPct: numOrNull('prog-fat'),
          muscleMassKg: numOrNull('prog-muscle'),
          benchPressKg: numOrNull('prog-bench'),
          squatKg: numOrNull('prog-squat'),
          deadliftKg: numOrNull('prog-deadlift'),
          notes: document.getElementById('prog-notes').value || null
        }
      });
      showToast(res.message);
      await loadMemberDashboard(rerender);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
