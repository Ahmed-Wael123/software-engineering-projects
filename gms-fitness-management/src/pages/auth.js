import { store, setState, getDefaultRouteForRole } from '../utils/state.js';
import { apiRequest } from '../utils/api.js';
import { showToast } from '../utils/ui.js';

export function renderAuthPage() {
  const mode = store.activeTab === 'register' ? 'register' : 'login';

  return `
    <section class="section" style="padding-top:3rem">
      <div class="container" style="max-width:520px">
        <div class="card" style="padding:2rem">
          <div style="display:flex;gap:0.5rem;margin-bottom:1.5rem">
            <button class="btn ${mode === 'login' ? 'btn-primary' : 'btn-ghost'}" style="flex:1" id="auth-tab-login">تسجيل الدخول</button>
            <button class="btn ${mode === 'register' ? 'btn-primary' : 'btn-ghost'}" style="flex:1" id="auth-tab-register">عضوية جديدة</button>
          </div>

          ${
            mode === 'login'
              ? `
            <h2 style="font-size:1.45rem;font-weight:800;margin-bottom:0.35rem">مرحباً بعودتك إلى GMS Pro</h2>
            <p style="color:var(--text-secondary);font-size:0.9rem;margin-bottom:1.35rem">سجّل دخولك للوصول إلى بطاقتك الرقمية QR، برامجك التدريبية، وحجز الكلاسات.</p>

            <form id="login-form">
              <div class="form-group">
                <label class="form-label">البريد الإلكتروني</label>
                <input type="email" id="login-email" class="form-control" placeholder="member@gmspro.eg" required />
              </div>
              <div class="form-group">
                <label class="form-label">كلمة المرور</label>
                <input type="password" id="login-password" class="form-control" placeholder="••••••••" required />
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%" id="login-submit-btn">دخول إلى الحساب</button>
            </form>

            <div style="margin-top:1.5rem;padding-top:1.25rem;border-top:1px solid var(--border-subtle)">
              <div style="font-size:0.8rem;color:var(--text-secondary);font-weight:700;margin-bottom:0.65rem">
                ⚡ دخول تجريبي سريع بضغطة واحدة (كلمة المرور: Demo@1234):
              </div>
              <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:0.5rem">
                <button type="button" class="btn btn-ghost btn-sm demo-login-btn" data-email="member@gmspro.eg">🏋️ عضو VIP (Member)</button>
                <button type="button" class="btn btn-ghost btn-sm demo-login-btn" data-email="trainer@gmspro.eg">💪 مدرب (Trainer)</button>
                <button type="button" class="btn btn-ghost btn-sm demo-login-btn" data-email="admin@gmspro.eg">👑 مدير النظام (Admin)</button>
                <button type="button" class="btn btn-ghost btn-sm demo-login-btn" data-email="desk@gmspro.eg">🛎️ الاستقبال (Reception)</button>
              </div>
            </div>
          `
              : `
            <h2 style="font-size:1.45rem;font-weight:800;margin-bottom:0.35rem">انضم إلى عائلة GMS Pro</h2>
            <p style="color:var(--text-secondary);font-size:0.9rem;margin-bottom:1.35rem">أنشئ حسابك خلال ثوانٍ واحصل على كود عضوية رقمي فوري.</p>

            <form id="register-form">
              <div class="form-group">
                <label class="form-label">الاسم الكامل</label>
                <input type="text" id="reg-name" class="form-control" placeholder="أحمد محمد علي" required />
              </div>
              <div class="form-group">
                <label class="form-label">البريد الإلكتروني</label>
                <input type="email" id="reg-email" class="form-control" placeholder="ahmed@example.com" required />
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">رقم الموبايل المصري</label>
                  <input type="tel" id="reg-phone" class="form-control" placeholder="010XXXXXXXX" required />
                </div>
                <div class="form-group">
                  <label class="form-label">النوع</label>
                  <select id="reg-gender" class="form-control">
                    <option value="MALE">ذكر (Male)</option>
                    <option value="FEMALE">أنثى (Female)</option>
                  </select>
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">كلمة المرور (6 أحرف على الأقل)</label>
                <input type="password" id="reg-password" class="form-control" placeholder="••••••••" minlength="6" required />
              </div>
              <button type="submit" class="btn btn-primary" style="width:100%" id="reg-submit-btn">إنشاء الحساب والمتابعة</button>
            </form>
          `
          }
        </div>
      </div>
    </section>
  `;
}

export function bindAuthEvents() {
  document.getElementById('auth-tab-login')?.addEventListener('click', () => setState({ activeTab: 'login' }));
  document.getElementById('auth-tab-register')?.addEventListener('click', () => setState({ activeTab: 'register' }));

  async function handleLogin(email, password) {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password }
    });
    showToast(`أهلاً بك ${res.user.fullName}!`);
    setState({
      token: res.token,
      user: res.user,
      subscription: res.subscription,
      route: getDefaultRouteForRole(res.user.role),
      activeTab: 'overview'
    });
  }

  document.getElementById('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-submit-btn');
    btn.disabled = true;
    try {
      await handleLogin(
        document.getElementById('login-email').value,
        document.getElementById('login-password').value
      );
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
    }
  });

  document.querySelectorAll('.demo-login-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await handleLogin(btn.getAttribute('data-email'), 'Demo@1234');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });

  document.getElementById('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('reg-submit-btn');
    btn.disabled = true;
    try {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          fullName: document.getElementById('reg-name').value,
          email: document.getElementById('reg-email').value,
          phone: document.getElementById('reg-phone').value,
          gender: document.getElementById('reg-gender').value,
          password: document.getElementById('reg-password').value
        }
      });
      showToast('تم إنشاء حسابك بنجاح! اختر باقتك الآن.');
      setState({
        token: res.token,
        user: res.user,
        subscription: null,
        route: 'member',
        activeTab: 'overview'
      });
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
    }
  });
}
