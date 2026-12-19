import { store } from './state.js';

const dict = {
  ar: {
    brandSub: 'نادي النخبة الرياضي • مصر',
    navHome: 'الرئيسية',
    navClasses: 'جدول الكلاسات',
    navPlans: 'الباقات والأسعار',
    navCoaches: 'المدربون',
    navCalc: 'حاسبة السعرات',
    navContact: 'الفروع والتواصل',
    navPortal: 'لوحة التحكم',
    signIn: 'تسجيل الدخول',
    joinNow: 'اشترك الآن',
    signOut: 'تسجيل الخروج',
    egp: 'ج.م',
    days: 'يوم',
    bookSeat: 'احجز مكانك',
    joinWaitlist: 'انضم لقائمة الانتظار',
    selectPlan: 'اشترك في الباقة',
    heroBadge: 'التجربة الرياضية الأرقى في القاهرة الجديدة والشيخ زايد والمعادي',
    heroTitle1: 'اصنع نسختك الأقوى مع ',
    heroTitle2: 'GMS Pro Fitness',
    heroDesc:
      'نظام متكامل يجمع بين أحدث أجهزة Technogym و Eleiko، نخبة المدربين المعتمدين دولياً، بطاقة دخول رقمية QR، وبوابات الدفع المصرية (فوري، إنستاباي، ميزة، وفودافون كاش).',
    explorePlans: 'استكشف باقات العضوية',
    viewSchedule: 'تصفح جدول الكلاسات',
    statMembers: 'عضو نشط',
    statClasses: 'حصة أسبوعياً',
    statCoaches: 'مدرب معتمد',
    statEquip: 'جهاز رياضي حديث'
  },
  en: {
    brandSub: 'LUXURY ATHLETIC CLUB • EGYPT',
    navHome: 'Home',
    navClasses: 'Class Schedule',
    navPlans: 'Memberships',
    navCoaches: 'Coaches',
    navCalc: 'BMI & Macros',
    navContact: 'Clubs & Contact',
    navPortal: 'My Portal',
    signIn: 'Sign In',
    joinNow: 'Join Club',
    signOut: 'Sign Out',
    egp: 'EGP',
    days: 'Days',
    bookSeat: 'Book Spot',
    joinWaitlist: 'Join Waitlist',
    selectPlan: 'Select Membership',
    heroBadge: 'Flagship Performance Clubs in New Cairo, Sheikh Zayed & Maadi',
    heroTitle1: 'Engineered for Peak ',
    heroTitle2: 'Human Performance',
    heroDesc:
      'Experience Olympic-grade Technogym & Eleiko arenas, internationally certified personal coaches, instant QR turnstile access, and seamless Egyptian payments (InstaPay, Fawry, Meeza & Mobile Wallets).',
    explorePlans: 'Explore Memberships',
    viewSchedule: 'View Class Schedule',
    statMembers: 'Active Members',
    statClasses: 'Weekly Classes',
    statCoaches: 'Certified Coaches',
    statEquip: 'Pro Equipment Units'
  }
};

export function t(key) {
  const lang = store.lang || 'ar';
  return dict[lang]?.[key] || dict.ar[key] || key;
}

export function formatEgp(amount) {
  const num = Number(amount || 0).toLocaleString('en-US');
  return store.lang === 'ar' ? `${num} ج.م` : `EGP ${num}`;
}

export function formatDate(dateVal) {
  if (!dateVal) return '—';
  const d = new Date(dateVal);
  return d.toLocaleDateString(store.lang === 'ar' ? 'ar-EG' : 'en-GB', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

export function dayName(dayIndex) {
  const ar = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const en = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return (store.lang === 'ar' ? ar : en)[dayIndex] || '';
}
