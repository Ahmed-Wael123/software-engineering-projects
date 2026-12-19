import { store, setState, getDefaultRouteForRole } from '../utils/state.js';
import { t, formatEgp, dayName } from '../utils/i18n.js';
import { apiRequest } from '../utils/api.js';
import { showToast, renderSkeletonGrid } from '../utils/ui.js';
import { openEgyptCheckoutModal } from './checkoutModal.js';

let selectedCategory = 'ALL';

export function renderLandingPage() {
  const data = store.bootstrap;
  const isAr = store.lang === 'ar';

  if (!data) {
    return `
      <div class="container section">
        ${renderSkeletonGrid(6)}
      </div>
    `;
  }

  const filteredClasses =
    selectedCategory === 'ALL'
      ? data.classes
      : data.classes.filter((c) => c.category === selectedCategory);

  return `
    <!-- HERO -->
    <section class="hero" id="hero">
      <div class="container hero-grid">
        <div>
          <div class="section-eyebrow">⚡ ${t('heroBadge')}</div>
          <h1 class="hero-title">
            ${t('heroTitle1')}<span>${t('heroTitle2')}</span>
          </h1>
          <p class="hero-desc">${t('heroDesc')}</p>

          <div class="hero-cta">
            <button class="btn btn-primary" id="hero-plans-btn">${t('explorePlans')} →</button>
            <button class="btn btn-outline" id="hero-classes-btn">${t('viewSchedule')}</button>
          </div>

          <div class="hero-stats">
            <div class="stat-pill">
              <strong>+${data.stats.activeMembers.toLocaleString()}</strong>
              <span>${t('statMembers')}</span>
            </div>
            <div class="stat-pill">
              <strong>${data.stats.weeklyClasses}</strong>
              <span>${t('statClasses')}</span>
            </div>
            <div class="stat-pill">
              <strong>${data.stats.certifiedCoaches}</strong>
              <span>${t('statCoaches')}</span>
            </div>
            <div class="stat-pill">
              <strong>+${data.stats.equipmentUnits}</strong>
              <span>${t('statEquip')}</span>
            </div>
          </div>
        </div>

        <div class="hero-showcase">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem">
            <span class="badge badge-gold">👑 VIP BLACK ACCESS</span>
            <span style="font-size:0.8rem;color:var(--text-secondary)">CAIRO • ZAYED • MAADI</span>
          </div>
          <h3 style="font-size:1.35rem;font-weight:800;margin-bottom:0.5rem">
            ${isAr ? 'بوابة العضو الذكية + الدفع المصري المتكامل' : 'Smart Member Pass + Egyptian Payments'}
          </h3>
          <p style="font-size:0.9rem;color:var(--text-secondary);margin-bottom:1.35rem">
            ${
              isAr
                ? 'دخول فوري بالـ QR Code، متابعة برامج التضخيم والتغذية، وحجز الكلاسات الجماعية بضغطة واحدة.'
                : 'Instant QR turnstile entry, personalized hypertrophy & macro plans, and 1-tap studio class reservations.'
            }
          </p>

          <div style="background:rgba(7,11,20,0.65);border:1px solid var(--border-subtle);border-radius:14px;padding:1rem;margin-bottom:1.25rem">
            <div style="font-size:0.78rem;color:var(--text-secondary);margin-bottom:0.55rem;font-weight:700">
              ${isAr ? 'وسائل الدفع المعتمدة في مصر:' : 'Supported Egyptian Payment Gateways:'}
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem">
              <span class="badge badge-success">💳 Visa / Mastercard</span>
              <span class="badge badge-success">🇪🇬 ميزة Meeza</span>
              <span class="badge badge-gold">⚡ InstaPay</span>
              <span class="badge badge-info">📱 Vodafone Cash</span>
              <span class="badge badge-info">📲 Etisalat & Orange</span>
              <span class="badge badge-gold">🧾 Fawry فوري</span>
            </div>
          </div>

          <button class="btn btn-gold" style="width:100%" id="hero-quick-demo-btn">
            ${
              store.user
                ? isAr
                  ? 'الانتقال إلى لوحة التحكم الخاصة بك ←'
                  : 'Open Your Active Dashboard →'
                : isAr
                ? 'جرّب المنصة الآن (دخول فوري) ⚡'
                : 'Launch Interactive Demo Portal ⚡'
            }
          </button>
        </div>
      </div>
    </section>

    <!-- INTERACTIVE CLASS SCHEDULE -->
    <section class="section" id="classes-section">
      <div class="container">
        <div class="section-header">
          <div class="section-eyebrow">🔥 STUDIO & ARENA SCHEDULE</div>
          <h2 class="section-title">${isAr ? 'جدول الكلاسات التدريبية التفاعلي' : 'Interactive Weekly Class Schedule'}</h2>
          <p class="section-subtitle">
            ${
              isAr
                ? 'اختر نوع التمرين واحجز مقعدك فوراً مع نظام إدارة السعة وقائمة الانتظار الذكية.'
                : 'Filter by discipline and reserve your spot instantly with live capacity tracking and automated waitlists.'
            }
          </p>
        </div>

        <div class="pill-bar" style="justify-content:center" id="class-category-filters">
          ${['ALL', 'HIIT', 'STRENGTH', 'BOXING', 'CROSSFIT', 'YOGA', 'SPIN']
            .map(
              (cat) => `
            <button class="filter-pill ${selectedCategory === cat ? 'active' : ''}" data-cat="${cat}">
              ${cat === 'ALL' ? (isAr ? 'جميع الكلاسات' : 'All Classes') : cat}
            </button>
          `
            )
            .join('')}
        </div>

        <div class="grid-3">
          ${filteredClasses
            .map((cls) => {
              const isFull = cls.spotsRemaining <= 0;
              return `
              <div class="card card-hover" style="display:flex;flex-direction:column;justify-content:space-between">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem">
                    <span class="badge badge-info">${cls.category}</span>
                    <span class="badge ${isFull ? 'badge-danger' : 'badge-success'}">
                      ${
                        isFull
                          ? isAr
                            ? `مكتمل (انتظار: ${cls.waitlistCount})`
                            : `Full (Waitlist: ${cls.waitlistCount})`
                          : isAr
                          ? `متبقي ${cls.spotsRemaining} من ${cls.capacity}`
                          : `${cls.spotsRemaining}/${cls.capacity} Spots Left`
                      }
                    </span>
                  </div>

                  <h3 style="font-size:1.15rem;font-weight:800;margin-bottom:0.4rem">
                    ${isAr ? cls.titleAr : cls.titleEn}
                  </h3>
                  <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:1rem">
                    ${isAr ? cls.descriptionAr : cls.descriptionEn}
                  </p>
                </div>

                <div>
                  <div style="background:var(--bg-elevated);padding:0.75rem;border-radius:10px;font-size:0.83rem;margin-bottom:1rem;display:grid;grid-template-columns:1fr 1fr;gap:0.4rem">
                    <div>📅 <strong>${dayName(cls.dayOfWeek)}</strong> (${cls.nextSessionDate})</div>
                    <div>⏰ <strong>${cls.startTime} - ${cls.endTime}</strong></div>
                    <div>🏋️ ${cls.trainer?.fullName || ''}</div>
                    <div>🔥 ${cls.caloriesBurn} kcal • ${cls.room}</div>
                  </div>

                  <button class="btn ${isFull ? 'btn-gold' : 'btn-primary'} book-class-btn" style="width:100%" data-class-id="${cls.id}" data-session-date="${cls.nextSessionDate}">
                    ${isFull ? t('joinWaitlist') : t('bookSeat')}
                  </button>
                </div>
              </div>
            `;
            })
            .join('')}
        </div>
      </div>
    </section>

    <!-- MEMBERSHIP PRICING TIERS (EGP) -->
    <section class="section" id="plans-section">
      <div class="container">
        <div class="section-header">
          <div class="section-eyebrow">💎 TRANSPARENT EGP MEMBERSHIPS</div>
          <h2 class="section-title">${isAr ? 'باقات العضوية والتدريب الشخصي' : 'Membership Tiers & PT Packages'}</h2>
          <p class="section-subtitle">
            ${
              isAr
                ? 'ادفع بسهولة عبر بطاقة ميزة، Visa/Mastercard، فودافون كاش، إنستاباي أو فوري مع تفعيل فوري.'
                : 'Seamless checkout via Meeza, Visa/Mastercard, Vodafone Cash, InstaPay, or Fawry with instant activation.'
            }
          </p>
        </div>

        <div class="grid-4">
          ${data.plans
            .map(
              (plan) => `
            <div class="card card-hover pricing-card ${plan.isVip ? 'vip' : ''}">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.65rem">
                  <span class="badge ${plan.isVip ? 'badge-gold' : 'badge-success'}">
                    ${(isAr ? plan.badgeTextAr : plan.badgeTextEn) || plan.code}
                  </span>
                  <span style="font-size:0.8rem;color:var(--text-secondary)">${plan.durationDays} ${t('days')}</span>
                </div>

                <h3 style="font-size:1.2rem;font-weight:800">${isAr ? plan.nameAr : plan.nameEn}</h3>
                <div class="price-tag">
                  ${formatEgp(plan.priceEgp)}
                  <small>/ ${plan.durationDays} ${t('days')}</small>
                </div>
                <p style="font-size:0.86rem;color:var(--text-secondary)">
                  ${isAr ? plan.descriptionAr : plan.descriptionEn}
                </p>

                <ul class="feature-list">
                  ${plan.features.map((f) => `<li>${f}</li>`).join('')}
                </ul>
              </div>

              <button class="btn ${plan.isVip ? 'btn-gold' : 'btn-primary'} select-plan-btn" style="width:100%" data-plan-id="${plan.id}">
                ${t('selectPlan')}
              </button>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </section>

    <!-- TRAINER PROFILES -->
    <section class="section" id="coaches-section">
      <div class="container">
        <div class="section-header">
          <div class="section-eyebrow">🏆 WORLD-CLASS COACHING</div>
          <h2 class="section-title">${isAr ? 'نخبة المدربين المعتمدين دولياً' : 'Internationally Certified Master Coaches'}</h2>
        </div>

        <div class="grid-3">
          ${data.trainers
            .map(
              (tr) => `
            <div class="card card-hover">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.85rem">
                <div style="width:52px;height:52px;border-radius:14px;background:var(--accent-glow);color:var(--accent);display:grid;place-items:center;font-weight:800;font-size:1.2rem">
                  ${tr.fullName.slice(0, 2)}
                </div>
                <span class="badge badge-gold">⭐ ${tr.rating || 4.9} • ${tr.experienceYears}+ yrs</span>
              </div>
              <h3 style="font-size:1.15rem;font-weight:800;margin-bottom:0.25rem">${tr.fullName}</h3>
              <div style="color:var(--accent);font-size:0.84rem;font-weight:700;margin-bottom:0.65rem">${tr.specialization || ''}</div>
              <p style="font-size:0.88rem;color:var(--text-secondary);margin-bottom:0.85rem">${tr.bio || ''}</p>
              <div style="font-size:0.78rem;color:var(--text-muted);background:var(--bg-elevated);padding:0.55rem 0.75rem;border-radius:8px">
                🎓 ${tr.certifications || 'ISSA / NASM Certified'}
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </section>

    <!-- TRANSFORMATION GALLERY -->
    <section class="section" id="transformations-section">
      <div class="container">
        <div class="section-header">
          <div class="section-eyebrow">📈 REAL MEMBER RESULTS</div>
          <h2 class="section-title">${isAr ? 'قصص نجاح وتحولات أعضائنا' : 'Verified Member Transformations'}</h2>
        </div>

        <div class="grid-3">
          ${data.transformations
            .map(
              (tr) => `
            <div class="card card-hover">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.75rem">
                <strong>${isAr ? tr.memberName : tr.memberNameEn}</strong>
                <span class="badge badge-success">${isAr ? tr.duration : tr.durationEn}</span>
              </div>
              <h4 style="color:var(--gold);font-weight:800;margin-bottom:0.85rem">
                ${isAr ? tr.headlineAr : tr.headlineEn}
              </h4>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;margin-bottom:0.95rem">
                <div style="background:var(--danger-soft);padding:0.6rem;border-radius:8px;font-size:0.8rem">
                  <div style="color:var(--danger);font-weight:700">BEFORE</div>
                  <div>${tr.beforeStats}</div>
                </div>
                <div style="background:var(--accent-glow);padding:0.6rem;border-radius:8px;font-size:0.8rem">
                  <div style="color:var(--accent);font-weight:700">AFTER</div>
                  <div>${tr.afterStats}</div>
                </div>
              </div>
              <p style="font-size:0.86rem;color:var(--text-secondary);font-style:italic;margin-bottom:0.6rem">
                "${isAr ? tr.quoteAr : tr.quoteEn}"
              </p>
              <div style="font-size:0.78rem;color:var(--text-muted)">Coach: ${tr.coachName}</div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </section>

    <!-- INTERACTIVE BMI, TDEE & MACRO CALCULATOR -->
    <section class="section" id="calc-section">
      <div class="container">
        <div class="section-header">
          <div class="section-eyebrow">🧬 PRECISION FITNESS LAB</div>
          <h2 class="section-title">${isAr ? 'حاسبة مؤشر الكتلة والسعرات والماكروز' : 'Interactive BMI, TDEE & Macro Calculator'}</h2>
        </div>

        <div class="card" style="max-width:920px;margin:0 auto">
          <div class="grid-2" style="align-items:center">
            <form id="bmi-macro-form">
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">${isAr ? 'النوع' : 'Gender'}</label>
                  <select id="calc-gender" class="form-control">
                    <option value="MALE">${isAr ? 'ذكر' : 'Male'}</option>
                    <option value="FEMALE">${isAr ? 'أنثى' : 'Female'}</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">${isAr ? 'العمر (سنة)' : 'Age (Years)'}</label>
                  <input type="number" id="calc-age" class="form-control" value="28" min="14" max="90" required />
                </div>
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">${isAr ? 'الوزن (كجم)' : 'Weight (kg)'}</label>
                  <input type="number" id="calc-weight" class="form-control" value="82" min="35" max="250" step="0.5" required />
                </div>
                <div class="form-group">
                  <label class="form-label">${isAr ? 'الطول (سم)' : 'Height (cm)'}</label>
                  <input type="number" id="calc-height" class="form-control" value="178" min="120" max="230" required />
                </div>
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">${isAr ? 'مستوى النشاط' : 'Activity Level'}</label>
                  <select id="calc-activity" class="form-control">
                    <option value="1.2">${isAr ? 'خامل (عمل مكتبي)' : 'Sedentary'}</option>
                    <option value="1.375">${isAr ? 'خفيف (1-3 أيام/أسبوع)' : 'Light (1-3 days)'}</option>
                    <option value="1.55" selected>${isAr ? 'متوسط (3-5 أيام/أسبوع)' : 'Moderate (3-5 days)'}</option>
                    <option value="1.725">${isAr ? 'عالي (6-7 أيام/أسبوع)' : 'Very Active (6-7 days)'}</option>
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">${isAr ? 'الهدف' : 'Goal'}</label>
                  <select id="calc-goal" class="form-control">
                    <option value="CUT">${isAr ? 'تنشيف وخسارة دهون (-450 kcal)' : 'Fat Loss (-450 kcal)'}</option>
                    <option value="MAINTAIN">${isAr ? 'ثبات ولياقة عامة' : 'Maintenance'}</option>
                    <option value="BULK" selected>${isAr ? 'تضخيم وبناء عضلات (+350 kcal)' : 'Lean Bulk (+350 kcal)'}</option>
                  </select>
                </div>
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%">
                ${isAr ? 'احسب احتياجي اليومي الآن' : 'Calculate My Daily Targets'}
              </button>
            </form>

            <div id="calc-result-box" style="background:var(--bg-elevated);padding:1.5rem;border-radius:16px;border:1px solid var(--border-strong)">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1rem">
                <div>
                  <span style="font-size:0.82rem;color:var(--text-secondary)">مؤشر كتلة الجسم BMI</span>
                  <div style="font-size:2rem;font-weight:800;color:var(--accent)" id="res-bmi">25.9</div>
                </div>
                <span class="badge badge-gold" id="res-bmi-cat">Athletic / Fit</span>
              </div>

              <div style="background:var(--bg-card-solid);padding:1rem;border-radius:12px;margin-bottom:1rem">
                <div style="font-size:0.82rem;color:var(--text-secondary)">السعرات المستهدفة يومياً</div>
                <div style="font-size:1.75rem;font-weight:800;color:var(--gold)" id="res-calories">3,115 kcal</div>
              </div>

              <div class="grid-3" style="gap:0.65rem;text-align:center">
                <div style="background:var(--bg-card-solid);padding:0.75rem;border-radius:10px">
                  <div style="font-size:0.76rem;color:var(--text-secondary)">البروتين</div>
                  <strong style="color:var(--accent)" id="res-protein">180g</strong>
                </div>
                <div style="background:var(--bg-card-solid);padding:0.75rem;border-radius:10px">
                  <div style="font-size:0.76rem;color:var(--text-secondary)">الكربوهيدرات</div>
                  <strong style="color:var(--info)" id="res-carbs">410g</strong>
                </div>
                <div style="background:var(--bg-card-solid);padding:0.75rem;border-radius:10px">
                  <div style="font-size:0.76rem;color:var(--text-secondary)">الدهون الصحية</div>
                  <strong style="color:var(--gold)" id="res-fats">84g</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- LOCATIONS & CONTACT -->
    <section class="section" id="contact-section">
      <div class="container">
        <div class="section-header">
          <div class="section-eyebrow">📍 CAIRO & GIZA CLUBS</div>
          <h2 class="section-title">${isAr ? 'فروعنا وتواصل معنا' : 'Our Flagship Locations & Contact'}</h2>
        </div>

        <div class="grid-3" style="margin-bottom:2.5rem">
          ${data.branches
            .map(
              (b) => `
            <div class="card card-hover">
              <span class="badge badge-success" style="margin-bottom:0.65rem">🕒 ${b.hours}</span>
              <h3 style="font-size:1.1rem;font-weight:800;margin-bottom:0.45rem">${isAr ? b.nameAr : b.nameEn}</h3>
              <p style="font-size:0.86rem;color:var(--text-secondary);margin-bottom:0.75rem">📍 ${isAr ? b.addressAr : b.addressEn}</p>
              <div style="font-size:0.85rem;font-weight:700;color:var(--accent);margin-bottom:0.75rem">📞 ${b.phone}</div>
              <div style="display:flex;flex-wrap:wrap;gap:0.35rem">
                ${b.facilities.map((fac) => `<span class="badge badge-info">${fac}</span>`).join('')}
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="card" style="max-width:760px;margin:0 auto">
          <h3 style="font-size:1.25rem;font-weight:800;margin-bottom:1rem">
            ${isAr ? 'احجز جولة مجانية بالفرع أو أرسل استفسارك' : 'Book a Free Club Tour or Send an Inquiry'}
          </h3>
          <form id="public-contact-form">
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">${isAr ? 'الاسم الكامل' : 'Full Name'}</label>
                <input type="text" id="contact-name" class="form-control" required />
              </div>
              <div class="form-group">
                <label class="form-label">${isAr ? 'رقم الهاتف' : 'Phone Number'}</label>
                <input type="tel" id="contact-phone" class="form-control" placeholder="010XXXXXXXX" required />
              </div>
            </div>
            <div class="grid-2">
              <div class="form-group">
                <label class="form-label">${isAr ? 'البريد الإلكتروني' : 'Email'}</label>
                <input type="email" id="contact-email" class="form-control" required />
              </div>
              <div class="form-group">
                <label class="form-label">${isAr ? 'الفرع المفضل' : 'Preferred Branch'}</label>
                <select id="contact-branch" class="form-control">
                  <option value="New Cairo - Fifth Settlement">التجمع الخامس (New Cairo)</option>
                  <option value="Sheikh Zayed - Arkan">الشيخ زايد (Sheikh Zayed)</option>
                  <option value="Maadi - Degla">المعادي (Maadi)</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">${isAr ? 'الموضوع' : 'Subject'}</label>
              <input type="text" id="contact-subject" class="form-control" placeholder="حجز جولة مجانية / استفسار اشتراكات" required />
            </div>
            <div class="form-group">
              <label class="form-label">${isAr ? 'الرسالة' : 'Message'}</label>
              <textarea id="contact-message" class="form-control" rows="3" required></textarea>
            </div>
            <button type="submit" class="btn btn-primary" style="width:100%">
              ${isAr ? 'إرسال الرسالة الآن' : 'Send Inquiry'}
            </button>
          </form>
        </div>
      </div>
    </section>

    <footer class="footer">
      <div class="container" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem">
        <div>
          <strong style="font-size:1.1rem">GMS PRO FITNESS EGYPT</strong>
          <div style="font-size:0.84rem;color:var(--text-secondary)">
            © ${new Date().getFullYear()} GMS Pro Fitness & Wellness LLC. All rights reserved.
          </div>
        </div>
        <div style="font-size:0.84rem;color:var(--text-secondary)">
          Hotline: <strong style="color:var(--accent)">19842</strong> • InstaPay: <strong>gmspro.club@instapay</strong>
        </div>
      </div>
    </footer>
  `;
}

export function bindLandingEvents(rerender, reloadBootstrap) {
  document.getElementById('hero-plans-btn')?.addEventListener('click', () => {
    document.getElementById('plans-section')?.scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('hero-classes-btn')?.addEventListener('click', () => {
    document.getElementById('classes-section')?.scrollIntoView({ behavior: 'smooth' });
  });
  document.getElementById('hero-quick-demo-btn')?.addEventListener('click', () => {
    if (store.user) {
      setState({ route: getDefaultRouteForRole(store.user.role), activeTab: 'overview' });
    } else {
      setState({ route: 'auth', activeTab: 'login' });
    }
  });

  document.querySelectorAll('#class-category-filters .filter-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedCategory = btn.getAttribute('data-cat');
      rerender();
    });
  });

  document.querySelectorAll('.book-class-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!store.token) {
        showToast('يرجى تسجيل الدخول أولاً لحجز الكلاس.', 'error');
        setState({ route: 'auth', activeTab: 'login' });
        return;
      }
      const classId = btn.getAttribute('data-class-id');
      const sessionDate = btn.getAttribute('data-session-date');
      btn.disabled = true;
      try {
        const res = await apiRequest(`/api/classes/${classId}/book`, {
          method: 'POST',
          body: { sessionDate }
        });
        showToast(res.message);
        if (typeof reloadBootstrap === 'function') await reloadBootstrap();
      } catch (err) {
        showToast(err.message, 'error');
        btn.disabled = false;
      }
    });
  });

  document.querySelectorAll('.select-plan-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const planId = btn.getAttribute('data-plan-id');
      const plan = store.bootstrap?.plans?.find((p) => p.id === planId);
      if (plan) {
        openEgyptCheckoutModal(plan, async () => {
          if (typeof reloadBootstrap === 'function') await reloadBootstrap();
        });
      }
    });
  });

  // BMI & Macro Calculator
  document.getElementById('bmi-macro-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const gender = document.getElementById('calc-gender').value;
    const age = Number(document.getElementById('calc-age').value);
    const weight = Number(document.getElementById('calc-weight').value);
    const height = Number(document.getElementById('calc-height').value);
    const activity = Number(document.getElementById('calc-activity').value);
    const goal = document.getElementById('calc-goal').value;

    const hMeters = height / 100;
    const bmi = weight / (hMeters * hMeters);
    let bmiCat = 'Normal / Fit';
    if (bmi < 18.5) bmiCat = 'Underweight';
    else if (bmi >= 25 && bmi < 30) bmiCat = 'Overweight / Muscular';
    else if (bmi >= 30) bmiCat = 'High BMI';

    const bmr =
      gender === 'MALE'
        ? 10 * weight + 6.25 * height - 5 * age + 5
        : 10 * weight + 6.25 * height - 5 * age - 161;

    let tdee = Math.round(bmr * activity);
    if (goal === 'CUT') tdee = Math.max(1200, tdee - 450);
    if (goal === 'BULK') tdee += 350;

    const protein = Math.round(weight * 2.1);
    const fats = Math.round((tdee * 0.25) / 9);
    const carbs = Math.max(40, Math.round((tdee - protein * 4 - fats * 9) / 4));

    document.getElementById('res-bmi').textContent = bmi.toFixed(1);
    document.getElementById('res-bmi-cat').textContent = bmiCat;
    document.getElementById('res-calories').textContent = `${tdee.toLocaleString()} kcal`;
    document.getElementById('res-protein').textContent = `${protein}g`;
    document.getElementById('res-carbs').textContent = `${carbs}g`;
    document.getElementById('res-fats').textContent = `${fats}g`;
  });

  // Contact Inquiry Form
  document.getElementById('public-contact-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/api/public/contact', {
        method: 'POST',
        body: {
          fullName: document.getElementById('contact-name').value,
          phone: document.getElementById('contact-phone').value,
          email: document.getElementById('contact-email').value,
          branch: document.getElementById('contact-branch').value,
          subject: document.getElementById('contact-subject').value,
          message: document.getElementById('contact-message').value
        }
      });
      showToast(res.message);
      e.target.reset();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
