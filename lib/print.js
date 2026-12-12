import { ui } from '../components/ui/Feedback';
import { bn, esc, invNo, r2 } from './format';
import { payLines } from './messages';
import { addr } from './shop';

export function printLedger(shop, os, ps, by, pay, pr) {
  const rows = [];
  os.forEach((o) => {
    rows.push({ d: o.ordered_on, k: 0, c: o.created_at || '', t: `অর্ডার${o.invoice_no != null ? ` ${invNo(o.invoice_no)}` : ''}` + (o.note ? ' — ' + o.note : ''), s: (o.items || []).map((i) => `${i.name} × ${bn(i.qty)} (৳${bn(i.price)})`).join(', ') + (o.discount > 0 ? ` · ছাড় ৳${bn(o.discount)}` : ''), dr: Number(o.total) });
    if (Number(o.paid) > 0) rows.push({ d: o.ordered_on, k: 1, c: o.created_at || '', t: 'নগদ/অগ্রিম (অর্ডারের সময়)', cr: Number(o.paid) });
  });
  ps.forEach((y) => rows.push({ d: y.paid_on, k: 2, c: y.created_at || '', t: 'আদায়' + (y.note ? ' — ' + y.note : ''), cr: Number(y.amount) }));
  rows.sort((a, b) => a.d.localeCompare(b.d) || a.k - b.k || String(a.c).localeCompare(String(b.c)));
  const m = (n) => '৳' + bn(r2(n).toLocaleString('en-IN'));
  let bal = 0, tdr = 0, tcr = 0;
  const body = rows.map((x) => { bal += (x.dr || 0) - (x.cr || 0); tdr += x.dr || 0; tcr += x.cr || 0; return `<tr><td>${bn(esc(x.d))}</td><td>${esc(x.t)}${x.s ? `<br><small>${esc(x.s)}</small>` : ''}</td><td class="r">${x.dr ? m(x.dr) : ''}</td><td class="r">${x.cr ? m(x.cr) : ''}</td><td class="r">${m(bal)}</td></tr>`; }).join('') || '<tr><td colspan="5">কোনো লেনদেন নেই</td></tr>';
  const pl = payLines(pay), w = window.open('', '_blank'); if (!w) return ui.warn('পপ-আপ ব্লক হয়েছে, অনুমতি দিন');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>লেজার — ${esc(shop.name)}</title><style>body{font-family:sans-serif;padding:20px;max-width:760px;margin:auto}h2{color:#2F7A66;margin-bottom:4px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left;vertical-align:top;font-size:13px}th{background:#f3f6f4}.r{text-align:right}small{color:#666}tr{page-break-inside:avoid}</style><h2>দোকানের লেজার / স্টেটমেন্ট</h2><p><b>${esc(shop.name)}</b>${shop.owner ? `<br>${esc(shop.owner)}` : ''}${shop.phone ? `<br>${esc(shop.phone)}` : ''}${addr(shop) ? `<br>${esc(addr(shop))}` : ''}</p><p>তারিখ: ${bn(new Date().toLocaleDateString('en-CA'))} · প্রতিনিধি: ${esc(by)}</p><table><tr><th>তারিখ</th><th>বিবরণ</th><th class="r">অর্ডার (ডেবিট)</th><th class="r">আদায় (ক্রেডিট)</th><th class="r">বাকি</th></tr>${body}</table><p class="r">মোট অর্ডার: ${m(tdr)}<br>মোট আদায়: ${m(tcr)}<br><b>বর্তমান বাকি: ${m(bal)}</b></p>${bal > 0 && pr ? `<p>আদায়ের তারিখ: <b>${bn(esc(pr.promise_on))}</b>${pr.amount ? ` · ${m(pr.amount)}` : ''}</p>` : ''}${bal > 0 && pl.length ? `<p><b>পেমেন্ট পাঠানোর নম্বর</b><br>${pl.map(esc).join('<br>')}</p>` : ''}`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
}
export function openPrint(html) {
  const w = window.open('', '_blank'); if (!w) return ui.warn('পপ-আপ ব্লক হয়েছে, অনুমতি দিন');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>রিপোর্ট</title><style>body{font-family:sans-serif;padding:20px;max-width:640px;margin:auto}h2{color:#2F7A66}table{width:100%;border-collapse:collapse;margin:6px 0 14px}td{border-bottom:1px solid #ddd;padding:6px}.r{text-align:right}</style>${html}`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
}
export function printSlip(shop, o, by) {
  const rows = (o.items || []).map((i) => `<tr><td>${esc(i.name)}</td><td>${bn(i.qty)}</td><td>৳${bn(i.price)}</td><td>৳${bn(i.qty * i.price)}</td></tr>`).join('');
  const w = window.open('', '_blank'); if (!w) return ui.warn('পপ-আপ ব্লক হয়েছে, অনুমতি দিন');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>অর্ডার স্লিপ ${o.invoice_no != null ? invNo(o.invoice_no) : ''}</title><style>body{font-family:sans-serif;padding:20px;max-width:520px;margin:auto}h2{color:#2F7A66;margin-bottom:2px}.inv{color:#888;font-size:13px;margin:0 0 10px}table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left}.r{text-align:right}</style><h2>অর্ডার স্লিপ</h2>${o.invoice_no != null ? `<p class="inv">ইনভয়েস নং: <b>${invNo(o.invoice_no)}</b></p>` : ''}<p><b>${esc(shop.name)}</b><br>${esc(addr(shop))}<br>${esc(shop.phone)}</p><p>তারিখ: ${bn(esc(o.ordered_on))}</p><table><tr><th>পণ্য</th><th>পরিমাণ</th><th>দাম</th><th>মোট</th></tr>${rows}</table><p class="r">${o.discount > 0 ? `ছাড়: ৳${bn(o.discount)}<br>` : ''}<b>সর্বমোট: ৳${bn(o.total)}</b><br>নগদ/অগ্রিম: ৳${bn(o.paid || 0)}<br><b>এই অর্ডারের বাকি: ৳${bn(o.total - (o.paid || 0))}</b></p><p>প্রতিনিধি: ${esc(by)}</p>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
}
