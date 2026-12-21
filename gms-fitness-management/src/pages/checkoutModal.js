import { store, setState } from '../utils/state.js';
import { apiRequest } from '../utils/api.js';
import { formatEgp } from '../utils/i18n.js';
import { openModal, closeModal, showToast, openReceiptModal } from '../utils/ui.js';

const EGYPT_METHODS = [
  { id: 'CARD_VISA_MC', icon: '💳', nameAr: 'بطاقة بنكية Visa / Mastercard', nameEn: 'Visa / Mastercard (Paymob)', group: 'CARD' },
  { id: 'CARD_MEEZA', icon: '🇪🇬', nameAr: 'بطاقة ميزة المحلية (Meeza)', nameEn: 'Meeza National Card', group: 'CARD' },
  { id: 'VODAFONE_CASH', icon: '📱', nameAr: 'فودافون كاش (Vodafone Cash)', nameEn: 'Vodafone Cash Wallet', group: 'WALLET' },
  { id: 'ETISALAT_CASH', icon: '📲', nameAr: 'اتصالات كاش (e& Money)', nameEn: 'Etisalat Cash / e& Money', group: 'WALLET' },
  { id: 'ORANGE_CASH', icon: '🟠', nameAr: 'أورانج كاش (Orange Cash)', nameEn: 'Orange Cash Wallet', group: 'WALLET' },
  { id: 'WE_PAY', icon: '🟣', nameAr: 'وي باي (WE Pay)', nameEn: 'WE Pay Wallet', group: 'WALLET' },
  { id: 'INSTAPAY', icon: '⚡', nameAr: 'إنستاباي (InstaPay Transfer)', nameEn: 'InstaPay Instant Transfer', group: 'INSTAPAY' },
  { id: 'FAWRY_CASH', icon: '🧾', nameAr: 'فوري باي (Fawry Code)', nameEn: 'Fawry Pay Reference Code', group: 'FAWRY' }
];

export function openEgyptCheckoutModal(plan, onSuccessCallback) {
  if (!store.token || !store.user) {
    showToast('يرجى تسجيل الدخول أو إنشاء حساب أولاً لإتمام الاشتراك.', 'error');
    setState({ route: 'auth', activeTab: 'register' });
    return;
  }

  let selectedMethod = 'CARD_MEEZA';

  function renderDynamicFields(methodId) {
    if (['VODAFONE_CASH', 'ETISALAT_CASH', 'ORANGE_CASH', 'WE_PAY'].includes(methodId)) {
      return `
        <div class="form-group">
          <label class="form-label">رقم المحفظة الإلكترونية المصرية (11 رقم)</label>
          <input type="tel" id="checkout-wallet-phone" class="form-control" placeholder="010XXXXXXXX" maxlength="11" required />
          <small style="color:var(--text-secondary);display:block;margin-top:0.35rem">
            ستصلك رسالة تأكيد / OTP من بوابة Paymob Wallets لإتمام خصم ${formatEgp(plan.priceEgp)}.
          </small>
        </div>
      `;
    }

    if (methodId === 'INSTAPAY') {
      return `
        <div style="background:var(--bg-elevated);padding:1rem;border-radius:12px;border:1px solid var(--gold);margin-bottom:1rem">
          <div style="font-weight:800;color:var(--gold);margin-bottom:0.35rem">تعليمات التحويل اللحظي عبر InstaPay:</div>
          <div style="font-size:0.88rem">1. افتح تطبيق <strong>InstaPay</strong> وحوّل مبلغ <strong>${formatEgp(plan.priceEgp)}</strong> إلى:</div>
          <div style="background:var(--bg-card-solid);padding:0.55rem 0.85rem;border-radius:8px;margin:0.45rem 0;font-family:monospace;font-weight:700;color:var(--accent)">
            gmspro.club@instapay  (GMS Pro Fitness Egypt LLC)
          </div>
          <div style="font-size:0.85rem;color:var(--text-secondary)">2. أدخل عنوانك على إنستاباي ورقم مرجع العملية أدناه ليتم تفعيل اشتراكك.</div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">عنوان InstaPay الخاص بك (IPA)</label>
            <input type="text" id="checkout-ipa-handle" class="form-control" placeholder="username@instapay" required />
          </div>
          <div class="form-group">
            <label class="form-label">رقم مرجع التحويل (Reference #)</label>
            <input type="text" id="checkout-ipa-ref" class="form-control" placeholder="IPA-2026..." required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">رابط صورة الإيصال (اختياري)</label>
          <input type="text" id="checkout-ipa-proof" class="form-control" placeholder="https://..." />
        </div>
      `;
    }

    if (methodId === 'FAWRY_CASH') {
      return `
        <div style="background:var(--bg-elevated);padding:1rem;border-radius:12px;border:1px solid var(--info);margin-bottom:1rem;font-size:0.88rem">
          سيتم إصدار <strong>كود مرجعي لفوري (Fawry Reference Number)</strong> صالح لمدة 24 ساعة للدفع نقداً في أي فرع أو ماكينة فوري في مصر (كود التاجر: 770000019283).
        </div>
      `;
    }

    return `
      <div style="background:var(--bg-elevated);padding:1rem;border-radius:12px;border:1px solid var(--border-strong);margin-bottom:1rem;font-size:0.88rem">
        🔒 الدفع المشفر عبر بوابة <strong>Paymob Egypt (3D Secure)</strong> — يدعم بطاقات <strong>Visa, Mastercard, وبطاقة ميزة (Meeza)</strong> الصادرة من جميع البنوك المصرية.
      </div>
    `;
  }

  openModal({
    title: `إتمام الاشتراك • ${store.lang === 'ar' ? plan.nameAr : plan.nameEn}`,
    bodyHtml: `
      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--bg-elevated);padding:1rem;border-radius:12px;margin-bottom:1.2rem">
        <div>
          <div style="font-weight:800">${store.lang === 'ar' ? plan.nameAr : plan.nameEn}</div>
          <div style="font-size:0.82rem;color:var(--text-secondary)">المدة: ${plan.durationDays} يوماً • ${plan.ptSessionsIncluded} جلسات PT</div>
        </div>
        <div style="font-size:1.35rem;font-weight:800;color:var(--accent)">${formatEgp(plan.priceEgp)}</div>
      </div>

      <label class="form-label">اختر وسيلة الدفع المصرية المناسبة لك:</label>
      <div class="pay-grid" id="egypt-methods-grid">
        ${EGYPT_METHODS.map(
          (m) => `
          <button type="button" class="pay-option ${m.id === selectedMethod ? 'selected' : ''}" data-method="${m.id}">
            <span style="font-size:1.35rem">${m.icon}</span>
            <div>
              <div style="font-weight:700;font-size:0.85rem">${store.lang === 'ar' ? m.nameAr : m.nameEn}</div>
            </div>
          </button>
        `
        ).join('')}
      </div>

      <form id="egypt-checkout-form">
        <div id="checkout-dynamic-fields">${renderDynamicFields(selectedMethod)}</div>
        <button type="submit" class="btn btn-primary" style="width:100%" id="checkout-submit-btn">
          متابعة الدفع الآمن (${formatEgp(plan.priceEgp)})
        </button>
      </form>
      <div id="checkout-gateway-step" style="margin-top:1rem"></div>
    `,
    onMount: () => {
      document.querySelectorAll('#egypt-methods-grid .pay-option').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedMethod = btn.getAttribute('data-method');
          document.querySelectorAll('#egypt-methods-grid .pay-option').forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
          document.getElementById('checkout-dynamic-fields').innerHTML = renderDynamicFields(selectedMethod);
        });
      });

      document.getElementById('egypt-checkout-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = document.getElementById('checkout-submit-btn');
        submitBtn.disabled = true;
        submitBtn.textContent = 'جاري الاتصال ببوابة الدفع...';

        try {
          const payload = {
            planId: plan.id,
            paymentMethod: selectedMethod,
            walletPhone: document.getElementById('checkout-wallet-phone')?.value || null,
            instapayHandle: document.getElementById('checkout-ipa-handle')?.value || null,
            gatewayReference: document.getElementById('checkout-ipa-ref')?.value || null,
            receiptProofUrl: document.getElementById('checkout-ipa-proof')?.value || null
          };

          const res = await apiRequest('/api/payments/initiate', {
            method: 'POST',
            body: payload
          });

          const tx = res.transaction;
          const gw = res.gatewayPayload || {};
          const stepDiv = document.getElementById('checkout-gateway-step');

          if (tx.status === 'PENDING_VERIFICATION') {
            showToast(res.message);
            closeModal();
            if (typeof onSuccessCallback === 'function') onSuccessCallback();
            return;
          }

          // For Paymob Card / Meeza / Wallet / Fawry in Sandbox mode: present interactive gateway confirmation card
          submitBtn.style.display = 'none';
          stepDiv.innerHTML = `
            <div class="card" style="border-color:var(--accent);background:var(--bg-elevated)">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.65rem">
                <span class="badge badge-info">${gw.provider || tx.gateway}</span>
                <span style="font-family:monospace;font-size:0.85rem">Ref: ${tx.gatewayReference}</span>
              </div>
              <p style="font-size:0.9rem;margin-bottom:1rem">
                ${
                  tx.gateway === 'FAWRY'
                    ? `تم توليد كود فوري المرجعي: <strong style="font-size:1.15rem;color:var(--gold)">${tx.gatewayReference}</strong>. يمكنك الدفع في أي فرع فوري أو محاكاة تأكيد السداد الآن.`
                    : `بوابة الدفع جاهزة لإتمام عملية <strong>${formatEgp(tx.amountEgp)}</strong>. اضغط أدناه لتأكيد التفويض البنكي الفوري.`
                }
              </p>
              <div style="display:flex;gap:0.65rem">
                <button type="button" class="btn btn-primary" style="flex:1" id="confirm-sandbox-pay-btn">
                  ✅ تأكيد إتمام الدفع وتفعيل الاشتراك
                </button>
              </div>
            </div>
          `;

          document.getElementById('confirm-sandbox-pay-btn')?.addEventListener('click', async () => {
            try {
              const confirmRes = await apiRequest(`/api/payments/${tx.id}/confirm-sandbox`, {
                method: 'POST'
              });
              showToast(confirmRes.message);
              closeModal();
              if (typeof onSuccessCallback === 'function') onSuccessCallback();
              openReceiptModal(confirmRes.transaction.receiptNumber);
            } catch (err) {
              showToast(err.message, 'error');
            }
          });
        } catch (err) {
          showToast(err.message, 'error');
          submitBtn.disabled = false;
          submitBtn.textContent = `متابعة الدفع الآمن (${formatEgp(plan.priceEgp)})`;
        }
      });
    }
  });
}
