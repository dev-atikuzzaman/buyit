export const ALIAS = {
  shops: { name: ['দোকান', 'name', 'shop'], owner: ['মালিক', 'owner'], phone: ['ফোন', 'মোবাইল', 'phone', 'mobile'], address: ['ঠিকানা', 'address'], grade: ['গ্রেড', 'grade'], division: ['বিভাগ', 'division'], district: ['জেলা', 'district'], upazila: ['উপজেলা', 'upazila'], village: ['গ্রাম', 'village'], area: ['এলাকা', 'area'], last_visit: ['সর্বশেষ ভিজিট', 'last_visit'], visit_note: ['নোট', 'note'] },
  products: { name: ['পণ্য', 'name', 'product'], brand: ['ব্র্যান্ড', 'brand'], category: ['ক্যাটাগরি', 'category'], price: ['দাম', 'price'], barcode: ['বারকোড', 'barcode'], unit: ['একক', 'unit'], note: ['নোট', 'note'] },
};
export function parseCsv(t) {
  const rows = []; let r = [], c = '', q = false; t = t.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { r.push(c); c = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; r.push(c); c = ''; rows.push(r); r = []; }
    else c += ch;
  }
  if (c || r.length) { r.push(c); rows.push(r); }
  return rows;
}

