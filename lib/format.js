export const KINDS = ['পার্সোনাল', 'এজেন্ট', 'মার্চেন্ট'];
export const enDigits = (t) => String(t ?? '').replace(/[০-৯]/g, (c) => '০১২৩৪৫৬৭৮৯'.indexOf(c));
export const BN_D = '০১২৩৪৫৬৭৮৯';
export const bn = (x) => String(x ?? '').replace(/[0-9]/g, (d) => BN_D[d]);
export const invNo = (n) => n != null ? `INV-${String(n).padStart(6, '0')}` : '';
export const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
export const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const bnErr = (m = '') => {
  if (/invalid login/i.test(m)) return 'ইমেইল বা পাসওয়ার্ড ভুল।';
  if (/not confirmed/i.test(m)) return 'ইমেইল এখনো কনফার্ম করা হয়নি। ইনবক্স দেখুন।';
  if (/already (registered|been registered)/i.test(m)) return 'এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।';
  if (/seconds|too many|rate limit|security purposes/i.test(m)) return 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
  if (/least 6/i.test(m)) return 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
  return m;
};

export const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
