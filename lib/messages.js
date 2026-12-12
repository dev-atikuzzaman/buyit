import { bn, invNo, r2 } from './format';

export const waTo = (shop, text) => { let n = String(shop.phone || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '88' + n; return `https://wa.me/${n}?text=${encodeURIComponent(text)}`; };
export const catalogText = (shop, prods) => `আসসালামু আলাইকুম, ${shop.owner || shop.name}।\nআমাদের পণ্যের তালিকা:\n` + prods.filter((p) => p.price != null).slice(0, 40).map((p) => `• ${p.name}${p.brand ? ` (${p.brand})` : ''} — ৳${bn(p.price)}${p.unit ? `/${p.unit}` : ''}`).join('\n') + '\n\nঅর্ডার করতে জানাবেন। ধন্যবাদ!';
export const payLines = (pay) => [pay?.bkash && `📱 বিকাশ${pay.bkash_type ? ` (${pay.bkash_type})` : ''}: ${pay.bkash}`, pay?.nagad && `📱 নগদ${pay.nagad_type ? ` (${pay.nagad_type})` : ''}: ${pay.nagad}`].filter(Boolean);
export const dueText = (shop, due, pay, pr) => {
  const pl = payLines(pay);
  return [`আসসালামু আলাইকুম, ${shop.owner || shop.name}।`, `${shop.name}-এর বর্তমান বাকি ৳${bn(r2(due))}।`, ...(pr ? [`আপনি ${bn(pr.promise_on)} তারিখে ${pr.amount ? `৳${bn(pr.amount)} ` : ''}দেওয়ার কথা বলেছিলেন।`] : []), ...(pl.length ? ['', 'নিচের নম্বরে পাঠাতে পারেন:', ...pl, 'পাঠানোর পর ট্রানজ্যাকশন আইডি বা স্ক্রিনশট জানাবেন।'] : ['সুবিধামতো পরিশোধের অনুরোধ রইল।']), 'ধন্যবাদ!'].join('\n');
};
export const smsTo = (shop, text) => `sms:${String(shop.phone || '').replace(/[^\d+]/g, '')}?body=${encodeURIComponent(text)}`;
export const waUrl = (shop, o) => {
  const lines = ['📦 অর্ডার স্লিপ' + (o.invoice_no != null ? ` #${invNo(o.invoice_no)}` : ''), `দোকান: ${shop.name}`, `তারিখ: ${bn(o.ordered_on)}`, ...(o.items || []).map((i) => `• ${i.name} × ${bn(i.qty)} = ৳${bn(i.qty * i.price)}`), ...(o.discount > 0 ? [`ছাড়: ৳${bn(o.discount)}`] : []), `মোট: ৳${bn(o.total)}`, `নগদ/অগ্রিম: ৳${bn(o.paid || 0)}`, `এই অর্ডারের বাকি: ৳${bn(o.total - (o.paid || 0))}`];
  let n = String(shop.phone || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '88' + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(lines.join('\n'))}`;
};
