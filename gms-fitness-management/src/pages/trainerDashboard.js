import { store, setState } from '../utils/state.js';
import { apiRequest } from '../utils/api.js';
import { dayName } from '../utils/i18n.js';
import { showToast, renderSkeletonGrid } from '../utils/ui.js';
import { renderSidebar, bindSidebarEvents } from '../components/sidebar.js';

let trainerData = null;

export async function loadTrainerDashboard(rerender) {
  try {
    trainerData = await apiRequest('/api/trainers/dashboard');
    if (typeof rerender === 'function') rerender();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

export function renderTrainerDashboard() {
  const tab = store.activeTab || 'overview';
  const sidebarItems = [
    { id: 'overview', icon: '👥', label: 'المتدربون التابعون لي', badge: trainerData?.clients?.length || 0 },
    { id: 'workout-builder', icon: '🏋️', label: 'مصمم جداول التمارين' },
    { id: 'meal-builder', icon: '🥗', label: 'مصمم الأنظمة الغذائية' },
    { id: 'schedule', icon: '📅', label: 'حصصي وكشف الحضور', badge: trainerData?.classes?.length || 0 }
  ];

  if (!trainerData) {
    return `
      <div class="container portal-layout">
        ${renderSidebar(sidebarItems)}
        <div>${renderSkeletonGrid(3)}</div>
      </div>
    `;
  }

  const { clients, allMembers, classes, recentWorkouts, recentMeals } = trainerData;
  let contentHtml = '';

  if (tab === 'overview') {
    contentHtml = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem;flex-wrap:wrap;gap:0.75rem">
          <div>
            <h3 style="font-size:1.25rem;font-weight:800">👥 قائمة المتدربين تحت إشرافك</h3>
            <p style="font-size:0.86rem;color:var(--text-secondary)">متابعة قياسات الأعضاء وتعيين البرامج التدريبية والغذائية</p>
          </div>
          <div style="display:flex;gap:0.6rem">
            <button class="btn btn-primary btn-sm" id="tr-goto-workout">+ جدول تمارين جديد</button>
            <button class="btn btn-gold btn-sm" id="tr-goto-meal">+ خطة غذائية جديدة</button>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>الكود</th>
                <th>اسم المتدرب</th>
                <th>الباقة الحالية</th>
                <th>آخر وزن / دهون</th>
                <th>برنامج التمارين</th>
                <th>الخطة الغذائية</th>
              </tr>
            </thead>
            <tbody>
              ${
                clients.length
                  ? clients
                      .map((c) => {
                        const sub = c.subscriptions?.[0];
                        const prog = c.progressLogs?.[0];
                        return `
                    <tr>
                      <td><strong>${c.memberCode}</strong></td>
                      <td>
                        <strong>${c.fullName}</strong>
                        <div style="font-size:0.78rem;color:var(--text-secondary)">${c.phone || c.email}</div>
                      </td>
                      <td>${sub ? `${sub.plan.nameAr} (${sub.status})` : '—'}</td>
                      <td>${prog ? `${prog.weightKg} kg • ${prog.bodyFatPct ?? '—'}%` : 'لم يسجل بعد'}</td>
                      <td>${c.memberWorkouts?.[0]?.title || '<span style="color:var(--text-muted)">غير معين</span>'}</td>
                      <td>${c.memberMeals?.[0]?.title || '<span style="color:var(--text-muted)">غير معين</span>'}</td>
                    </tr>
                  `;
                      })
                      .join('')
                  : `<tr><td colspan="6" style="text-align:center;color:var(--text-secondary)">لا يوجد متدربون مسجلون حالياً</td></tr>`
              }
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'workout-builder') {
    contentHtml = `
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:1rem">🏋️ تصميم وتعيين برنامج تدريبي مخصص</h3>
        <form id="trainer-workout-form">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">اختر العضو المستهدف *</label>
              <select id="wp-member-id" class="form-control" required>
                ${allMembers.map((m) => `<option value="${m.id}">${m.fullName} (${m.memberCode})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">المدة (بالأسابيع)</label>
              <input type="number" id="wp-weeks" class="form-control" value="6" min="1" max="52" required />
            </div>
          </div>

          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">عنوان البرنامج التدريبي *</label>
              <input type="text" id="wp-title" class="form-control" placeholder="مثال: برنامج التضخيم المتقدم Upper / Lower" required />
            </div>
            <div class="form-group">
              <label class="form-label">الهدف الأساسي *</label>
              <input type="text" id="wp-goal" class="form-control" placeholder="زيادة القوة والكتلة العضلية الصافية" required />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">ملاحظات وتوجيهات الكوتش</label>
            <input type="text" id="wp-notes" class="form-control" placeholder="الالتزام بالإحماء 10 دقائق قبل كل حصة" />
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin:1rem 0 0.75rem">
            <strong>قائمة التمارين في الجدول:</strong>
            <button type="button" class="btn btn-outline btn-sm" id="add-exercise-row-btn">+ إضافة تمرين</button>
          </div>

          <div id="workout-exercises-container" style="display:flex;flex-direction:column;gap:0.65rem;margin-bottom:1.25rem">
            <div class="exercise-row" style="display:grid;grid-template-columns:1.1fr 1.6fr 0.7fr 0.8fr 0.7fr auto;gap:0.5rem;align-items:center">
              <input type="text" class="form-control ex-day" value="اليوم 1 - صدر وأكتاف" placeholder="اليوم" required />
              <input type="text" class="form-control ex-name" value="Incline Dumbbell Press" placeholder="اسم التمرين" required />
              <input type="number" class="form-control ex-sets" value="4" min="1" max="15" placeholder="Sets" required />
              <input type="text" class="form-control ex-reps" value="10-12" placeholder="Reps" required />
              <input type="number" class="form-control ex-rest" value="75" min="15" max="300" placeholder="راحة (ث)" required />
              <button type="button" class="btn btn-danger btn-sm remove-row-btn">✕</button>
            </div>
          </div>

          <button type="submit" class="btn btn-primary">💾 حفظ وإرسال الجدول للعضو</button>
        </form>
      </div>

      <div class="card">
        <h4 style="font-size:1.05rem;font-weight:800;margin-bottom:0.85rem">أحدث الجداول التدريبية المنشأة</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>العضو</th><th>البرنامج</th><th>الهدف</th><th>المدة</th></tr></thead>
            <tbody>
              ${recentWorkouts
                .map(
                  (w) => `
                <tr>
                  <td>${w.member?.fullName} (${w.member?.memberCode})</td>
                  <td><strong>${w.title}</strong></td>
                  <td>${w.goal}</td>
                  <td>${w.durationWeeks} أسابيع</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'meal-builder') {
    contentHtml = `
      <div class="card" style="margin-bottom:1.5rem">
        <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:1rem">🥗 تصميم خطة تغذية وماكروز للعضو</h3>
        <form id="trainer-meal-form">
          <div class="grid-2">
            <div class="form-group">
              <label class="form-label">اختر العضو *</label>
              <select id="mp-member-id" class="form-control" required>
                ${allMembers.map((m) => `<option value="${m.id}">${m.fullName} (${m.memberCode})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">عنوان الخطة الغذائية *</label>
              <input type="text" id="mp-title" class="form-control" placeholder="خطة تنشيف عالية البروتين (2100 سعرة)" required />
            </div>
          </div>

          <div class="grid-4">
            <div class="form-group">
              <label class="form-label">السعرات اليومية</label>
              <input type="number" id="mp-calories" class="form-control" value="2200" required />
            </div>
            <div class="form-group">
              <label class="form-label">البروتين (جم)</label>
              <input type="number" id="mp-protein" class="form-control" value="180" required />
            </div>
            <div class="form-group">
              <label class="form-label">الكربوهيدرات (جم)</label>
              <input type="number" id="mp-carbs" class="form-control" value="210" required />
            </div>
            <div class="form-group">
              <label class="form-label">الدهون (جم)</label>
              <input type="number" id="mp-fats" class="form-control" value="65" required />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">ملاحظات المكملات والترطيب</label>
            <input type="text" id="mp-notes" class="form-control" value="شرب 3 لتر ماء يومياً + أوميجا 3 مع الغداء" />
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin:1rem 0 0.75rem">
            <strong>الوجبات اليومية:</strong>
            <button type="button" class="btn btn-outline btn-sm" id="add-meal-row-btn">+ إضافة وجبة</button>
          </div>

          <div id="meal-rows-container" style="display:flex;flex-direction:column;gap:0.65rem;margin-bottom:1.25rem">
            <div class="meal-row" style="display:grid;grid-template-columns:0.8fr 1fr 2.2fr 0.7fr 0.7fr auto;gap:0.5rem;align-items:center">
              <input type="text" class="form-control ml-time" value="09:00 ص" placeholder="الوقت" required />
              <input type="text" class="form-control ml-name" value="الإفطار" placeholder="اسم الوجبة" required />
              <input type="text" class="form-control ml-items" value="4 بياض بيض + 2 بيضة كاملة + 70 جم شوفان" placeholder="المكونات" required />
              <input type="number" class="form-control ml-cal" value="520" placeholder="سعرات" required />
              <input type="number" class="form-control ml-pro" value="40" placeholder="بروتين" required />
              <button type="button" class="btn btn-danger btn-sm remove-row-btn">✕</button>
            </div>
          </div>

          <button type="submit" class="btn btn-primary">💾 حفظ وتعيين الخطة الغذائية</button>
        </form>
      </div>

      <div class="card">
        <h4 style="font-size:1.05rem;font-weight:800;margin-bottom:0.85rem">أحدث الخطط الغذائية</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>العضو</th><th>الخطة</th><th>السعرات</th><th>الماكروز (P/C/F)</th></tr></thead>
            <tbody>
              ${recentMeals
                .map(
                  (m) => `
                <tr>
                  <td>${m.member?.fullName} (${m.member?.memberCode})</td>
                  <td><strong>${m.title}</strong></td>
                  <td>${m.dailyCalories} kcal</td>
                  <td>${m.proteinGrams}g / ${m.carbsGrams}g / ${m.fatsGrams}g</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  } else if (tab === 'schedule') {
    contentHtml = `
      <div class="card">
        <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:1rem">📅 الكلاسات التدريبية وكشف حضور المتدربين</h3>
        ${classes
          .map(
            (cls) => `
          <div style="background:var(--bg-elevated);padding:1.2rem;border-radius:14px;margin-bottom:1.15rem">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.85rem">
              <div>
                <strong style="font-size:1.08rem">${cls.titleAr}</strong>
                <div style="font-size:0.84rem;color:var(--text-secondary)">
                  ${dayName(cls.dayOfWeek)} • ${cls.startTime} - ${cls.endTime} • ${cls.room}
                </div>
              </div>
              <span class="badge badge-info">المسجلون: ${cls.bookings.length} / ${cls.capacity}</span>
            </div>

            ${
              cls.bookings.length
                ? `
              <div class="table-wrap">
                <table>
                  <thead><tr><th>الكود</th><th>الاسم</th><th>الهاتف</th><th>التاريخ</th><th>الحالة</th><th>تسجيل الحضور</th></tr></thead>
                  <tbody>
                    ${cls.bookings
                      .map(
                        (b) => `
                      <tr>
                        <td>${b.user?.memberCode}</td>
                        <td><strong>${b.user?.fullName}</strong></td>
                        <td>${b.user?.phone || '—'}</td>
                        <td>${b.sessionDate}</td>
                        <td><span class="badge ${b.status === 'ATTENDED' ? 'badge-success' : 'badge-gold'}">${b.status}</span></td>
                        <td>
                          <button class="btn btn-primary btn-sm mark-attended-btn" data-booking-id="${b.id}" data-status="ATTENDED">✓ حضر</button>
                        </td>
                      </tr>
                    `
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
                : `<p style="font-size:0.85rem;color:var(--text-secondary)">لا يوجد متدربون محجوزون في هذه الحصة بعد.</p>`
            }
          </div>
        `
          )
          .join('')}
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

export function bindTrainerDashboardEvents(rerender) {
  bindSidebarEvents();

  document.getElementById('tr-goto-workout')?.addEventListener('click', () => setState({ activeTab: 'workout-builder' }));
  document.getElementById('tr-goto-meal')?.addEventListener('click', () => setState({ activeTab: 'meal-builder' }));

  document.addEventListener('click', (e) => {
    if (e.target?.classList?.contains('remove-row-btn')) {
      const row = e.target.closest('.exercise-row, .meal-row');
      if (row && row.parentElement.children.length > 1) {
        row.remove();
      }
    }
  });

  document.getElementById('add-exercise-row-btn')?.addEventListener('click', () => {
    const container = document.getElementById('workout-exercises-container');
    if (!container) return;
    const div = document.createElement('div');
    div.className = 'exercise-row';
    div.style.cssText = 'display:grid;grid-template-columns:1.1fr 1.6fr 0.7fr 0.8fr 0.7fr auto;gap:0.5rem;align-items:center';
    div.innerHTML = `
      <input type="text" class="form-control ex-day" value="اليوم 2 - ظهر وبايسبس" required />
      <input type="text" class="form-control ex-name" placeholder="اسم التمرين" required />
      <input type="number" class="form-control ex-sets" value="4" min="1" max="15" required />
      <input type="text" class="form-control ex-reps" value="10" required />
      <input type="number" class="form-control ex-rest" value="60" min="15" max="300" required />
      <button type="button" class="btn btn-danger btn-sm remove-row-btn">✕</button>
    `;
    container.appendChild(div);
  });

  document.getElementById('trainer-workout-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const exercises = Array.from(document.querySelectorAll('#workout-exercises-container .exercise-row')).map((row) => ({
      day: row.querySelector('.ex-day').value,
      name: row.querySelector('.ex-name').value,
      sets: Number(row.querySelector('.ex-sets').value),
      reps: row.querySelector('.ex-reps').value,
      restSec: Number(row.querySelector('.ex-rest').value),
      notes: ''
    }));

    try {
      const res = await apiRequest('/api/trainers/workout-plans', {
        method: 'POST',
        body: {
          memberId: document.getElementById('wp-member-id').value,
          title: document.getElementById('wp-title').value,
          goal: document.getElementById('wp-goal').value,
          durationWeeks: Number(document.getElementById('wp-weeks').value),
          notes: document.getElementById('wp-notes').value || null,
          exercises
        }
      });
      showToast(res.message);
      await loadTrainerDashboard(rerender);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('add-meal-row-btn')?.addEventListener('click', () => {
    const container = document.getElementById('meal-rows-container');
    if (!container) return;
    const div = document.createElement('div');
    div.className = 'meal-row';
    div.style.cssText = 'display:grid;grid-template-columns:0.8fr 1fr 2.2fr 0.7fr 0.7fr auto;gap:0.5rem;align-items:center';
    div.innerHTML = `
      <input type="text" class="form-control ml-time" value="02:30 م" required />
      <input type="text" class="form-control ml-name" value="الغداء" required />
      <input type="text" class="form-control ml-items" placeholder="مكونات الوجبة" required />
      <input type="number" class="form-control ml-cal" value="650" required />
      <input type="number" class="form-control ml-pro" value="55" required />
      <button type="button" class="btn btn-danger btn-sm remove-row-btn">✕</button>
    `;
    container.appendChild(div);
  });

  document.getElementById('trainer-meal-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const meals = Array.from(document.querySelectorAll('#meal-rows-container .meal-row')).map((row) => ({
      time: row.querySelector('.ml-time').value,
      mealName: row.querySelector('.ml-name').value,
      items: row.querySelector('.ml-items').value,
      calories: Number(row.querySelector('.ml-cal').value),
      protein: Number(row.querySelector('.ml-pro').value)
    }));

    try {
      const res = await apiRequest('/api/trainers/meal-plans', {
        method: 'POST',
        body: {
          memberId: document.getElementById('mp-member-id').value,
          title: document.getElementById('mp-title').value,
          dailyCalories: Number(document.getElementById('mp-calories').value),
          proteinGrams: Number(document.getElementById('mp-protein').value),
          carbsGrams: Number(document.getElementById('mp-carbs').value),
          fatsGrams: Number(document.getElementById('mp-fats').value),
          notes: document.getElementById('mp-notes').value || null,
          meals
        }
      });
      showToast(res.message);
      await loadTrainerDashboard(rerender);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.querySelectorAll('.mark-attended-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        const res = await apiRequest(`/api/trainers/bookings/${btn.getAttribute('data-booking-id')}/attendance`, {
          method: 'PATCH',
          body: { status: btn.getAttribute('data-status') }
        });
        showToast(res.message);
        await loadTrainerDashboard(rerender);
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}
