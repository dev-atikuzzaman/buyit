'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { DIV, DIS, UPA } from '../lib/bd';

const inp = 'w-full rounded-xl border border-line bg-alt px-3 py-2.5 text-sm text-main focus:outline-none focus:ring-2 focus:ring-accent';
const btn = 'rounded-xl bg-accent-grad text-on-accent font-bold px-4 py-2.5 shadow-md active:scale-95 transition';
const lbl = 'mb-1.5 block text-sm font-semibold text-main';

const QK = 'fq', NET = /fetch|network|load failed/i;
const getQ = () => { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch { return []; } };
const putQ = (a) => localStorage.setItem(QK, JSON.stringify(a));

const addr = (x) => [x.address, x.village, x.upazila, x.district, x.division].filter(Boolean).join(', ');
const nKey = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const pKey = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
const dupOf = (r, list) => list.find((x) => (pKey(r.phone) && pKey(x.phone) === pKey(r.phone)) || (nKey(r.name) && nKey(x.name) === nKey(r.name) && (x.area_id || '') === (r.area_id || '')));
function dupGroups(list) {
  const par = list.map((_, i) => i), f = (i) => (par[i] === i ? i : (par[i] = f(par[i]))), seen = {}, g = {};
  list.forEach((x, i) => {
    const ph = pKey(x.phone), nm = nKey(x.name), keys = [];
    if (ph) keys.push('p' + ph);
    if (nm) keys.push('n' + nm + '|' + (x.area_id || ''));
    keys.forEach((k) => { if (k in seen) par[f(i)] = f(seen[k]); else seen[k] = i; });
  });
  list.forEach((x, i) => { (g[f(i)] = g[f(i)] || []).push(x); });
  return Object.values(g).filter((a) => a.length > 1);
}
const NOTE_KEYS = ['note', 'visit_note'];
const ivl = (g) => ({ A: 7, B: 15, C: 30 }[g] || 30);
const ago = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('en-CA');
const overdue = (x) => !x.last_visit || x.last_visit < ago(ivl(x.grade));
const waTo = (shop, text) => { let n = String(shop.phone || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '88' + n; return `https://wa.me/${n}?text=${encodeURIComponent(text)}`; };
const catalogText = (shop, prods) => `আসসালামু আলাইকুম, ${shop.owner || shop.name}।\nআমাদের পণ্যের তালিকা:\n` + prods.filter((p) => p.price != null).slice(0, 40).map((p) => `• ${p.name}${p.brand ? ` (${p.brand})` : ''} — ৳${bn(p.price)}${p.unit ? `/${p.unit}` : ''}`).join('\n') + '\n\nঅর্ডার করতে জানাবেন। ধন্যবাদ!';
const KINDS = ['পার্সোনাল', 'এজেন্ট', 'মার্চেন্ট'];
const enDigits = (t) => String(t ?? '').replace(/[০-৯]/g, (c) => '০১২৩৪৫৬৭৮৯'.indexOf(c));
const BN_D = '০১২৩৪৫৬৭৮৯';
const bn = (x) => String(x ?? '').replace(/[0-9]/g, (d) => BN_D[d]);
const invNo = (n) => n != null ? `INV-${String(n).padStart(6, '0')}` : '';
const r2 = (n) => Math.round(Number(n || 0) * 100) / 100;
const payLines = (pay) => [pay?.bkash && `📱 বিকাশ${pay.bkash_type ? ` (${pay.bkash_type})` : ''}: ${pay.bkash}`, pay?.nagad && `📱 নগদ${pay.nagad_type ? ` (${pay.nagad_type})` : ''}: ${pay.nagad}`].filter(Boolean);
const dueText = (shop, due, pay, pr) => {
  const pl = payLines(pay);
  return [`আসসালামু আলাইকুম, ${shop.owner || shop.name}।`, `${shop.name}-এর বর্তমান বাকি ৳${bn(r2(due))}।`, ...(pr ? [`আপনি ${bn(pr.promise_on)} তারিখে ${pr.amount ? `৳${bn(pr.amount)} ` : ''}দেওয়ার কথা বলেছিলেন।`] : []), ...(pl.length ? ['', 'নিচের নম্বরে পাঠাতে পারেন:', ...pl, 'পাঠানোর পর ট্রানজ্যাকশন আইডি বা স্ক্রিনশট জানাবেন।'] : ['সুবিধামতো পরিশোধের অনুরোধ রইল।']), 'ধন্যবাদ!'].join('\n');
};
const smsTo = (shop, text) => `sms:${String(shop.phone || '').replace(/[^\d+]/g, '')}?body=${encodeURIComponent(text)}`;
const dueOfShop = (id, orders, pays) => orders.filter((o) => o.shop_id === id).reduce((a, o) => a + Number(o.total) - Number(o.paid || 0), 0) - pays.filter((y) => y.shop_id === id).reduce((a, y) => a + Number(y.amount), 0);
// FIFO এজিং: প্রতিটা দোকানের মোট আদায় আগের অর্ডারগুলোর বাকিতে প্রথমে বসিয়ে, বাকি থাকা অংশ অর্ডারের তারিখ অনুযায়ী বয়স হিসাব করে বাকেটে ভাগ করা হয়
function agingOf(shops, orders, pays) {
  const today = new Date(), byShop = {}, tot = { d7: 0, d15: 0, d30: 0, d30p: 0 };
  const dayAge = (d) => Math.floor((today - new Date(d)) / 864e5);
  shops.forEach((s) => {
    const os = orders.filter((o) => o.shop_id === s.id).slice().sort((a, b) => a.ordered_on.localeCompare(b.ordered_on));
    let payLeft = pays.filter((y) => y.shop_id === s.id).reduce((a, y) => a + Number(y.amount), 0);
    const b = { d7: 0, d15: 0, d30: 0, d30p: 0 };
    os.forEach((o) => {
      let bal = Number(o.total) - Number(o.paid || 0);
      if (bal <= 0) return;
      if (payLeft >= bal) { payLeft -= bal; return; }
      bal -= payLeft; payLeft = 0;
      if (bal <= 0) return;
      const age = dayAge(o.ordered_on), k = age <= 7 ? 'd7' : age <= 15 ? 'd15' : age <= 30 ? 'd30' : 'd30p';
      b[k] += bal; tot[k] += bal;
    });
    if (b.d7 + b.d15 + b.d30 + b.d30p > 0) byShop[s.id] = b;
  });
  return { tot, byShop };
}
const costOf = (i, prods) => { if (i.cost != null && i.cost !== '') return Number(i.cost); const p = prods.find((x) => x.id === i.pid); return p && p.cost != null ? Number(p.cost) : null; };
function orderProfit(o, prods) {
  let sub = 0, rev = 0, cost = 0, miss = 0;
  (o.items || []).forEach((i) => { const r = Number(i.qty) * Number(i.price), c = costOf(i, prods); sub += r; if (c == null) { miss++; return; } rev += r; cost += Number(i.qty) * c; });
  const disc = sub > 0 ? Number(o.discount || 0) * (rev / sub) : 0;
  return { rev, cost, disc, miss, profit: rev - cost - disc };
}
function printLedger(shop, os, ps, by, pay, pr) {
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
  const pl = payLines(pay), w = window.open('', '_blank'); if (!w) return alert('পপ-আপ ব্লক হয়েছে, অনুমতি দিন');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>লেজার — ${esc(shop.name)}</title><style>body{font-family:sans-serif;padding:20px;max-width:760px;margin:auto}h2{color:#2F7A66;margin-bottom:4px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left;vertical-align:top;font-size:13px}th{background:#f3f6f4}.r{text-align:right}small{color:#666}tr{page-break-inside:avoid}</style><h2>দোকানের লেজার / স্টেটমেন্ট</h2><p><b>${esc(shop.name)}</b>${shop.owner ? `<br>${esc(shop.owner)}` : ''}${shop.phone ? `<br>${esc(shop.phone)}` : ''}${addr(shop) ? `<br>${esc(addr(shop))}` : ''}</p><p>তারিখ: ${bn(new Date().toLocaleDateString('en-CA'))} · প্রতিনিধি: ${esc(by)}</p><table><tr><th>তারিখ</th><th>বিবরণ</th><th class="r">অর্ডার (ডেবিট)</th><th class="r">আদায় (ক্রেডিট)</th><th class="r">বাকি</th></tr>${body}</table><p class="r">মোট অর্ডার: ${m(tdr)}<br>মোট আদায়: ${m(tcr)}<br><b>বর্তমান বাকি: ${m(bal)}</b></p>${bal > 0 && pr ? `<p>আদায়ের তারিখ: <b>${bn(esc(pr.promise_on))}</b>${pr.amount ? ` · ${m(pr.amount)}` : ''}</p>` : ''}${bal > 0 && pl.length ? `<p><b>পেমেন্ট পাঠানোর নম্বর</b><br>${pl.map(esc).join('<br>')}</p>` : ''}`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
}
const order = (pts, from) => { const left = [...pts], out = []; let cur = from; while (left.length) { let bi = 0; if (cur) left.forEach((x, i) => { if (km(cur, x) < km(cur, left[bi])) bi = i; }); const n = left.splice(bi, 1)[0]; out.push(n); cur = n; } return out; };
function openPrint(html) {
  const w = window.open('', '_blank'); if (!w) return alert('পপ-আপ ব্লক হয়েছে, অনুমতি দিন');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>রিপোর্ট</title><style>body{font-family:sans-serif;padding:20px;max-width:640px;margin:auto}h2{color:#2F7A66}table{width:100%;border-collapse:collapse;margin:6px 0 14px}td{border-bottom:1px solid #ddd;padding:6px}.r{text-align:right}</style>${html}`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
}
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const waUrl = (shop, o) => {
  const lines = ['📦 অর্ডার স্লিপ' + (o.invoice_no != null ? ` #${invNo(o.invoice_no)}` : ''), `দোকান: ${shop.name}`, `তারিখ: ${bn(o.ordered_on)}`, ...(o.items || []).map((i) => `• ${i.name} × ${bn(i.qty)} = ৳${bn(i.qty * i.price)}`), ...(o.discount > 0 ? [`ছাড়: ৳${bn(o.discount)}`] : []), `মোট: ৳${bn(o.total)}`, `নগদ/অগ্রিম: ৳${bn(o.paid || 0)}`, `এই অর্ডারের বাকি: ৳${bn(o.total - (o.paid || 0))}`];
  let n = String(shop.phone || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '88' + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(lines.join('\n'))}`;
};
function printSlip(shop, o, by) {
  const rows = (o.items || []).map((i) => `<tr><td>${esc(i.name)}</td><td>${bn(i.qty)}</td><td>৳${bn(i.price)}</td><td>৳${bn(i.qty * i.price)}</td></tr>`).join('');
  const w = window.open('', '_blank'); if (!w) return alert('পপ-আপ ব্লক হয়েছে, অনুমতি দিন');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>অর্ডার স্লিপ ${o.invoice_no != null ? invNo(o.invoice_no) : ''}</title><style>body{font-family:sans-serif;padding:20px;max-width:520px;margin:auto}h2{color:#2F7A66;margin-bottom:2px}.inv{color:#888;font-size:13px;margin:0 0 10px}table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left}.r{text-align:right}</style><h2>অর্ডার স্লিপ</h2>${o.invoice_no != null ? `<p class="inv">ইনভয়েস নং: <b>${invNo(o.invoice_no)}</b></p>` : ''}<p><b>${esc(shop.name)}</b><br>${esc(addr(shop))}<br>${esc(shop.phone)}</p><p>তারিখ: ${bn(esc(o.ordered_on))}</p><table><tr><th>পণ্য</th><th>পরিমাণ</th><th>দাম</th><th>মোট</th></tr>${rows}</table><p class="r">${o.discount > 0 ? `ছাড়: ৳${bn(o.discount)}<br>` : ''}<b>সর্বমোট: ৳${bn(o.total)}</b><br>নগদ/অগ্রিম: ৳${bn(o.paid || 0)}<br><b>এই অর্ডারের বাকি: ৳${bn(o.total - (o.paid || 0))}</b></p><p>প্রতিনিধি: ${esc(by)}</p>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
}
const mapUrl = (x) => x.lat != null && x.lng != null ? `https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}` : `https://www.google.com/maps/search/${encodeURIComponent(`${x.name} ${addr(x)}`)}`;
const km = (a, b) => { const r = (x) => (x * Math.PI) / 180, dA = r(b.lat - a.lat), dO = r(b.lng - a.lng); const h = Math.sin(dA / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dO / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const b64 = (t) => { const p = '='.repeat((4 - (t.length % 4)) % 4), r = atob((t + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
async function subscribePush() {
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) }));
  await supabase.from('push_subs').upsert({ endpoint: sub.toJSON().endpoint, sub: sub.toJSON() }, { onConflict: 'endpoint' });
}

function useBengaliNumerals() {
  useEffect(() => {
    const SKIP = { INPUT: 1, TEXTAREA: 1, SELECT: 1, SCRIPT: 1, STYLE: 1 };
    const walk = (node) => {
      if (!node) return;
      if (node.nodeType === 3) { if (/[0-9]/.test(node.nodeValue)) node.nodeValue = bn(node.nodeValue); return; }
      if (node.nodeType !== 1 || SKIP[node.tagName]) return;
      node.childNodes.forEach(walk);
    };
    walk(document.body);
    const mo = new MutationObserver((muts) => {
      muts.forEach((m) => { m.addedNodes.forEach(walk); if (m.type === 'characterData') walk(m.target); });
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, []);
}
async function sha256hex(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function LockScreen({ lockKey, onUnlock }) {
  const [cfg] = useState(() => { try { return JSON.parse(localStorage.getItem(lockKey) || '{}'); } catch { return {}; } });
  const [pin, setPin] = useState(''), [err, setErr] = useState(''), [trying, setTrying] = useState(false);
  const tryBio = async () => {
    if (!cfg.cred) return;
    setTrying(true); setErr('');
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ id: b64(cfg.cred), type: 'public-key' }], userVerification: 'required', timeout: 30000 } });
      onUnlock();
    } catch { setErr('ফিঙ্গারপ্রিন্ট/ফেস যাচাই ব্যর্থ। PIN দিন।'); }
    setTrying(false);
  };
  useEffect(() => { if (cfg.cred) tryBio(); }, []);
  const checkPin = async (e) => {
    e.preventDefault();
    if (!cfg.hash) { onUnlock(); return; }
    const h = await sha256hex(pin + cfg.salt);
    if (h === cfg.hash) onUnlock(); else { setErr('ভুল PIN'); setPin(''); }
  };
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <form onSubmit={checkPin} className="w-full max-w-sm space-y-3 rounded-3xl border border-line bg-surface p-6 text-center shadow-lg">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent-grad text-2xl ring-8 ring-accent-soft">🔒</div>
        <h1 className="text-xl font-bold text-accent">অ্যাপ লক</h1>
        {cfg.cred && <button type="button" disabled={trying} className={btn + ' w-full'} onClick={tryBio}>👆 ফিঙ্গারপ্রিন্ট/ফেস দিয়ে আনলক</button>}
        <input className={inp + ' text-center text-xl tracking-widest'} type="password" inputMode="numeric" placeholder="PIN" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus maxLength={8} />
        {err && <p className="text-sm text-danger">{err}</p>}
        <button className={btn + ' w-full'}>আনলক করুন</button>
      </form>
    </main>
  );
}
function Gate({ user }) {
  const key = `flk_${user.id}`;
  const [locked, setLocked] = useState(() => { try { return !!localStorage.getItem(key); } catch { return false; } });
  useEffect(() => {
    const onVis = () => { if (!document.hidden) { try { if (localStorage.getItem(key)) setLocked(true); } catch {} } };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [key]);
  if (locked) return <LockScreen lockKey={key} onUnlock={() => setLocked(false)} />;
  return <Main user={user} />;
}

const bnErr = (m = '') => {
  if (/invalid login/i.test(m)) return 'ইমেইল বা পাসওয়ার্ড ভুল।';
  if (/not confirmed/i.test(m)) return 'ইমেইল এখনো কনফার্ম করা হয়নি। ইনবক্স দেখুন।';
  if (/already (registered|been registered)/i.test(m)) return 'এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।';
  if (/seconds|too many|rate limit|security purposes/i.test(m)) return 'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।';
  if (/least 6/i.test(m)) return 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।';
  return m;
};

function AuthShell({ sub, children }) {
  return (
    <main className="relative grid min-h-screen place-items-center bg-navy-grad p-4">
      <div className="fixed right-4 top-4 z-10"><ThemeSwitcher /></div>
      <div className="w-full max-w-[420px] overflow-hidden rounded-[22px] bg-surface shadow-[0_24px_80px_rgba(0,0,0,.4)]">
        <div className="bg-navy-grad px-6 pb-6 pt-7 text-center text-white">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-2xl bg-gold-grad text-3xl shadow-[0_4px_16px_rgba(244,163,0,.4)]">🏪</div>
          <h2 className="text-xl font-bold">ফিল্ড মার্কেটিং</h2>
          <p className="mt-1 text-xs text-white/60">{sub}</p>
        </div>
        {children}
      </div>
    </main>
  );
}

export default function App() {
  useBengaliNumerals();
  const [user, setUser] = useState(null), [ready, setReady] = useState(false), [recovery, setRecovery] = useState(false), [notice, setNotice] = useState('');
  useEffect(() => {
    // রিসেট লিংকের মেয়াদ শেষ হলে Supabase URL-এর hash-এ error_code দেয়
    if (/error_code=/.test(location.hash)) setNotice('পাসওয়ার্ড রিসেট লিংকের মেয়াদ শেষ বা অবৈধ। আবার "পাসওয়ার্ড ভুলে গেছেন?" থেকে নতুন লিংক নিন।');
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); });
    navigator.storage?.persist?.();
    const { data: l } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY') setRecovery(true);
      if (s) setUser(s.user); else if (e === 'SIGNED_OUT') setUser(null);
    });
    return () => l.subscription.unsubscribe();
  }, []);
  if (!ready) return <p className="p-10 text-center">লোড হচ্ছে…</p>;
  if (recovery && user) return <ResetPassword onDone={() => setRecovery(false)} onCancel={async () => { await supabase.auth.signOut(); setRecovery(false); }} />;
  return user ? <Gate user={user} /> : <Login notice={notice} />;
}

function ResetPassword({ onDone, onCancel }) {
  const [p, setP] = useState(''), [p2, setP2] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const go = async (ev) => {
    ev.preventDefault();
    setErr('');
    if (p !== p2) { setErr('দুটি পাসওয়ার্ড মিলছে না।'); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: p });
    setBusy(false);
    if (error) { setErr(bnErr(error.message)); return; }
    history.replaceState(null, '', location.pathname);
    setOk(true);
    setTimeout(onDone, 1500);
  };
  return (
    <AuthShell sub="নতুন পাসওয়ার্ড সেট করুন">
      <form onSubmit={go} className="space-y-3.5 p-6">
        <h3 className="font-bold text-main">নতুন পাসওয়ার্ড দিন</h3>
        <div><label className={lbl}>নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label><input className={inp} type="password" autoComplete="new-password" minLength={6} required value={p} onChange={(x) => setP(x.target.value)} /></div>
        <div><label className={lbl}>পাসওয়ার্ড আবার লিখুন</label><input className={inp} type="password" autoComplete="new-password" minLength={6} required value={p2} onChange={(x) => setP2(x.target.value)} /></div>
        {err && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{err}</p>}
        {ok && <p className="rounded-xl bg-success-soft p-3 text-sm text-success">✅ পাসওয়ার্ড পরিবর্তন হয়েছে। অ্যাপে নিয়ে যাওয়া হচ্ছে…</p>}
        <button disabled={busy || ok} className={btn + ' w-full py-3 disabled:opacity-60'}>{busy ? 'সেভ হচ্ছে…' : 'পাসওয়ার্ড সেভ করুন'}</button>
        <button type="button" className="w-full text-sm font-semibold text-accent underline" onClick={onCancel}>বাতিল করে লগইন পাতায় যান</button>
      </form>
    </AuthShell>
  );
}

function Login({ notice = '' }) {
  const [m, setM] = useState('in'), [e, setE] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(notice), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  const switchTo = (k) => { setM(k); setErr(''); setMsg(''); };
  const go = async (ev) => {
    ev.preventDefault();
    setErr(''); setMsg(''); setBusy(true);
    const email = e.trim();
    if (m === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
      setBusy(false);
      if (error) setErr(bnErr(error.message));
      else setMsg('রিসেট লিংক পাঠানো হয়েছে। ইনবক্স ও স্প্যাম ফোল্ডার দেখুন, তারপর লিংকে ক্লিক করুন।');
      return;
    }
    const { error } = m === 'in' ? await supabase.auth.signInWithPassword({ email, password: p }) : await supabase.auth.signUp({ email, password: p });
    setBusy(false);
    if (error) setErr(bnErr(error.message));
    else if (m === 'up') { setMsg('অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করুন।'); setM('in'); setP(''); }
  };
  const isForgot = m === 'forgot';
  return (
    <AuthShell sub={isForgot ? 'পাসওয়ার্ড রিসেট করুন' : 'দোকান, ভিজিট ও বাকি — এক জায়গায়'}>
      {!isForgot && (
        <div className="flex border-b-2 border-line">
          {[['in', 'লগইন'], ['up', 'নতুন অ্যাকাউন্ট']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => switchTo(k)} className={`-mb-[2px] flex-1 border-b-2 py-3.5 text-sm font-semibold transition ${m === k ? 'border-gold text-main' : 'border-transparent text-sub'}`}>{l}</button>
          ))}
        </div>
      )}
      <form onSubmit={go} className="space-y-3.5 p-6">
        {isForgot && (
          <div>
            <h3 className="font-bold text-main">পাসওয়ার্ড ভুলে গেছেন?</h3>
            <p className="mt-1 text-sm text-sub">আপনার ইমেইলে একটি রিসেট লিংক পাঠানো হবে।</p>
          </div>
        )}
        <div><label className={lbl}>ইমেইল</label><input className={inp} type="email" autoComplete="email" value={e} onChange={(x) => setE(x.target.value)} required /></div>
        {!isForgot && (
          <div>
            <label className={lbl}>পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label>
            <div className="relative">
              <input className={inp + ' pr-14'} type={show ? 'text' : 'password'} autoComplete={m === 'in' ? 'current-password' : 'new-password'} minLength={6} required value={p} onChange={(x) => setP(x.target.value)} />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-accent" onClick={() => setShow(!show)}>{show ? 'লুকান' : 'দেখুন'}</button>
            </div>
          </div>
        )}
        {m === 'in' && (
          <div className="text-right"><button type="button" className="text-sm font-semibold text-accent underline" onClick={() => switchTo('forgot')}>পাসওয়ার্ড ভুলে গেছেন?</button></div>
        )}
        {err && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{err}</p>}
        {msg && <p className="rounded-xl bg-success-soft p-3 text-sm text-success">{msg}</p>}
        <button disabled={busy} className={btn + ' w-full py-3 disabled:opacity-60'}>{busy ? 'অপেক্ষা করুন…' : isForgot ? 'রিসেট লিংক পাঠান' : m === 'in' ? 'লগইন করুন' : 'অ্যাকাউন্ট খুলুন'}</button>
        {!isForgot && (
          <>
            <div className="flex items-center gap-3 text-xs text-sub"><span className="h-px flex-1 bg-line" />অথবা<span className="h-px flex-1 bg-line" /></div>
            <button type="button" className="w-full rounded-xl border border-line bg-surface py-2.5 text-sm font-semibold text-main" onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}>🔵 Google দিয়ে লগইন</button>
          </>
        )}
        {isForgot && <button type="button" className="w-full text-sm font-semibold text-accent underline" onClick={() => switchTo('in')}>← লগইনে ফিরে যান</button>}
      </form>
    </AuthShell>
  );
}

function Main({ user }) {
  const [tab, setTab] = useState('home'), [areas, setAreas] = useState([]), [shops, setShops] = useState([]), [prods, setProds] = useState([]);
  const [q, setQ] = useState(''), [af, setAf] = useState(''), [modal, setModal] = useState(null);
  const [pending, setPending] = useState(0), [online, setOnline] = useState(true);
  const [role, setRole] = useState('staff'), [users, setUsers] = useState([]), [det, setDet] = useState(null), [visits, setVisits] = useState([]);
  const [perm, setPerm] = useState(''), [sa, setSa] = useState([]), [pos, setPos] = useState(null), [orders, setOrders] = useState([]), [pays, setPays] = useState([]), [view, setView] = useState('list'), [lf, setLf] = useState({}), [comp, setComp] = useState([]);
  const [proms, setProms] = useState([]), [pay, setPay] = useState(null), [targets, setTargets] = useState([]), [expenses, setExpenses] = useState([]), [brand, setBrand] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState(''), toastT = useRef(null);
  const notify = (msg) => { setToast(msg); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 4000); };
  const admin = true; // প্রত্যেকে নিজের ডেটার মালিক
  const load = async () => {
    const [a, s, p] = await Promise.all([
      supabase.from('areas').select('*').order('name'),
      supabase.from('shops').select('*,areas(name)').order('created_at', { ascending: false }),
      supabase.from('products').select('*').order('name'),
    ]);
    if (a.error || s.error || p.error) { try { const c = JSON.parse(localStorage.getItem('fc') || '{}'); setAreas(c.a || []); setShops(c.s || []); setProds(c.p || []); setVisits(c.v || []); setOrders(c.o || []); setPays(c.y || []); setComp(c.c || []); setProms(c.m || []); } catch {} return; }
    const vs = await supabase.from('visits').select('*').order('visited_on', { ascending: false }).limit(2000), vd = vs.data || [];
    const os = await supabase.from('orders').select('*').order('ordered_on', { ascending: false }).limit(2000), ys = await supabase.from('payments').select('*').limit(2000), od = os.data || [], yd = ys.data || [];
    const cs = await supabase.from('competitors').select('*').order('seen_on', { ascending: false }).limit(2000), cd = cs.data || [];
    const pm = await supabase.from('promises').select('*').order('promise_on'), pmd = pm.data || [];
    const tm = new Date().toLocaleDateString('en-CA').slice(0, 7), tg = await supabase.from('targets').select('*').eq('month', tm), tgd = tg.data || [];
    const ex = await supabase.from('expenses').select('*').order('spent_on', { ascending: false }), exd = ex.data || [];
    const br = await supabase.from('settings').select('*').eq('id', 1).maybeSingle();
    setAreas(a.data); setShops(s.data); setProds(p.data); setVisits(vd); setOrders(od); setPays(yd); setComp(cd); setProms(pmd); setTargets(tgd); setExpenses(exd); setBrand(br.data || null);
    try { localStorage.setItem('fc', JSON.stringify({ a: a.data, s: s.data, p: p.data, v: vd, o: od, y: yd, c: cd, m: pmd })); } catch {}
  };
  const flush = async () => {
    if (!navigator.onLine) return;
    const list = getQ(), rest = [];
    if (list.length) setSyncing(true);
    let failed = 0;
    for (const it of list) {
      let row = it.r, pend = it;
      if (it.pk) {
        try {
          const blob = await idbGet(it.pk);
          const url = blob ? await uploadBlob(blob, photoBucket(it.t)) : null;
          if (!url) { rest.push(it); continue; } // ছবি এখনো আপলোড হয়নি, পরে আবার চেষ্টা হবে
          row = { ...row, [it.pf]: url }; await idbDel(it.pk); pend = { t: it.t, r: row };
        } catch { rest.push(it); continue; }
      }
      const { error } = await supabase.from(pend.t).insert(row);
      if (error && NET.test(error.message)) rest.push(pend);
      else if (error) failed++;
    }
    putQ(rest); setPending(rest.length); setSyncing(false);
    if (failed) notify(`⚠️ ${failed}টি তথ্য সংরক্ষণ হয়নি, ফোনেই জমা আছে`);
    else if (list.length && !rest.length) notify(`✅ ${list.length}টি তথ্য সার্ভারে সংরক্ষণ হয়েছে`);
    if (list.length) load();
  };
  useEffect(() => {
    const on = () => { setOnline(navigator.onLine); flush(); }, pop = () => setDet(null);
    if (localStorage.getItem('fu') !== user.id) { ['fc', QK, 'fn', 'fp', 'fpay'].forEach((k) => localStorage.removeItem(k)); localStorage.setItem('fu', user.id); }
    setOnline(navigator.onLine); setPending(getQ().length); load(); loadMe(); loadPay(); flush();
    addEventListener('online', on); addEventListener('offline', on); addEventListener('popstate', pop);
    return () => { removeEventListener('online', on); removeEventListener('offline', on); removeEventListener('popstate', pop); };
  }, []);
  const has = (t, s) => t.toLowerCase().includes(s.toLowerCase());
  const fs = useMemo(() => shops.filter((x) => (!af || x.area_id === af) && (!lf.division || x.division === lf.division) && (!lf.district || x.district === lf.district) && (!lf.upazila || x.upazila === lf.upazila) && has(`${x.name} ${x.owner || ''} ${addr(x)}`, q)), [shops, q, af, lf]);
  const fp = useMemo(() => prods.filter((x) => has(`${x.name} ${x.brand || ''} ${x.category || ''}`, q)), [prods, q]);
  const today = new Date().toLocaleDateString('en-CA'), in7 = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA');
  const due = useMemo(() => {
    const seen = {}, out = [];
    visits.forEach((x) => { if (seen[x.shop_id]) return; seen[x.shop_id] = 1; const sh = shops.find((y) => y.id === x.shop_id); if (x.next_visit && sh) out.push({ s: sh, d: x.next_visit, mine: x.user_id }); });
    return out.sort((a, b) => a.d.localeCompare(b.d));
  }, [visits, shops]);
  const dueL = due.filter((x) => (admin || x.mine === user.id) && x.d <= in7);
  const shopDue = (id) => dueOfShop(id, orders, pays);
  const promL = useMemo(() => proms.filter((x) => !x.done && x.promise_on <= in7 && dueOfShop(x.shop_id, orders, pays) > 0).map((x) => ({ ...x, s: shops.find((y) => y.id === x.shop_id) })).filter((x) => x.s), [proms, shops, orders, pays]);
  useEffect(() => { setPerm(typeof Notification === 'undefined' ? 'na' : Notification.permission); }, []);
  useEffect(() => { if (perm === 'granted') subscribePush().catch(() => {}); }, [perm]);
  useEffect(() => {
    const n = dueL.filter((x) => x.d <= today).length;
    if (perm !== 'granted' || !n || localStorage.getItem('fn') === today) return;
    localStorage.setItem('fn', today);
    navigator.serviceWorker?.ready.then((r) => r.showNotification('ভিজিটের রিমাইন্ডার', { body: `${n}টি দোকানে আজ বা বকেয়া ভিজিট আছে`, icon: '/icon-192.png' }));
  }, [perm, dueL.length]);
  useEffect(() => {
    const n = promL.filter((x) => x.promise_on <= today).length;
    if (perm !== 'granted' || !n || localStorage.getItem('fp') === today) return;
    localStorage.setItem('fp', today);
    navigator.serviceWorker?.ready.then((r) => r.showNotification('বাকি আদায়ের রিমাইন্ডার', { body: `${n}টি দোকানের আদায়ের তারিখ আজ বা পার হয়ে গেছে`, icon: '/icon-192.png' }));
  }, [perm, promL.length]);
  const dupG = useMemo(() => (admin ? dupGroups(shops) : []), [shops, admin]);
  const dvf = DIV.find((x) => x[1] === lf.division), dsf = DIS.find((x) => x[2] === lf.district && x[1] === dvf?.[0]);
  const fsn = useMemo(() => pos ? fs.map((x) => ({ ...x, dist: x.lat != null && x.lng != null ? km(pos, x) : null })).sort((a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9)) : fs, [fs, pos]);
  const del = async (t, id) => { if (confirm(`এই ${F_LABEL[t] || 'তথ্য'}টি মুছে ফেলবেন? এটি ফিরিয়ে আনা যাবে না।`)) { const { error } = await supabase.from(t).delete().eq('id', id); if (error) notify('মুছতে ইন্টারনেট দরকার'); else { load(); return true; } } };
  const open = (k, row) => { history.pushState({ d: 1 }, ''); setDet({ k, row }); };
  const loadPay = async () => {
    const r = await supabase.from('user_settings').select('*').maybeSingle();
    if (!r.error) { setPay(r.data || {}); try { localStorage.setItem('fpay', JSON.stringify(r.data || {})); } catch {} }
    else { try { setPay(JSON.parse(localStorage.getItem('fpay') || '{}')); } catch {} }
  };
  const donePromise = async (id, v = true) => { const { error } = await supabase.from('promises').update({ done: v }).eq('id', id); if (error) notify('ইন্টারনেট দরকার'); else load(); };
  const loadMe = async () => {
    const m = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (m.data) setRole(m.data.role);
    { const u = await supabase.from('profiles').select('*').order('created_at'); setUsers(u.data || []); }
  };
  const F = {
    shops: ['দোকান', 'shops', [['name', 'দোকানের নাম *', 'text', 1], ['owner', 'মালিকের নাম'], ['phone', 'ফোন', 'tel'], ['grade', 'গ্রেড (ভিজিটের নিয়মিততা)', 'gr'], ['credit_limit', 'বাকির সর্বোচ্চ সীমা (৳, ঐচ্ছিক)', 'number'], ['division', 'ঠিকানা', 'bd'], ['district', '', 'hid'], ['upazila', '', 'hid'], ['village', '', 'hid'], ['address', 'বিস্তারিত (রাস্তা/বাড়ি/দোকান নং)'], ['lat', 'লোকেশন', 'gps'], ['lng', '', 'hid'], ['area_id', 'এলাকা', 'sel'], ['last_visit', 'সর্বশেষ ভিজিট', 'date'], ['visit_note', 'ভিজিট নোট'], ['signboard_url', 'দোকানের সাইনবোর্ডের ছবি (চেনার জন্য)', 'img']]],
    products: ['পণ্য', 'products', [['name', 'পণ্যের নাম *', 'text', 1], ['brand', 'ব্র্যান্ড'], ['category', 'ক্যাটাগরি'], ['price', 'দাম (৳)', 'number'], ['cost', 'ক্রয়মূল্য (৳) — লাভ-ক্ষতির হিসাবের জন্য', 'number'], ['unit', 'একক (পিস/কার্টন)'], ['stock', 'মজুদ (ঐচ্ছিক, সংখ্যা)', 'number'], ['barcode', 'বারকোড/QR কোড (ঐচ্ছিক)', 'bc'], ['image_url', 'পণ্যের ছবি', 'img'], ['note', 'নোট']]],
    areas: ['এলাকা', 'areas', [['name', 'এলাকার নাম *', 'text', 1]]],
    visits: ['ভিজিট', 'visits', [['shop_id', '', 'hid'], ['visited_on', 'ভিজিটের তারিখ', 'date', 1], ['note', 'ভিজিটের নোট (কী আলোচনা/অর্ডার হলো)'], ['next_visit', 'পরবর্তী ভিজিটের তারিখ (ঐচ্ছিক)', 'date'], ['photo_url', 'ভিজিটের ছবি', 'img'], ['lat', 'চেক-ইন', 'chk'], ['lng', '', 'hid'], ['dist_m', '', 'hid'], ['verified', '', 'hid']]],
    competitors: ['প্রতিযোগীর তথ্য', 'competitors', [['shop_id', '', 'hid'], ['brand', 'প্রতিযোগীর ব্র্যান্ড *', 'text', 1], ['product', 'পণ্য'], ['price', 'তাদের দাম (৳)', 'number'], ['seen_on', 'তারিখ', 'date'], ['note', 'নোট']]],
    promises: ['আদায়ের তারিখ', 'promises', [['shop_id', '', 'hid'], ['promise_on', 'কবে দেবে বলেছে *', 'date', 1], ['amount', 'কত টাকা দেবে বলেছে (৳, ঐচ্ছিক)', 'number'], ['note', 'নোট']]],
    payments: ['আদায়', 'payments', [['shop_id', '', 'hid'], ['amount', 'আদায়ের পরিমাণ (৳) *', 'number', 1], ['paid_on', 'তারিখ', 'date', 1], ['note', 'নোট']]],
  };
  const nav = [['home', 'হোম', '🏠'], ['shops', 'দোকান', '🏪'], ['prods', 'পণ্য', '📦'], ['rep', 'রিপোর্ট', '📊'], ['users', 'আমি', '👤']];
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="sticky top-0 z-10 rounded-b-3xl bg-navy-grad p-4 text-white shadow-[0_2px_20px_rgba(0,0,0,.3)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {brand?.brand_logo_url ? <img src={brand.brand_logo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover shadow-md" /> : <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gold-grad text-2xl shadow-md">🏪</div>}
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight">{brand?.brand_name || 'ফিল্ড মার্কেটিং'}</h1>
              <p className="truncate text-xs text-white/60">{user.email}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2"><ThemeSwitcher /><button className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20" onClick={async () => { ['fc', QK, 'fn', 'fu', 'fp', 'fpay'].forEach((k) => localStorage.removeItem(k)); await supabase.auth.signOut(); }}>লগআউট</button></div>
        </div>
        {(tab === 'shops' || tab === 'prods') && (
          <div className="mt-3 flex gap-2">
            <div className="relative flex-1"><input className={inp + ' text-main' + (q ? ' pr-8' : '')} placeholder="🔍 খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />{q && <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-sub" onClick={() => setQ('')}>✕</button>}</div>
            {tab === 'shops' && (
              <select className={inp + ' w-40 text-main'} value={af} onChange={(e) => setAf(e.target.value)}>
                <option value="">সব এলাকা</option>
                {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            )}
          </div>
        )}
      </header>
      {(pending > 0 || !online) && <p className="mx-4 mt-3 rounded-xl bg-warn-soft p-3 text-sm text-warn">{!online ? '📴 অফলাইন মোড। ' : syncing ? '🔄 সিঙ্ক হচ্ছে… ' : ''}{pending > 0 ? `${pending}টি তথ্য ইন্টারনেটের অপেক্ষায়, সংযোগ এলে নিজে থেকে সেভ হবে।` : 'নতুন তথ্য যোগ করলে ফোনে জমা থাকবে।'}</p>}
      {toast && <div className="fixed inset-x-0 bottom-20 z-40 mx-auto max-w-sm px-4"><p className="rounded-xl bg-ink px-4 py-2.5 text-center text-sm text-inverse shadow-lg">{toast}</p></div>}
      <main className="space-y-3 p-4">
        {tab === 'home' && (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[['দোকান', shops.length, 'bg-danger-soft text-danger border border-line'], ['পণ্য', prods.length, 'bg-warn-soft text-warn border border-line'], ['এলাকা', areas.length, 'bg-accent-soft text-accent border border-line']].map(([l, n, c]) => (
                <div key={l} className={`rounded-2xl p-4 ${c}`}><p className="text-3xl font-bold">{n}</p><p className="text-sm">{l}</p></div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setModal({ k: 'route' })}>🧭 আজকের রুট</button>
              <button className="rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setModal({ k: 'calendar' })}>📅 ক্যালেন্ডার</button>
              {admin && <button className="rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setModal({ k: 'import' })}>⬆️ Excel/CSV ইম্পোর্ট</button>}
            </div>
            {/* নতুন দোকান/পণ্য যোগ করার বাটন এখন দোকান ও পণ্য ট্যাবের ভাসমান + বাটনে আছে, এখানে আলাদা করে রাখা হয়নি (একই কাজের ডুপ্লিকেট এড়াতে) */}
            {admin && dupG.length > 0 && <button className="w-full rounded-xl border border-line bg-danger-soft p-3 text-sm font-semibold text-danger" onClick={() => setModal({ k: 'dups' })}>⚠️ {dupG.length}টি সম্ভাব্য ডুপ্লিকেট দোকান, দেখুন ও এক করুন</button>}
            {perm === 'default' && <button className="w-full rounded-xl bg-warn-soft p-3 text-sm text-warn" onClick={async () => setPerm(await Notification.requestPermission())}>🔔 রিমাইন্ডার চালু করুন (ভিজিট ও বাকি আদায়)</button>}
            {dueL.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-line bg-warn-soft p-3">
                <h2 className="font-bold text-warn">📅 ভিজিটের সময়</h2>
                {dueL.slice(0, 8).map(({ s: sh, d }) => (
                  <button key={sh.id} onClick={() => open('shops', sh)} className="flex w-full justify-between rounded-xl bg-surface p-3 text-left text-sm">
                    <span>{sh.name}</span><b className={d < today ? 'text-danger' : 'text-accent'}>{d < today ? 'বকেয়া · ' : d === today ? 'আজ · ' : ''}{d}</b>
                  </button>
                ))}
              </div>
            )}
            {promL.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-line bg-danger-soft p-3">
                <h2 className="font-bold text-danger">💰 বাকি আদায়ের তারিখ</h2>
                {promL.slice(0, 8).map((x) => (
                  <div key={x.id} className="flex items-center gap-2 rounded-xl bg-surface p-3 text-sm">
                    <button className="min-w-0 flex-1 text-left" onClick={() => open('shops', x.s)}>
                      <b className="block truncate">{x.s.name}</b>
                      <span className="text-xs text-sub">বাকি ৳{r2(shopDue(x.shop_id))}{x.amount ? ` · কথা দিয়েছে ৳${x.amount}` : ''}</span>
                    </button>
                    <b className={x.promise_on < today ? 'text-danger' : x.promise_on === today ? 'text-accent' : 'text-sub'}>{x.promise_on < today ? 'বকেয়া · ' : x.promise_on === today ? 'আজ · ' : ''}{x.promise_on}</b>
                    <button className="shrink-0 rounded-lg bg-accent-soft px-2 py-1 text-xs font-semibold text-accent" onClick={() => donePromise(x.id)}>✔ হয়েছে</button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {areas.map((a) => <button key={a.id} className="rounded-full bg-accent-soft px-3 py-1 text-sm text-accent" onClick={() => open('areas', a)}>{a.name}</button>)}
              <button className="rounded-full border border-dashed border-line px-3 py-1 text-sm text-sub" onClick={() => setModal({ k: 'areas' })}>+ এলাকা</button>
            </div>
            <h2 className="font-bold text-accent">সাম্প্রতিক দোকান</h2>
            {[...shops].sort((a, b) => (b.last_visit || '').localeCompare(a.last_visit || '')).slice(0, 5).map((s) => <Shop key={s.id} s={s} due={shopDue(s.id)} del={del} can={admin || s.created_by === user.id} edit={(r) => setModal({ k: 'shops', row: r })} open={(r) => open('shops', r)} visit={(r) => setModal({ k: 'visits', row: { slat: r.lat, slng: r.lng, shop_id: r.id, visited_on: today } })} />)}
            {!shops.length && (
              <div className="space-y-2 rounded-2xl border border-dashed border-line p-4 text-center">
                <p className="text-sm text-sub">{areas.length ? 'এখনো কোনো দোকান নেই।' : 'শুরু করতে প্রথমে একটা এলাকা, তারপর দোকান যোগ করুন।'}</p>
                <div className="flex justify-center gap-2">
                  {!areas.length && <button className="rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setModal({ k: 'areas' })}>+ এলাকা</button>}
                  <button className={btn} onClick={() => setModal({ k: 'shops' })}>+ প্রথম দোকান যোগ করুন</button>
                </div>
              </div>
            )}
            <p className="pt-4 text-center text-xs text-sub">ভার্সন ১৭ · নতুন ডিজাইন ও পাসওয়ার্ড রিসেট</p>
          </>
        )}
        {tab === 'rep' && <Report shops={shops} prods={prods} areas={areas} users={users} admin={admin} vlog={visits} orders={orders} pays={pays} comp={comp} me={user.id} targets={targets} expenses={expenses} onExpense={load} />}
        {tab === 'users' && <Users users={users} me={user.id} pay={pay} onPay={loadPay} onRestored={load} brand={brand} onBrand={load} />}
        {tab === 'shops' && (<><details className="rounded-xl border border-line bg-surface p-3" open={!!lf.division}>
            <summary className="cursor-pointer text-sm font-semibold text-accent">📍 বিভাগ / জেলা / উপজেলা অনুযায়ী ফিল্টার{lf.division ? ` (${[lf.division, lf.district, lf.upazila].filter(Boolean).join(' › ')})` : ''}</summary>
            <div className="mt-2 space-y-2">
              <select className={inp} value={lf.division || ''} onChange={(e) => setLf({ division: e.target.value })}><option value="">সব বিভাগ</option>{DIV.map((x) => <option key={x[0]} value={x[1]}>{x[1]}</option>)}</select>
              <select className={inp} disabled={!dvf} value={lf.district || ''} onChange={(e) => setLf({ division: lf.division, district: e.target.value })}><option value="">সব জেলা</option>{DIS.filter((x) => x[1] === dvf?.[0]).map((x) => <option key={x[0]} value={x[2]}>{x[2]}</option>)}</select>
              <select className={inp} disabled={!dsf} value={lf.upazila || ''} onChange={(e) => setLf({ ...lf, upazila: e.target.value })}><option value="">সব উপজেলা</option>{UPA.filter((x) => x[1] === dsf?.[0]).map((x) => <option key={x[0]} value={x[2]}>{x[2]}</option>)}</select>
              {lf.division && <button className="text-sm text-danger" onClick={() => setLf({})}>✖ ফিল্টার মুছুন</button>}
            </div>
          </details><button className="w-full rounded-xl bg-accent-soft p-2.5 text-sm font-semibold text-accent" onClick={() => pos ? setPos(null) : navigator.geolocation.getCurrentPosition((g) => setPos({ lat: g.coords.latitude, lng: g.coords.longitude }), () => alert('লোকেশনের অনুমতি দিন ও GPS চালু করুন'), { enableHighAccuracy: true, timeout: 15000 })}>{pos ? '✖ কাছের দোকান বন্ধ করুন' : '📍 কাছের দোকান আগে দেখান'}</button><button className="w-full rounded-xl bg-accent-soft p-2.5 text-sm font-semibold text-accent" onClick={() => setView(view === 'map' ? 'list' : 'map')}>{view === 'map' ? '📋 তালিকায় দেখুন' : '🗺️ ম্যাপে দেখুন'}</button><button className="w-full rounded-xl bg-accent-soft p-2.5 text-sm font-semibold text-accent" onClick={() => setModal({ k: 'bulkwa' })}>📤 বাল্ক ক্যাটালগ পাঠান</button>{view === 'map' && <MapView shops={fs} open={(x) => open('shops', x)} pos={pos} />}{(view === 'list' ? fsn : []).map((s) => <Shop key={s.id} s={s} due={shopDue(s.id)} del={del} can={admin || s.created_by === user.id} edit={(r) => setModal({ k: 'shops', row: r })} open={(r) => open('shops', r)} visit={(r) => setModal({ k: 'visits', row: { slat: r.lat, slng: r.lng, shop_id: r.id, visited_on: today } })} />)}{!fs.length && <p className="p-6 text-center text-sub">কোনো দোকান পাওয়া যায়নি।</p>}</>)}
        {tab === 'prods' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {fp.map((p) => (
              <div key={p.id} onClick={() => open('products', p)} className="cursor-pointer rounded-2xl border-l-4 border-warn bg-surface p-4 shadow-sm">{p.image_url && <img src={p.image_url} alt="" className="mb-2 h-32 w-full rounded-xl object-cover" />}
                <div className="flex items-start justify-between gap-2"><b className="min-w-0 truncate text-base">{p.name}</b><span className="shrink-0 font-bold text-danger">{p.price != null ? `৳${p.price}` : ''}</span></div>
                <p className="truncate text-sm text-sub">{[p.brand, p.category, p.unit].filter(Boolean).join(', ')}</p>
                {p.cost != null && p.price != null && <p className={`text-xs font-semibold ${p.price - p.cost < 0 ? 'text-danger' : 'text-accent'}`}>ক্রয় ৳{p.cost} · {p.price - p.cost < 0 ? 'ক্ষতি' : 'লাভ'} ৳{Math.abs(r2(p.price - p.cost))}/একক</p>}
                {p.stock != null && <p className={`text-xs font-semibold ${p.stock <= 10 ? 'text-danger' : 'text-accent'}`}>স্টক: {p.stock}{p.stock <= 10 ? ' (কম)' : ''}</p>}
                {p.note && <p className="mt-1 text-sm">{p.note}</p>}
                
              </div>
            ))}
            {!fp.length && <p className="p-6 text-center text-sub sm:col-span-2">কোনো পণ্য নেই।</p>}
          </div>
        )}
      </main>
      {(tab === 'shops' || (tab === 'prods' && admin)) && <button className={btn + ' fixed bottom-24 right-5 z-20 !rounded-full !px-5 !py-4 text-lg'} onClick={() => setModal({ k: tab === 'shops' ? 'shops' : 'products' })}>+</button>}
      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-3xl justify-around gap-1 rounded-t-3xl border-t border-line bg-surface p-2 shadow-[0_-2px_12px_rgba(0,0,0,.05)]">
        {nav.map(([k, l, i]) => (
          <button key={k} onClick={() => { setTab(k); setQ(''); }} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl py-2.5 transition ${tab === k ? 'bg-accent-grad font-bold text-on-accent shadow-md' : 'text-sub'}`}>
            <div className="text-2xl leading-none">{i}</div><span className="w-full truncate px-0.5 text-center text-xs">{l}</span>
          </button>
        ))}
      </nav>
      {det && <Detail det={det} shops={shops} prods={prods} areas={areas} admin={admin} canShop={(x) => admin || x.created_by === user.id} back={() => history.back()} edit={(k, row) => setModal({ k, row })} del={del} open={open} visits={visits} orders={orders} pays={pays} comp={comp} addComp={(r) => setModal({ k: 'competitors', row: { shop_id: r.id, seen_on: today } })} proms={proms} pay={pay} donePromise={donePromise} addPromise={(r) => setModal({ k: 'promises', row: { shop_id: r.id } })} users={users} me={user.id} addOrder={(r, items) => setModal({ k: 'order', row: { shop_id: r.id, prefill: items } })} addPay={(r) => setModal({ k: 'payments', row: { shop_id: r.id, paid_on: new Date().toLocaleDateString('en-CA') } })} addVisit={(r) => setModal({ k: 'visits', row: { slat: r.lat, slng: r.lng, shop_id: r.id, visited_on: new Date().toLocaleDateString('en-CA') } })} />}
      {modal?.k === 'dups' && <DupModal groups={dupG} areas={areas} visits={visits} orders={orders} onClose={() => setModal(null)} onDone={load} />}
      {modal?.k === 'route' && <RouteModal shops={shops} due={due.filter((x) => x.d <= today && (admin || x.mine === user.id))} onClose={() => setModal(null)} onOpen={(sh) => { setModal(null); open('shops', sh); }} />}
      {modal?.k === 'import' && <ImportModal areas={areas} shops={shops} onClose={() => setModal(null)} onSaved={load} />}
      {modal?.k === 'calendar' && <CalendarModal visits={visits} pays={pays} proms={proms} shops={shops} onOpen={(id) => { setModal(null); const sh = shops.find((x) => x.id === id); if (sh) open('shops', sh); }} onClose={() => setModal(null)} />}
      {modal?.k === 'order' && <OrderModal shop={modal.row.shop_id} shops={shops} pays={pays} prods={prods} orders={orders} prefill={modal.row.prefill} onClose={() => setModal(null)} onSaved={load} onQueued={() => setPending(getQ().length)} />}
      {modal?.k === 'bulkwa' && <BulkWaModal shops={fs} areas={areas} prods={prods} onClose={() => setModal(null)} />}
      {modal && !['order', 'import', 'dups', 'route', 'calendar', 'bulkwa'].includes(modal.k) && <Modal cfg={F[modal.k]} init={modal.row} areas={areas} shops={shops} onClose={() => setModal(null)} onSaved={load} onQueued={() => setPending(getQ().length)} />}
    </div>
  );
}

function Shop({ s, del, edit, open, can, visit, due }) {
  const overLimit = s.credit_limit != null && due != null && due > Number(s.credit_limit);
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div className="flex min-w-0 gap-2">{s.signboard_url && <img src={s.signboard_url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />}<div className="min-w-0"><b className="block cursor-pointer truncate text-base" onClick={() => open(s)}>{s.name}</b><p className="truncate text-sm text-sub">{s.owner}</p>{addr(s) && <p className="truncate text-sm text-sub">📍 {addr(s)}</p>}</div></div>
        <span className="flex shrink-0 flex-col items-end gap-1">{s.areas?.name && <span className="rounded-full bg-warn-soft px-3 py-1 text-xs font-semibold text-warn">{s.areas.name}</span>}{s.grade && <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">গ্রেড {s.grade}</span>}</span>
      </div>
      {s.dist != null && <p className="mt-1 text-xs font-semibold text-accent">📍 {s.dist < 1 ? `${Math.round(s.dist * 1000)} মিটার` : `${s.dist.toFixed(1)} কিমি`} দূরে</p>}
      {overLimit && <p className="mt-1 rounded-lg bg-danger-soft px-2 py-1 text-xs font-semibold text-danger">⚠️ ক্রেডিট লিমিট (৳{s.credit_limit}) ছাড়িয়ে বাকি ৳{r2(due)}</p>}
      {s.visit_note && <p className="mt-2 text-sm">{s.visit_note}{s.last_visit ? ` (${s.last_visit})` : ''}</p>}
      <div className="mt-3 flex gap-2 text-sm">
        {s.phone && <a className="rounded-lg bg-accent-grad px-3 py-1.5 text-on-accent" href={`tel:${s.phone}`}>📞 কল</a>}
        <button className="rounded-lg bg-accent-soft px-3 py-1.5 text-accent" onClick={() => visit(s)}>✅ ভিজিট</button><a className="rounded-lg bg-accent-soft px-3 py-1.5" target="_blank" rel="noreferrer" href={mapUrl(s)}>📍 ম্যাপ</a>
        {can && <span className="ml-auto flex gap-3"><button className="text-accent" onClick={() => edit(s)}>✏️ এডিট</button><button className="text-danger" onClick={() => del('shops', s.id)}>মুছুন</button></span>}
      </div>
    </div>
  );
}

function Modal({ cfg, areas, init, shops, onClose, onSaved, onQueued }) {
  const [title, table, fields] = cfg, id = init?.id, [v, setV] = useState(init || {}), [err, setErr] = useState(''), [pick, setPick] = useState(false), [scan, setScan] = useState(false), [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const row = {}, vv = { ...v };
    let pk = null, pf = null;
    if (v._file) {
      const field = (fields.find((f) => f[2] === 'img') || [])[0], bucket = photoBucket(table);
      if (navigator.onLine) {
        const u = await up(v._file, bucket);
        if (u) vv[field] = u;
        else { setErr('ছবি আপলোড হয়নি। ইন্টারনেট ও Storage সেটআপ দেখুন।'); setBusy(false); return; }
      } else {
        // অফলাইন: ছবি এখনই আপলোড না করে ফোনেই (IndexedDB) জমা রাখা হয়, সংযোগ এলে flush() আপলোড করবে
        try { const blob = await toJpeg(v._file); pk = crypto.randomUUID(); await idbPut(pk, blob); pf = field; }
        catch { setErr('ছবি প্রসেস করা যায়নি।'); setBusy(false); return; }
      }
    }
    fields.forEach(([k]) => { const x = vv[k]; if (x === '' || x == null) { if (id) row[k] = null; } else row[k] = x; });
    if (table === 'shops' && !id) { const d = dupOf(row, shops); if (d && !confirm(`"${d.name}" নামে বা ফোনে একই ধরনের দোকান আগে থেকেই আছে। তবুও নতুন যোগ করবেন?`)) { setBusy(false); return; } }
    const r = id ? await supabase.from(table).update(row).eq('id', id) : await supabase.from(table).insert(row);
    if (!r.error) { onSaved(); onClose(); return; }
    const off = !navigator.onLine || NET.test(r.error.message);
    if (off && !id) { putQ([...getQ(), { t: table, r: row, ...(pk ? { pk, pf } : {}) }]); onQueued(); onClose(); return; }
    setErr(off ? 'এডিট করতে ইন্টারনেট দরকার।' : r.error.message); setBusy(false);
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={save} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-accent">{id ? 'এডিট' : 'নতুন'} {title}</h2>
        {fields.map(([k, l, t, r]) => t === 'hid' ? null : t === 'bc' ? (
          <div key={k} className="flex gap-2"><input className={inp} placeholder={l} value={v.barcode || ''} onChange={(e) => setV({ ...v, barcode: e.target.value })} /><button type="button" className="shrink-0 rounded-xl bg-accent-soft px-3 text-lg" onClick={() => setScan(true)}>📷</button></div>
        ) : t === 'gr' ? (
          <select key={k} className={inp} value={v.grade || ''} onChange={(e) => setV({ ...v, grade: e.target.value })}><option value="">গ্রেড (ঐচ্ছিক)</option><option value="A">A — প্রতি ৭ দিনে ভিজিট</option><option value="B">B — প্রতি ১৫ দিনে ভিজিট</option><option value="C">C — প্রতি ৩০ দিনে ভিজিট</option></select>
        ) : t === 'bd' ? <AddrField key={k} v={v} setV={setV} shops={shops} /> : t === 'chk' ? (
          <div key={k} className="space-y-1"><button type="button" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => navigator.geolocation.getCurrentPosition((g) => { const c = { lat: g.coords.latitude, lng: g.coords.longitude }, d = v.slat != null ? Math.round(km(c, { lat: v.slat, lng: v.slng }) * 1000) : null; setV({ ...v, ...c, dist_m: d, verified: d == null ? null : d <= 150 }); }, () => setErr('লোকেশন পাওয়া যায়নি। অনুমতি দিন ও GPS চালু করুন।'), { enableHighAccuracy: true, timeout: 15000 })}>📍 চেক-ইন করুন</button>
            <p className="text-xs">{v.lat == null ? 'চেক-ইন না করলে ভিজিট "যাচাই হয়নি" থাকবে।' : v.dist_m == null ? 'চেক-ইন হয়েছে, তবে দোকানের লোকেশন সেভ নেই, তাই দূরত্ব যাচাই হয়নি।' : v.verified ? `✅ দোকান থেকে ${v.dist_m} মিটারের মধ্যে, যাচাইকৃত` : `⚠️ দোকান থেকে ${v.dist_m} মিটার দূরে`}</p></div>
        ) : t === 'gps' ? (
          <div key={k} className="flex flex-wrap items-center gap-2"><button type="button" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => navigator.geolocation.getCurrentPosition((g) => setV({ ...v, lat: g.coords.latitude, lng: g.coords.longitude }), () => setErr('লোকেশন পাওয়া যায়নি। অনুমতি দিন ও GPS চালু করুন।'), { enableHighAccuracy: true, timeout: 15000 })}>📍 বর্তমান লোকেশন সেভ করুন</button><button type="button" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => setPick(true)}>🗺️ ম্যাপে খুঁজে বসান</button><span className="text-xs text-sub">{v.lat != null ? `${Number(v.lat).toFixed(5)}, ${Number(v.lng).toFixed(5)}` : 'এখনো নেই'}</span></div>
        ) : t === 'img' ? (
          <div key={k}>{(v._filePrev || v[k]) && <img src={v._filePrev || v[k]} alt="" className="mb-2 h-24 rounded-xl object-cover" />}<input type="file" accept="image/*" className="text-sm" onChange={(e) => { const f = e.target.files[0]; setV({ ...v, _file: f, _filePrev: f ? URL.createObjectURL(f) : v._filePrev }); }} /></div>
        ) : t === 'sel' ? (
          <select key={k} className={inp} defaultValue={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })}>
            <option value="">{l} বেছে নিন</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        ) : (
          (NOTE_KEYS.includes(k) ? <VoiceInput key={k} value={v[k] || ''} onChange={(x) => setV({ ...v, [k]: x })} placeholder={l} /> : <label key={k} className="block text-xs text-sub">{t === 'date' && <span className="mb-1 block">{l}</span>}<input className={inp} type={t || 'text'} placeholder={l} required={!!r} defaultValue={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)
        ))}
        {err && <p className="text-sm text-danger">{err}</p>}
        <div className="flex gap-2"><button disabled={busy} className={btn + ' flex-1 disabled:opacity-60'}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}</button><button type="button" className="rounded-xl bg-alt px-4" onClick={onClose}>বাতিল</button></div>
      </form>
      {pick && <MapPicker q0={[v.name, v.village, v.upazila, v.district].filter(Boolean).join(' ')} init={v.lat != null ? { lat: Number(v.lat), lng: Number(v.lng) } : null} onClose={() => setPick(false)} onPick={(lat, lng) => { setV({ ...v, lat, lng }); setPick(false); }} />}
      {scan && <Scanner onCode={(c) => { setV({ ...v, barcode: c }); setScan(false); }} onClose={() => setScan(false)} />}
    </div>
  );
}

function Bars({ title, data }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="mb-3 font-bold text-accent">{title}</h3>
      {data.length ? data.map(([l, n]) => (
        <div key={l} className="mb-2">
          <div className="flex justify-between text-sm"><span>{l}</span><b>{n}</b></div>
          <div className="h-3 rounded-full bg-accent-soft"><div className="h-3 rounded-full bg-accent" style={{ width: `${(n / max) * 100}%` }} /></div>
        </div>
      )) : <p className="text-sm text-sub">এখনো তথ্য নেই।</p>}
    </div>
  );
}

function AgingCard({ shops, orders, pays }) {
  const { tot, byShop } = useMemo(() => agingOf(shops, orders, pays), [shops, orders, pays]);
  const total = tot.d7 + tot.d15 + tot.d30 + tot.d30p;
  const buckets = [['d7', '০–৭ দিন', 'text-accent', 'bg-accent-soft', 'bg-accent'], ['d15', '৮–১৫ দিন', 'text-warn', 'bg-warn-soft', 'bg-warn'], ['d30', '১৬–৩০ দিন', 'text-orange-600', 'bg-orange-100', 'bg-orange-500'], ['d30p', '৩০+ দিন', 'text-danger', 'bg-danger-soft', 'bg-danger']];
  const worst = Object.entries(byShop).filter(([, b]) => b.d30p > 0).map(([id, b]) => [id, b.d30p]).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const nmOf = (id) => shops.find((s) => s.id === id)?.name || 'অজানা';
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent">⏳ বাকির এজিং রিপোর্ট</h3>
      <p className="text-xs text-sub">মোট বাকি ৳{r2(total)} — কত দিন ধরে বকেয়া আছে তা অনুযায়ী ভাগ করা হলো</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {buckets.map(([k, label, text, soft]) => (
          <div key={k} className={`rounded-xl p-3 text-center ${soft}`}>
            <p className={`text-lg font-bold ${text}`}>৳{r2(tot[k])}</p>
            <p className="text-xs">{label}</p>
          </div>
        ))}
      </div>
      {total > 0 && (
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-alt">
          {buckets.map(([k, , , , bar]) => tot[k] > 0 ? <div key={k} className={bar} style={{ width: `${(tot[k] / total) * 100}%` }} /> : null)}
        </div>
      )}
      {worst.length > 0 && (
        <div className="mt-3">
          <h4 className="text-sm font-bold text-danger">🚨 সবচেয়ে বেশিদিন (৩০+) ধরে বাকি</h4>
          <ul className="mt-1 list-disc pl-5 text-sm">{worst.map(([id, amt]) => <li key={id}>{nmOf(id)} — ৳{r2(amt)}</li>)}</ul>
        </div>
      )}
      {!total && <p className="mt-2 text-sm text-sub">এখন কোনো বাকি নেই। 🎉</p>}
    </div>
  );
}

function CommissionCard({ users, orders, targets, expenses = [], me, admin }) {
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const rows = (admin ? users : users.filter((u) => u.id === me)).map((u) => {
    const sales = orders.filter((o) => o.user_id === u.id && o.ordered_on.startsWith(m)).reduce((a, o) => a + Number(o.total), 0);
    const t = targets.find((x) => x.user_id === u.id) || {};
    const hit = t.sales && sales >= Number(t.sales);
    const commission = r2(sales * (Number(t.commission_rate) || 0) / 100 + (hit ? Number(t.bonus) || 0 : 0));
    const expense = r2(expenses.filter((x) => x.user_id === u.id && x.spent_on.startsWith(m)).reduce((a, x) => a + Number(x.amount), 0));
    return { id: u.id, name: nm(u.id), sales, rate: Number(t.commission_rate) || 0, bonus: hit ? Number(t.bonus) || 0 : 0, commission, expense, net: r2(commission - expense), hasRate: t.commission_rate != null };
  }).filter((r) => r.hasRate || r.sales > 0 || r.expense > 0).sort((a, b) => b.net - a.net);
  const totalPayable = r2(rows.reduce((a, r) => a + r.commission, 0)), totalExpense = r2(rows.reduce((a, r) => a + r.expense, 0));
  if (!rows.length) return null;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between"><h3 className="font-bold text-accent">💵 কমিশন ও খরচ — {m}</h3>{admin && <span className="text-right text-xs text-sub">কমিশন ৳{totalPayable}<br />খরচ ৳{totalExpense}</span>}</div>
      <div className="mt-2 space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-xl bg-alt p-3 text-sm">
            <span className="min-w-0 truncate pr-2">{r.name}<span className="block text-xs text-sub">বিক্রি ৳{r.sales} · কমিশন ৳{r.commission}{r.expense ? ` · খরচ ৳${r.expense}` : ''}</span></span>
            <b className={`shrink-0 ${r.net < 0 ? 'text-danger' : 'text-accent'}`}>নিট ৳{r.net}</b>
          </div>
        ))}
      </div>
      {!admin && <p className="mt-2 text-xs text-sub">কমিশনের হার ও বোনাস মালিক/অ্যাডমিন সেট করেন ("আমি" ট্যাবে — এখনো সেট না থাকলে ০ দেখাবে)। নিট = কমিশন − খরচ।</p>}
    </div>
  );
}

function ExpenseLog({ expenses, me, onChange }) {
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA')), [cat, setCat] = useState('যাতায়াত'), [amt, setAmt] = useState(''), [note, setNote] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const mine = expenses.filter((x) => x.user_id === me && x.spent_on.startsWith(m)).sort((a, b) => b.spent_on.localeCompare(a.spent_on));
  const total = r2(mine.reduce((a, x) => a + Number(x.amount), 0));
  const add = async () => {
    if (!Number(amt) || Number(amt) <= 0) return setMsg('সঠিক পরিমাণ দিন');
    setBusy(true);
    const { error } = await supabase.from('expenses').insert({ user_id: me, spent_on: date, category: cat, amount: Number(amt), note: note || null });
    setBusy(false);
    if (error) return setMsg(NET.test(error.message) ? 'সেভ করতে ইন্টারনেট দরকার' : error.message);
    setAmt(''); setNote(''); setMsg(''); onChange();
  };
  const del = async (id) => { if (!confirm('এই খরচ মুছে দেবেন?')) return; await supabase.from('expenses').delete().eq('id', id); onChange(); };
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between"><h3 className="font-bold text-accent">🧾 যাতায়াত/জ্বালানি খরচ</h3><b className="text-accent">এই মাসে ৳{total}</b></div>
      <div className="flex gap-2">
        <input className={inp} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <select className={inp + ' !w-28 shrink-0'} value={cat} onChange={(e) => setCat(e.target.value)}>{['যাতায়াত', 'জ্বালানি', 'খাবার', 'অন্যান্য'].map((c) => <option key={c} value={c}>{c}</option>)}</select>
      </div>
      <div className="flex gap-2">
        <input className={inp} type="number" placeholder="পরিমাণ ৳" value={amt} onChange={(e) => setAmt(e.target.value)} />
        <input className={inp} placeholder="নোট (ঐচ্ছিক)" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      {msg && <p className="text-sm text-danger">{msg}</p>}
      <button className={btn + ' w-full'} onClick={add} disabled={busy}>খরচ যোগ করুন</button>
      {mine.length > 0 && (
        <div className="max-h-48 space-y-1 overflow-auto">
          {mine.map((x) => (
            <div key={x.id} className="flex items-center justify-between rounded-lg bg-alt p-2 text-sm">
              <span className="min-w-0 truncate">{x.spent_on} · {x.category}{x.note ? ` — ${x.note}` : ''}</span>
              <span className="flex shrink-0 items-center gap-2"><b>৳{x.amount}</b><button type="button" className="text-danger" onClick={() => del(x.id)}>✕</button></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TrendChart({ title, data }) {
  const w = 320, h = 140, padL = 8, padR = 8, padT = 20, padB = 20;
  const max = Math.max(1, ...data.map((d) => d[1]));
  const innerW = w - padL - padR, innerH = h - padT - padB;
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;
  const pts = data.map((d, i) => [padL + i * step, padT + innerH - (d[1] / max) * innerH]);
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = pts.length ? `${path} L${pts[pts.length - 1][0].toFixed(1)},${padT + innerH} L${pts[0][0].toFixed(1)},${padT + innerH} Z` : '';
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="mb-1 font-bold text-accent">{title}</h3>
      {data.some((d) => d[1] > 0) ? (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: 150 }}>
          <path d={area} fill="var(--accent-soft)" />
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
          {pts.map((p, i) => (
            <g key={i}>
              <circle cx={p[0]} cy={p[1]} r="3.5" fill="var(--accent)" />
              <text x={p[0]} y={Math.max(10, p[1] - 8)} fontSize="9" textAnchor="middle" fill="var(--text-primary)">{data[i][1]}</text>
              <text x={p[0]} y={h - 4} fontSize="9" textAnchor="middle" fill="var(--text-secondary)">{data[i][0]}</text>
            </g>
          ))}
        </svg>
      ) : <p className="text-sm text-sub">এখনো পর্যাপ্ত বিক্রি নেই।</p>}
    </div>
  );
}

function AnalyticsCard({ orders, prods, shops }) {
  const trend = useMemo(() => {
    const ms = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return d.toLocaleDateString('en-CA').slice(0, 7); });
    return ms.map((mo) => [mo.slice(5), r2(orders.filter((o) => o.ordered_on.startsWith(mo)).reduce((a, o) => a + Number(o.total), 0))]);
  }, [orders]);
  const { topProdRev, topProdQty, topShopRev } = useMemo(() => {
    const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
    const mOrders = orders.filter((o) => o.ordered_on.startsWith(m));
    const byProdRev = {}, byProdQty = {}, byShopRev = {};
    mOrders.forEach((o) => {
      byShopRev[o.shop_id] = (byShopRev[o.shop_id] || 0) + Number(o.total);
      (o.items || []).forEach((i) => { byProdRev[i.name] = (byProdRev[i.name] || 0) + Number(i.qty) * Number(i.price); byProdQty[i.name] = (byProdQty[i.name] || 0) + Number(i.qty); });
    });
    return {
      topProdRev: Object.entries(byProdRev).map(([n, v]) => [n, r2(v)]).sort((a, b) => b[1] - a[1]).slice(0, 6),
      topProdQty: Object.entries(byProdQty).sort((a, b) => b[1] - a[1]).slice(0, 6),
      topShopRev: Object.entries(byShopRev).map(([id, v]) => [shops.find((x) => x.id === id)?.name || 'অজানা', r2(v)]).sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }, [orders, shops]);
  return (
    <>
      <TrendChart title="📈 গত ৬ মাসের বিক্রির ট্রেন্ড (৳)" data={trend} />
      {topProdRev.length > 0 && <Bars title="এই মাসের টপ পণ্য (বিক্রি ৳)" data={topProdRev} />}
      {topProdQty.length > 0 && <Bars title="এই মাসের টপ পণ্য (পরিমাণ)" data={topProdQty} />}
      {topShopRev.length > 0 && <Bars title="এই মাসের টপ দোকান (বিক্রি ৳)" data={topShopRev} />}
    </>
  );
}

function Report({ shops, prods, areas, users, admin, vlog, orders, pays, comp, me, targets = [], expenses = [], onExpense }) {
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const compCount = Object.entries(comp.reduce((m, c) => { const b = String(c.brand || '').trim(); if (b) m[b] = (m[b] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const byDist = Object.entries(shops.reduce((m, x) => { if (x.district) m[x.district] = (m[x.district] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const dueOf = (id) => orders.filter((o) => o.shop_id === id).reduce((a, o) => a + Number(o.total) - Number(o.paid || 0), 0) - pays.filter((y) => y.shop_id === id).reduce((a, y) => a + Number(y.amount), 0);
  const monthSales = orders.filter((o) => o.ordered_on.startsWith(m)).reduce((a, o) => a + Number(o.total), 0);
  const monthProfit = orders.filter((o) => o.ordered_on.startsWith(m)).reduce((a, o) => a + orderProfit(o, prods).profit, 0);
  const dues = shops.map((x) => [x.name, dueOf(x.id)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const totalDue = dues.reduce((a, x) => a + x[1], 0), topDue = dues.slice(0, 8);
  const pdf = () => {
    const tb = (t, rows) => `<h3>${t}</h3><table>${rows.length ? rows.map((r) => `<tr><td>${esc(r[0])}</td><td class="r">${bn(r[1])}</td></tr>`).join('') : '<tr><td>তথ্য নেই</td></tr>'}</table>`;
    const mv = vlog.filter((x) => x.visited_on.startsWith(m));
    openPrint(`<h2>মাসিক রিপোর্ট — ${bn(m)}</h2><p>এই মাসের বিক্রি: <b>৳${bn(monthSales)}</b> · এই মাসের আনুমানিক লাভ: <b>৳${bn(r2(monthProfit))}</b> · মোট বাকি: <b>৳${bn(totalDue)}</b><br>এই মাসের ভিজিট: <b>${bn(mv.length)}</b> (যাচাইকৃত ${bn(mv.filter((x) => x.verified).length)}) · মোট দোকান: ${bn(shops.length)}</p>` + tb('সবচেয়ে বেশি বাকি (৳)', topDue) + tb('এলাকা অনুযায়ী দোকান', byArea) + tb('জেলা অনুযায়ী দোকান', byDist) + tb('ভিজিট বকেয়া (গ্রেড অনুযায়ী)', stale.slice(0, 20).map((x) => [x.name, x.last_visit || '—'])));
  };
  const cnt = (list, key = 'created_by') => { const m = {}; list.forEach((x) => { const n = nm(x[key]); m[n] = (m[n] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const xlsxProducts = async () => {
    const XLSX = await import('xlsx');
    const rows = [['পণ্য', 'ব্র্যান্ড', 'ক্যাটাগরি', 'দাম', 'ক্রয়মূল্য', 'লাভ/একক', 'একক', 'মজুদ', 'নোট'],
      ...prods.map((x) => [x.name, x.brand || '', x.category || '', x.price ?? '', x.cost ?? '', x.price != null && x.cost != null ? r2(x.price - x.cost) : '', x.unit || '', x.stock ?? '', x.note || ''])];
    const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [18, 14, 14, 10, 12, 10, 10, 8, 24].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'পণ্য');
    XLSX.writeFile(wb, 'products.xlsx');
  };
  const byArea = areas.map((a) => [a.name, shops.filter((s) => s.area_id === a.id).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  const cats = {}; prods.forEach((p) => { const c = p.category || 'অন্যান্য'; cats[c] = (cats[c] || 0) + 1; });
  const days = [...Array(7)].map((_, i) => new Date(Date.now() - (6 - i) * 864e5).toLocaleDateString('en-CA'));
  const visits = days.map((d) => [d.slice(5), vlog.filter((x) => x.visited_on === d).length]);
  const lim = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA');
  const stale = shops.filter(overdue);
  const xlsxReport = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const sum = XLSX.utils.aoa_to_sheet([
      ['মাসিক রিপোর্ট', m], [], ['এই মাসের বিক্রি (৳)', monthSales], ['এই মাসের আনুমানিক লাভ (৳)', r2(monthProfit)],
      ['মোট বাকি (৳)', totalDue], ['মোট দোকান', shops.length], ['মোট পণ্য', prods.length],
    ]); sum['!cols'] = [{ wch: 26 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, sum, 'সারাংশ');
    const shRows = [['দোকান', 'মালিক', 'ফোন', 'ঠিকানা', 'এলাকা', 'গ্রেড', 'সর্বশেষ ভিজিট', 'বর্তমান বাকি', 'নোট'],
      ...shops.map((s) => [s.name, s.owner || '', s.phone || '', addr(s), s.areas?.name || '', s.grade || '', s.last_visit || '', dueOf(s.id), s.visit_note || ''])];
    const shWs = XLSX.utils.aoa_to_sheet(shRows); shWs['!cols'] = [20, 16, 14, 26, 14, 6, 12, 12, 24].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, shWs, 'দোকান');
    if (dues.length) {
      const dWs = XLSX.utils.aoa_to_sheet([['দোকান', 'বাকি (৳)'], ...dues]); dWs['!cols'] = [{ wch: 24 }, { wch: 12 }];
      XLSX.utils.book_append_sheet(wb, dWs, 'বাকি তালিকা');
    }
    XLSX.writeFile(wb, `monthly-report-${m}.xlsx`);
  };
  return (
    <div className="space-y-3">
      <h2 className="font-bold text-accent">এই মাসের সারাংশ</h2>
      <MyTarget vlog={vlog} orders={orders} me={me} />
      <ExpenseLog expenses={expenses} me={me} onChange={onExpense} />
      <CommissionCard users={users} orders={orders} targets={targets} expenses={expenses} me={me} admin={admin} />
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl border border-line bg-accent-soft p-3"><p className="text-xl font-bold text-accent">৳{monthSales}</p><p className="text-xs">এই মাসের বিক্রি</p></div>
        <div className="rounded-2xl border border-line bg-danger-soft p-3"><p className="text-xl font-bold text-danger">৳{totalDue}</p><p className="text-xs">মোট বাকি</p></div>
      </div>
      <ProfitCard orders={orders} prods={prods} shops={shops} />
      <AgingCard shops={shops} orders={orders} pays={pays} />
      <h2 className="pt-2 font-bold text-accent">বিশ্লেষণ</h2>
      <AnalyticsCard orders={orders} prods={prods} shops={shops} />
      <Bars title="সবচেয়ে বেশি বাকি (৳)" data={topDue} />
      <Bars title="এলাকা অনুযায়ী দোকান" data={byArea} />
      <Bars title="জেলা অনুযায়ী দোকান" data={byDist} />
      <Bars title="প্রতিযোগী ব্র্যান্ড (কতবার দেখা গেছে)" data={compCount} />
      <Bars title="গত ৭ দিনের ভিজিট" data={visits} />
      <Bars title="ক্যাটাগরি অনুযায়ী পণ্য" data={Object.entries(cats).sort((a, b) => b[1] - a[1])} />
      {(prods.some((x) => x.stock != null && x.stock <= 10) || stale.length > 0) && <h2 className="pt-2 font-bold text-accent">সতর্কতা</h2>}
      {prods.some((x) => x.stock != null && x.stock <= 10) && <div className="rounded-2xl border border-line bg-danger-soft p-4"><h3 className="font-bold text-danger">📦 স্টক কম ({prods.filter((x) => x.stock != null && x.stock <= 10).length}টি)</h3><ul className="mt-2 list-disc pl-5 text-sm">{prods.filter((x) => x.stock != null && x.stock <= 10).slice(0, 10).map((x) => <li key={x.id}>{x.name}: {x.stock}</li>)}</ul></div>}
      <div className="rounded-2xl border border-line bg-warn-soft p-4">
        <h3 className="font-bold text-warn">ভিজিট বকেয়া (গ্রেড অনুযায়ী): {stale.length}টি</h3>
        <ul className="mt-2 list-disc pl-5 text-sm">{stale.slice(0, 8).map((x) => <li key={x.id}>{x.name}</li>)}</ul>
      </div>
      <h2 className="pt-2 font-bold text-accent">রিপোর্ট ডাউনলোড</h2>
      <button className={btn + ' w-full'} onClick={pdf}>🖨️ মাসিক রিপোর্ট PDF</button>
      <button className={btn + ' w-full'} onClick={xlsxReport}>⬇️ মাসিক রিপোর্ট Excel (.xlsx)</button>
      {admin && <button className={btn + ' w-full'} onClick={xlsxProducts}>⬇️ পণ্যের তালিকা Excel (.xlsx)</button>}
    </div>
  );
}

function ProfitCard({ orders, prods, shops }) {
  const [per, setPer] = useState('m');
  const cur = new Date().toLocaleDateString('en-CA').slice(0, 7), pd = new Date(); pd.setDate(1); pd.setMonth(pd.getMonth() - 1);
  const prev = pd.toLocaleDateString('en-CA').slice(0, 7);
  const list = orders.filter((o) => per === 'a' || o.ordered_on.startsWith(per === 'm' ? cur : prev));
  let sales = 0, rev = 0, cost = 0, disc = 0, miss = 0, neg = 0; const byP = {}, byS = {};
  list.forEach((o) => {
    sales += Number(o.total);
    const g = orderProfit(o, prods); rev += g.rev; cost += g.cost; disc += g.disc; if (g.miss) miss++; if (g.rev > 0 && g.profit < 0) neg++;
    (o.items || []).forEach((i) => { const c = costOf(i, prods); if (c == null) return; byP[i.name] = (byP[i.name] || 0) + Number(i.qty) * (Number(i.price) - c); });
    if (g.rev > 0) byS[o.shop_id] = (byS[o.shop_id] || 0) + g.profit;
  });
  const profit = rev - cost - disc, base = rev - disc, mg = base > 0 ? (profit / base) * 100 : 0;
  const pe = Object.entries(byP).map(([n, v]) => [n, r2(v)]), top = pe.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6), loss = pe.filter((x) => x[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 6);
  const shopP = Object.entries(byS).map(([id, v]) => [shops.find((x) => x.id === id)?.name || 'অজানা', r2(v)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between"><h3 className="font-bold text-accent">💹 লাভ-ক্ষতি</h3>
        <select className="rounded-lg border border-line bg-alt px-2 py-1 text-sm" value={per} onChange={(e) => setPer(e.target.value)}><option value="m">এই মাস</option><option value="p">গত মাস</option><option value="a">সব সময়</option></select></div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-accent-soft p-2"><p className="font-bold text-accent">৳{r2(sales)}</p><p className="text-xs">বিক্রি</p></div>
        <div className="rounded-xl bg-warn-soft p-2"><p className="font-bold text-warn">৳{r2(cost)}</p><p className="text-xs">ক্রয়মূল্য</p></div>
        <div className={`rounded-xl p-2 ${profit < 0 ? 'bg-danger-soft' : 'bg-accent-soft'}`}><p className={`font-bold ${profit < 0 ? 'text-danger' : 'text-accent'}`}>৳{Math.abs(r2(profit))}</p><p className="text-xs">{profit < 0 ? 'ক্ষতি' : 'লাভ'}{base > 0 ? ` · ${mg.toFixed(1)}%` : ''}</p></div>
      </div>
      {rev === 0 && <p className="text-xs text-sub">পণ্যে ক্রয়মূল্য দিলে এখানে লাভ-ক্ষতি দেখা যাবে। নতুন অর্ডারে ক্রয়মূল্য নিজে থেকে জমা হয়।</p>}
      {miss > 0 && <p className="rounded-lg bg-warn-soft p-2 text-xs text-warn">⚠️ {miss}টি অর্ডারের কিছু পণ্যে ক্রয়মূল্য নেই, সেগুলো লাভের হিসাবে ধরা হয়নি।</p>}
      {neg > 0 && <p className="rounded-lg bg-danger-soft p-2 text-xs text-danger">⚠️ {neg}টি অর্ডারে ক্ষতি হয়েছে।</p>}
      {top.length > 0 && <Bars title="সবচেয়ে লাভজনক পণ্য (৳, ছাড়ের আগে)" data={top} />}
      {loss.length > 0 && <div className="rounded-xl border border-line bg-danger-soft p-3"><h4 className="text-sm font-bold text-danger">ক্ষতিতে বিক্রি হওয়া পণ্য</h4><ul className="mt-1 list-disc pl-5 text-sm">{loss.map(([n, v]) => <li key={n}>{n}: ক্ষতি ৳{Math.abs(v)}</li>)}</ul></div>}
      {shopP.length > 0 && <Bars title="দোকান অনুযায়ী লাভ (৳)" data={shopP} />}
    </div>
  );
}

const IDB_N = 'fieldq', IDB_S = 'photos';
function idbOpen() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(IDB_N, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(IDB_S);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbPut(key, val) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction(IDB_S, 'readwrite'); tx.objectStore(IDB_S).put(val, key); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }
async function idbGet(key) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction(IDB_S, 'readonly'); const rq = tx.objectStore(IDB_S).get(key); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); }); }
async function idbDel(key) { try { const db = await idbOpen(); return new Promise((res) => { const tx = db.transaction(IDB_S, 'readwrite'); tx.objectStore(IDB_S).delete(key); tx.oncomplete = () => res(); tx.onerror = () => res(); }); } catch { return null; } }
const photoBucket = (table) => (table === 'visits' ? 'visit-photos' : table === 'shops' ? 'shop-photos' : 'product-images');
async function toJpeg(file) {
  const img = await createImageBitmap(file), sc = Math.min(1, 800 / img.width), c = document.createElement('canvas');
  c.width = img.width * sc; c.height = img.height * sc; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
}
async function uploadBlob(blob, bucket) {
  try {
    const path = `${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg' });
    return error ? null : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  } catch { return null; }
}
async function up(file, bucket = 'product-images') {
  try { const blob = await toJpeg(file); return await uploadBlob(blob, bucket); } catch { return null; }
}

function Detail({ det, shops, prods, areas, admin, canShop, back, edit, del, open, visits, orders, pays, comp, addComp, users, me, addVisit, addOrder, addPay, proms, pay, donePromise, addPromise }) {
  const { k } = det, row = ({ shops, products: prods, areas }[k]).find((x) => x.id === det.row.id) || det.row;
  const can = k === 'shops' ? canShop(row) : admin;
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const vs = visits.filter((x) => x.shop_id === row.id);
  const [dTab, setDTab] = useState('visits');
  useEffect(() => setDTab('visits'), [row.id]);
  const os = orders.filter((o) => o.shop_id === row.id), ps = pays.filter((y) => y.shop_id === row.id);
  const due = os.reduce((a, o) => a + Number(o.total) - Number(o.paid || 0), 0) - ps.reduce((a, y) => a + Number(y.amount), 0);
  const mp = proms.filter((p) => p.shop_id === row.id).sort((a, b) => Number(a.done) - Number(b.done) || a.promise_on.localeCompare(b.promise_on)), nextP = mp.find((p) => !p.done);
  const pf = os.reduce((a, o) => a + orderProfit(o, prods).profit, 0), sold = os.reduce((a, o) => a + Number(o.total), 0), anyCost = os.some((o) => orderProfit(o, prods).rev > 0);
  const cs = comp.filter((c) => c.shop_id === row.id);
  const info = k === 'shops'
    ? [['মালিক', row.owner], ['ফোন', row.phone], ['বিভাগ', row.division], ['জেলা', row.district], ['উপজেলা', row.upazila], ['গ্রাম/মহল্লা', row.village], ['বিস্তারিত ঠিকানা', row.address], ['এলাকা', row.areas?.name], ['গ্রেড', row.grade ? `${row.grade} (প্রতি ${ivl(row.grade)} দিনে ভিজিট)` : ''], ['লোকেশন', row.lat != null ? `${Number(row.lat).toFixed(5)}, ${Number(row.lng).toFixed(5)}` : ''], ['সর্বশেষ ভিজিট', row.last_visit], ['নোট', row.visit_note], ['পরবর্তী ভিজিট', vs[0]?.next_visit]]
    : k === 'products'
      ? [['ব্র্যান্ড', row.brand], ['ক্যাটাগরি', row.category], ['দাম', row.price != null ? `৳${row.price}` : ''], ['ক্রয়মূল্য', row.cost != null ? `৳${row.cost}` : ''], ['লাভ/একক', row.cost != null && row.price != null ? `৳${r2(row.price - row.cost)}` : ''], ['একক', row.unit], ['স্টক', row.stock != null ? String(row.stock) : ''], ['বারকোড', row.barcode], ['নোট', row.note]]
      : [['দোকানের সংখ্যা', shops.filter((x) => x.area_id === row.id).length]];
  return (
    <div className="bg-page fixed inset-0 z-20 overflow-auto">
      <div className="mx-auto max-w-3xl space-y-3 p-4 pb-10">
        <button className="font-semibold text-accent" onClick={back}>← ফিরে যান</button>
        {k === 'products' && row.image_url && <img src={row.image_url} alt={row.name} className="max-h-72 w-full rounded-2xl object-cover" />}
        {k === 'shops' && row.signboard_url && <img src={row.signboard_url} alt={row.name} className="max-h-72 w-full rounded-2xl object-cover" />}
        <h1 className="text-2xl font-bold text-accent">{row.name}</h1>
        <dl className="space-y-2 rounded-2xl border border-line bg-surface p-4 text-sm">
          {info.filter((x) => x[1] !== '' && x[1] != null).map(([l, x]) => <div key={l} className="flex justify-between gap-4"><dt className="text-sub">{l}</dt><dd className="text-right font-medium">{x}</dd></div>)}
        </dl>
        {k === 'shops' && <div className="flex gap-2">{row.phone && <a className={btn} href={`tel:${row.phone}`}>📞 কল</a>}<a className="rounded-xl bg-accent-soft px-4 py-2.5" target="_blank" rel="noreferrer" href={mapUrl(row)}>📍 ম্যাপ</a></div>}
        {k === 'shops' && (
          <div className="flex gap-1 overflow-x-auto rounded-2xl bg-alt p-1 text-sm">
            {[['visits', `🧭 ভিজিট (${vs.length})`], ['money', '💰 অর্ডার ও বাকি'], ['comp', `🔍 প্রতিযোগী (${cs.length})`]].map(([key, label]) => (
              <button key={key} type="button" onClick={() => setDTab(key)} className={`relative flex-1 whitespace-nowrap rounded-xl px-3 py-2 font-semibold transition ${dTab === key ? 'bg-surface text-accent shadow-sm' : 'text-sub'}`}>
                {label}{key === 'money' && due > 0 && <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-danger" />}
              </button>
            ))}
          </div>
        )}
        {k === 'shops' && dTab === 'visits' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h2 className="font-bold text-accent">ভিজিট লগ ({vs.length})</h2><button className={btn + ' !py-1.5 text-sm'} onClick={() => addVisit(row)}>+ ভিজিট যোগ</button></div>
            {vs.map((x) => (
              <div key={x.id} className="rounded-xl border border-line bg-surface p-3 text-sm">
                <div className="flex justify-between"><b>{x.visited_on}</b><span className="text-sub">{nm(x.user_id)}</span></div>
                {x.note && <p className="mt-1">{x.note}</p>}
                {x.next_visit && <p className="mt-1 text-xs text-warn">পরবর্তী ভিজিট: {x.next_visit}</p>}
                {x.verified != null && <p className={`text-xs ${x.verified ? 'text-accent' : 'text-danger'}`}>{x.verified ? '✅ যাচাইকৃত চেক-ইন' : `⚠️ চেক-ইনের সময় ${x.dist_m} মি দূরে`}</p>}
                {x.photo_url && <a href={x.photo_url} target="_blank" rel="noreferrer"><img src={x.photo_url} alt="" className="mt-1 h-20 rounded-lg" /></a>}
                {(x.user_id === me || admin) && <button className="mt-1 text-xs text-danger" onClick={() => del('visits', x.id)}>মুছুন</button>}
              </div>
            ))}
            {!vs.length && <p className="text-sm text-sub">এখনো কোনো ভিজিট লগ নেই।</p>}
          </div>
        )}
        {k === 'shops' && dTab === 'money' && (() => {
          const card = 'rounded-xl border border-line bg-surface p-3 text-sm';
          const td = new Date().toLocaleDateString('en-CA');
          return (
            <div className="space-y-2">
              <div className="flex items-center justify-between"><h2 className="font-bold text-accent">অর্ডার ও বাকি</h2><b className={due > 0 ? 'text-danger' : 'text-accent'}>বাকি ৳{r2(due)}</b></div>
              {row.credit_limit != null && <p className={`text-xs ${due > Number(row.credit_limit) ? 'font-semibold text-danger' : 'text-sub'}`}>ক্রেডিট লিমিট ৳{row.credit_limit}{due > Number(row.credit_limit) ? ' — ⚠️ লিমিট ছাড়িয়ে গেছে' : ''}</p>}
              {anyCost && <p className="text-xs text-sub">মোট বিক্রি ৳{r2(sold)} · আনুমানিক {pf < 0 ? 'ক্ষতি' : 'লাভ'} <b className={pf < 0 ? 'text-danger' : 'text-accent'}>৳{Math.abs(r2(pf))}</b></p>}
              <div className="flex gap-2"><button className={btn + ' !py-1.5 text-sm'} onClick={() => addOrder(row)}>+ অর্ডার</button><button className="rounded-xl bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent" onClick={() => addPay(row)}>+ আদায়</button><button className="rounded-xl bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent" onClick={() => printLedger(row, os, ps, nm(me), pay, nextP)}>📄 লেজার PDF</button></div>
              {row.phone && <div className="flex flex-wrap gap-2 text-xs"><a className="rounded-lg bg-accent-soft px-3 py-1.5 font-semibold text-accent" target="_blank" rel="noreferrer" href={waTo(row, catalogText(row, prods))}>📤 ক্যাটালগ পাঠান</a>{due > 0 && <><a className="rounded-lg bg-danger-soft px-3 py-1.5 font-semibold text-danger" target="_blank" rel="noreferrer" href={waTo(row, dueText(row, due, pay, nextP))}>💰 বাকির অনুরোধ (WhatsApp)</a><a className="rounded-lg bg-danger-soft px-3 py-1.5 font-semibold text-danger" href={smsTo(row, dueText(row, due, pay, nextP))}>✉️ SMS</a></>}</div>}
              {due > 0 && row.phone && !(pay?.bkash || pay?.nagad) && <p className="text-xs text-sub">💡 "আমি" ট্যাবে বিকাশ/নগদ নম্বর সেভ করলে বাকির অনুরোধে নম্বরও যাবে।</p>}
              <div className="space-y-2 rounded-xl border border-line bg-warn-soft p-3">
                <div className="flex items-center justify-between"><h3 className="font-bold text-warn">📅 বাকি আদায়ের তারিখ</h3><button className="rounded-lg bg-surface px-3 py-1 text-xs font-semibold text-accent" onClick={() => addPromise(row)}>+ তারিখ</button></div>
                {mp.map((p) => (
                  <div key={p.id} className={`flex items-center gap-2 rounded-lg bg-surface p-2 text-sm ${p.done ? 'opacity-60' : ''}`}>
                    <span className="min-w-0 flex-1"><b className={p.done ? 'line-through' : p.promise_on < td ? 'text-danger' : ''}>{p.promise_on}</b>{p.amount ? ` · ৳${p.amount}` : ''}{!p.done && p.promise_on < td ? ' · বকেয়া' : ''}{p.note ? <span className="block text-xs text-sub">{p.note}</span> : null}</span>
                    {p.done ? <button className="text-xs font-semibold text-accent" onClick={() => donePromise(p.id, false)}>↩ ফেরত</button> : <button className="rounded-lg bg-accent-soft px-2 py-1 text-xs font-semibold text-accent" onClick={() => donePromise(p.id)}>✔ হয়েছে</button>}
                    <button className="text-xs text-danger" onClick={() => del('promises', p.id)}>মুছুন</button>
                  </div>
                ))}
                {!mp.length && <p className="text-xs text-sub">কবে বাকি দেবে বলেছে, সেই তারিখ যোগ করুন। ওই দিন রিমাইন্ডার পাবেন।</p>}
              </div>
              {os.map((o) => (
                <div key={o.id} className={card}>
                  <div className="flex justify-between"><b>{o.invoice_no != null ? `${invNo(o.invoice_no)} · ` : ''}{o.ordered_on} · ৳{o.total}</b><span className="text-sub">{nm(o.user_id)}</span></div>
                  <p className="text-xs text-sub">{(o.items || []).map((i) => `${i.name}×${i.qty}`).join(', ')}</p>
                  {o.discount > 0 && <p className="text-xs">ছাড়: ৳{o.discount}</p>}
                  {(() => { const g = orderProfit(o, prods); return g.rev > 0 ? <p className={`text-xs font-semibold ${g.profit < 0 ? 'text-danger' : 'text-accent'}`}>{g.profit < 0 ? 'ক্ষতি' : 'লাভ'} ৳{Math.abs(r2(g.profit))}{g.miss ? ' (আংশিক)' : ''}</p> : null; })()}
                  {o.paid > 0 && <p className="text-xs">নগদ/অগ্রিম: ৳{o.paid}</p>}
                  <div className="mt-1 flex gap-4 text-xs"><button className="font-semibold text-accent" onClick={() => addOrder(row, o.items)}>🔁 আবার অর্ডার</button><button className="font-semibold text-accent" onClick={() => printSlip(row, o, nm(o.user_id))}>🧾 স্লিপ PDF</button><a className="font-semibold text-accent" target="_blank" rel="noreferrer" href={waUrl(row, o)}>💬 WhatsApp</a></div>
                  {(o.user_id === me || admin) && <button className="text-xs text-danger" onClick={() => del('orders', o.id)}>মুছুন</button>}
                </div>
              ))}
              {ps.map((y) => (
                <div key={y.id} className={card}>
                  <div className="flex justify-between"><b>💰 আদায় ৳{y.amount} · {y.paid_on}</b><span className="text-sub">{nm(y.user_id)}</span></div>
                  {(y.user_id === me || admin) && <button className="text-xs text-danger" onClick={() => del('payments', y.id)}>মুছুন</button>}
                </div>
              ))}
              {!os.length && !ps.length && <p className="text-sm text-sub">এখনো কোনো অর্ডার বা আদায় নেই।</p>}
            </div>
          );
        })()}
        {k === 'shops' && dTab === 'comp' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h2 className="font-bold text-accent">প্রতিযোগীর তথ্য</h2><button className="rounded-xl bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent" onClick={() => addComp(row)}>+ যোগ</button></div>
            {cs.map((c) => (
              <div key={c.id} className="rounded-xl border border-line bg-surface p-3 text-sm">
                <div className="flex justify-between"><b>{c.brand}{c.product ? ` · ${c.product}` : ''}</b><b>{c.price != null ? `৳${c.price}` : ''}</b></div>
                <p className="text-xs text-sub">{c.seen_on} · {nm(c.user_id)}{c.note ? ` · ${c.note}` : ''}</p>
                {(c.user_id === me || admin) && <button className="text-xs text-danger" onClick={() => del('competitors', c.id)}>মুছুন</button>}
              </div>
            ))}
            {!cs.length && <p className="text-sm text-sub">এখনো কোনো প্রতিযোগীর তথ্য নেই।</p>}
          </div>
        )}
        {k === 'areas' && shops.filter((x) => x.area_id === row.id).map((x) => <button key={x.id} onClick={() => open('shops', x)} className="block w-full rounded-xl border border-line bg-surface p-3 text-left text-sm">{x.name} <span className="text-sub">{x.owner}</span></button>)}
        {can && <div className="flex gap-4 pt-2"><button className="font-semibold text-accent" onClick={() => edit(k, row)}>✏️ এডিট</button><button className="text-danger" onClick={async () => { if (await del(k, row.id)) back(); }}>মুছুন</button></div>}
      </div>
    </div>
  );
}

function PayInfo({ me, pay, onSaved }) {
  const [v, setV] = useState({ bkash: '', bkash_type: '', nagad: '', nagad_type: '' }), [msg, setMsg] = useState('');
  useEffect(() => { setV({ bkash: pay?.bkash || '', bkash_type: pay?.bkash_type || '', nagad: pay?.nagad || '', nagad_type: pay?.nagad_type || '' }); }, [pay]);
  const clean = (t) => enDigits(t).replace(/[\s-]/g, ''), ok = (t) => !clean(t) || /^01[3-9]\d{8}$/.test(clean(t));
  const save = async () => {
    if (!ok(v.bkash) || !ok(v.nagad)) return setMsg('নম্বর ১১ সংখ্যার হতে হবে (যেমন 01712345678)');
    const row = { user_id: me, bkash: clean(v.bkash) || null, bkash_type: clean(v.bkash) && v.bkash_type ? v.bkash_type : null, nagad: clean(v.nagad) || null, nagad_type: clean(v.nagad) && v.nagad_type ? v.nagad_type : null, updated_at: new Date().toISOString() };
    const { error } = await supabase.from('user_settings').upsert(row, { onConflict: 'user_id' });
    setMsg(error ? (NET.test(error.message) ? 'সেভ করতে ইন্টারনেট দরকার' : error.message) : '✅ সেভ হয়েছে'); if (!error) onSaved();
  };
  const row = (k, label) => (
    <div className="flex gap-2"><input className={inp} type="tel" placeholder={`${label} নম্বর`} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
      <select className={inp + ' !w-32 shrink-0'} value={v[k + '_type']} onChange={(e) => setV({ ...v, [k + '_type']: e.target.value })}><option value="">ধরন</option>{KINDS.map((x) => <option key={x} value={x}>{x}</option>)}</select></div>
  );
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent">📱 পেমেন্ট নম্বর (বিকাশ / নগদ)</h3>
      <p className="text-xs text-sub">বাকির অনুরোধ ও লেজারে এই নম্বর যাবে।</p>
      {row('bkash', 'বিকাশ')}{row('nagad', 'নগদ')}
      {msg && <p className="text-sm">{msg}</p>}
      <button className={btn + ' w-full'} onClick={save}>নম্বর সেভ করুন</button>
    </div>
  );
}

function AppLockSettings({ uid, email }) {
  const key = `flk_${uid}`;
  const [cfg, setCfg] = useState(() => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } });
  const [p1, setP1] = useState(''), [p2, setP2] = useState(''), [msg, setMsg] = useState(''), [bioOk, setBioOk] = useState(false);
  useEffect(() => { (async () => { try { setBioOk(!!(window.PublicKeyCredential && await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())); } catch { setBioOk(false); } })(); }, []);
  const save = (c) => { try { localStorage.setItem(key, JSON.stringify(c)); } catch {} setCfg(c); };
  const enable = async (e) => {
    e.preventDefault();
    if (enDigits(p1).length < 4) return setMsg('কমপক্ষে ৪ সংখ্যার PIN দিন');
    if (p1 !== p2) return setMsg('দুটি PIN মিলছে না');
    const salt = crypto.randomUUID(), hash = await sha256hex(p1 + salt);
    save({ hash, salt }); setP1(''); setP2(''); setMsg('✅ অ্যাপ লক চালু হয়েছে');
  };
  const disable = () => { try { localStorage.removeItem(key); } catch {} setCfg(null); setMsg(''); };
  const addBio = async () => {
    try {
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'ফিল্ড মার্কেটিং' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: email || 'user', displayName: email || 'user' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000,
      } });
      save({ ...cfg, cred: b64url(cred.rawId) }); setMsg('✅ ফিঙ্গারপ্রিন্ট/ফেস যোগ হয়েছে');
    } catch { setMsg('ফিঙ্গারপ্রিন্ট/ফেস যোগ করা যায়নি।'); }
  };
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent">🔒 অ্যাপ লক</h3>
      <p className="text-xs text-sub">চালু থাকলে অ্যাপ খোলার সময় বা একবার সরিয়ে রেখে ফেরার সময় PIN/ফিঙ্গারপ্রিন্ট চাইবে। এটি শুধু এই ফোনের জন্য, অ্যাকাউন্টের পাসওয়ার্ডের বিকল্প নয়।</p>
      {cfg ? (
        <>
          <p className="text-sm text-accent">চালু আছে{cfg.cred ? ' · ফিঙ্গারপ্রিন্ট/ফেস যোগ করা' : ''}</p>
          <div className="flex flex-wrap gap-2">
            {!cfg.cred && bioOk && <button type="button" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={addBio}>👆 ফিঙ্গারপ্রিন্ট/ফেস যোগ করুন</button>}
            <button type="button" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger" onClick={disable}>লক বন্ধ করুন</button>
          </div>
        </>
      ) : (
        <form onSubmit={enable} className="space-y-2">
          <input className={inp} type="password" inputMode="numeric" placeholder="নতুন PIN (৪-৮ সংখ্যা)" value={p1} onChange={(e) => setP1(e.target.value)} maxLength={8} />
          <input className={inp} type="password" inputMode="numeric" placeholder="PIN আবার লিখুন" value={p2} onChange={(e) => setP2(e.target.value)} maxLength={8} />
          <button className={btn + ' w-full'}>অ্যাপ লক চালু করুন</button>
        </form>
      )}
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}

const RESTORE_TABLES = ['areas', 'products', 'shops', 'visits', 'orders', 'payments', 'competitors', 'promises', 'targets'];
const F_LABEL = { areas: 'এলাকা', products: 'পণ্য', shops: 'দোকান', visits: 'ভিজিট', orders: 'অর্ডার', payments: 'আদায়', competitors: 'প্রতিযোগীর তথ্য', promises: 'আদায়ের তারিখ', targets: 'টার্গেট' };
function RestoreModal({ me, onClose, onSaved }) {
  const [data, setData] = useState(null), [busy, setBusy] = useState(false), [log, setLog] = useState([]), [err, setErr] = useState('');
  const pick = async (f) => {
    setErr(''); setData(null); setLog([]);
    if (!f) return;
    try { setData(JSON.parse(await f.text())); }
    catch { setErr('ফাইল পড়া যায়নি। "আমি" ট্যাবের ব্যাকআপ থেকে পাওয়া .json ফাইল দিন।'); }
  };
  const run = async () => {
    if (!data) return;
    if (!confirm('এটি ব্যাকআপের তথ্য এই অ্যাকাউন্টে যোগ করবে (মুছবে না)। একই ব্যাকআপ একাধিকবার চালালে ডুপ্লিকেট হবে না। আগানো যাবে?')) return;
    setBusy(true); const out = [];
    for (const t of RESTORE_TABLES) {
      const rows = data[t];
      if (!Array.isArray(rows) || !rows.length) continue;
      const mapped = rows.map((r) => ({ ...r, ...(t === 'shops' ? { created_by: me } : { user_id: me }) }));
      let ok = 0, error = null;
      for (let i = 0; i < mapped.length; i += 200) {
        const { error: e } = await supabase.from(t).upsert(mapped.slice(i, i + 200), { onConflict: t === 'targets' ? 'user_id,month' : 'id' });
        if (e) { error = e; break; } ok += Math.min(200, mapped.length - i);
      }
      out.push(`${F_LABEL[t] || t}: ${ok}টি${error ? ` (ত্রুটি: ${error.message})` : ''}`);
      setLog([...out]);
      if (error) break;
    }
    setBusy(false); onSaved();
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-accent">ব্যাকআপ থেকে ফেরত আনুন</h2>
        <p className="text-xs text-sub">"আমি" ট্যাবের "ব্যাকআপ নামান" থেকে পাওয়া .json ফাইল এখানে দিন। এটি তথ্য যোগ করবে, মুছবে না।</p>
        <input type="file" accept=".json,application/json" className="text-sm" onChange={(e) => pick(e.target.files[0])} />
        {err && <p className="text-sm text-danger">{err}</p>}
        {data && !busy && !log.length && <p className="rounded-xl bg-alt p-3 text-sm">ফাইল পড়া হয়েছে। নিচের বাটনে চাপলে এই অ্যাকাউন্টে যোগ হবে।</p>}
        {log.map((l) => <p key={l} className="text-xs text-sub">{l}</p>)}
        <div className="flex gap-2"><button className={btn + ' flex-1'} disabled={!data || busy} onClick={run}>{busy ? 'ফেরত আনা হচ্ছে…' : 'ফেরত আনুন'}</button><button className="rounded-xl bg-alt px-4" onClick={onClose}>বন্ধ</button></div>
      </div>
    </div>
  );
}

function BrandSettings({ brand, onSaved }) {
  const [name, setName] = useState(''), [logo, setLogo] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => { setName(brand?.brand_name || ''); setLogo(brand?.brand_logo_url || ''); }, [brand]);
  const onFile = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    setBusy(true); const url = await up(f, 'shop-photos'); setBusy(false);
    if (url) setLogo(url); else setMsg('ছবি আপলোড ব্যর্থ হয়েছে');
  };
  const save = async () => {
    setBusy(true);
    const { error } = await supabase.from('settings').upsert({ id: 1, brand_name: name || null, brand_logo_url: logo || null }, { onConflict: 'id' });
    setBusy(false);
    setMsg(error ? (NET.test(error.message) ? 'সেভ করতে ইন্টারনেট দরকার' : error.message) : '✅ সেভ হয়েছে — পেজ রিফ্রেশ করলে সবাই নতুন নাম/লোগো দেখবে');
    if (!error) onSaved();
  };
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent">🏷️ ব্র্যান্ডিং (হোয়াইট-লেবেল)</h3>
      <p className="text-xs text-sub">এই অ্যাপকে নিজের কোম্পানির নামে/লোগোতে সাজাতে চাইলে এখানে বসান — হেডারে সবার জন্য এই নাম/লোগো দেখাবে।</p>
      <div className="flex items-center gap-3">
        {logo ? <img src={logo} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-gold-grad text-2xl">🏪</div>}
        <label className="cursor-pointer rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent">{busy ? 'আপলোড হচ্ছে...' : 'লোগো বদলান'}<input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={busy} /></label>
      </div>
      <input className={inp} placeholder="কোম্পানি/অ্যাপের নাম (খালি রাখলে ডিফল্ট থাকবে)" value={name} onChange={(e) => setName(e.target.value)} />
      {msg && <p className="text-sm">{msg}</p>}
      <button className={btn + ' w-full'} onClick={save} disabled={busy}>সেভ করুন</button>
    </div>
  );
}

function Users({ users, me, pay, onPay, onRestored, brand, onBrand }) {
  const [act, setAct] = useState(false), [rest, setRest] = useState(false);
  const all = async (t) => { let r = [], i = 0; for (;;) { const { data } = await supabase.from(t).select('*').range(i, i + 999); r = r.concat(data || []); if ((data || []).length < 1000) break; i += 1000; } return r; };
  const backup = async () => {
    const out = {}; for (const t of ['areas', 'products', 'shops', 'visits', 'orders', 'payments', 'competitors', 'promises', 'user_settings', 'targets', 'expenses']) out[t] = await all(t);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' })); a.download = `backup-${new Date().toLocaleDateString('en-CA')}.json`; a.click();
  };
  const mine = users.find((u) => u.id === me) || {};
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
        <b className="block text-lg">{mine.name || mine.email || 'আমার অ্যাকাউন্ট'}</b>
        <p className="text-sm text-sub">{mine.email}</p>
        <p className="mt-3 rounded-xl bg-accent-soft p-3 text-xs text-accent">🔒 এই অ্যাকাউন্টের সব তথ্য (দোকান, পণ্য, এলাকা, অর্ডার, ভিজিট) শুধু আপনার। অন্য কেউ দেখতে বা বদলাতে পারে না, আপনিও অন্যের তথ্য দেখেন না।</p>
      </div>
      <AppLockSettings uid={me} email={mine.email} />
      <PayInfo me={me} pay={pay} onSaved={onPay} />
      <BrandSettings brand={brand} onSaved={onBrand} />
      <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
        <h3 className="font-bold text-accent">🗂️ ডেটা ব্যবস্থাপনা</h3>
        <button className={btn + ' w-full'} onClick={backup}>💾 আমার সব ডেটার ব্যাকআপ নামান (JSON)</button>
        <button className="w-full rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setRest(true)}>⬆️ ব্যাকআপ থেকে ফেরত আনুন</button>
        <button className="w-full rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setAct(true)}>🕘 আমার অ্যাক্টিভিটি লগ</button>
      </div>
      {act && <ActivityModal users={users} onClose={() => setAct(false)} />}
      {rest && <RestoreModal me={me} onClose={() => setRest(false)} onSaved={onRestored} />}
    </div>
  );
}

function OrderModal({ shop, shops = [], pays = [], prods, orders, prefill, onClose, onSaved, onQueued }) {
  const toRows = (items) => (items || []).map((i) => { const p = prods.find((x) => x.id === i.pid) || prods.find((x) => x.name === i.name); return p ? { pid: p.id, qty: Number(i.qty) || 1 } : null; }).filter(Boolean);
  const last = orders.find((o) => o.shop_id === shop);
  const shopRow = shops.find((s) => s.id === shop);
  const [rows, setRows] = useState(toRows(prefill)), [paid, setPaid] = useState(''), [note, setNote] = useState(''), [err, setErr] = useState(''), [disc, setDisc] = useState(''), [q, setQ] = useState(''), [scan, setScan] = useState(false), [smsg, setSmsg] = useState(''), [busy, setBusy] = useState(false);
  const add = (pid) => setRows((rs) => (rs.some((r) => r.pid === pid) ? rs.map((r) => (r.pid === pid ? { ...r, qty: Number(r.qty) + 1 } : r)) : [...rs, { pid, qty: 1 }]));
  const setQty = (pid, val) => setRows((rs) => rs.map((r) => (r.pid === pid ? { ...r, qty: val } : r)));
  const items = rows.map((r) => { const p = prods.find((x) => x.id === r.pid); return { name: p.name, qty: Number(r.qty) || 1, price: Number(p.price) || 0, pid: p.id, ...(p.cost != null ? { cost: Number(p.cost) } : {}) }; });
  const sub = items.reduce((a, i) => a + i.qty * i.price, 0), total = Math.max(0, sub - (Number(disc) || 0));
  const curDue = dueOfShop(shop, orders, pays), projDue = r2(curDue + total - (Number(paid) || 0));
  const overLimit = shopRow?.credit_limit != null && projDue > Number(shopRow.credit_limit);
  const hits = q.trim() ? prods.filter((p) => `${p.name} ${p.brand || ''} ${p.category || ''} ${p.barcode || ''}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];
  const freq = (() => { const m = {}; orders.forEach((o) => (o.items || []).forEach((i) => { const k = i.pid || i.name; m[k] = (m[k] || 0) + Number(i.qty || 1); })); return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k]) => prods.find((p) => p.id === k || p.name === k)).filter(Boolean).slice(0, 8); })();
  const onCode = (code) => {
    const p = prods.find((x) => String(x.barcode || '').trim() === String(code).trim());
    if (p) { add(p.id); setSmsg(`✅ ${p.name} যোগ হয়েছে`); navigator.vibrate?.(60); } else setSmsg(`⚠️ কোড ${code}-এর কোনো পণ্য নেই`);
  };
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!items.length) return setErr('অন্তত একটি পণ্য যোগ করুন');
    if (overLimit && !confirm(`এই অর্ডারের পর ${shopRow.name}-এর বাকি দাঁড়াবে ৳${projDue}, যা ক্রেডিট লিমিট ৳${shopRow.credit_limit}-এর বেশি। তবুও অর্ডার নেবেন?`)) return;
    setBusy(true);
    const row = { shop_id: shop, items, total, discount: Number(disc) || 0, paid: Number(paid) || 0, note: note || null };
    const { error } = await supabase.from('orders').insert(row);
    if (!error) { onSaved(); onClose(); return; }
    if (!navigator.onLine || NET.test(error.message)) { putQ([...getQ(), { t: 'orders', r: row }]); onQueued(); onClose(); return; }
    setErr(error.message); setBusy(false);
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={save} className="max-h-[92vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-accent">নতুন অর্ডার</h2>
        <div className="flex gap-2"><input className={inp} placeholder="🔍 পণ্য খুঁজুন (নাম/ব্র্যান্ড/বারকোড)" value={q} onChange={(e) => setQ(e.target.value)} /><button type="button" title="বারকোড স্ক্যান" className="shrink-0 rounded-xl bg-accent-soft px-3 text-lg" onClick={() => { setSmsg(''); setScan(true); }}>📷</button></div>
        {hits.length > 0 && <div className="rounded-xl border border-line">{hits.map((p) => <button type="button" key={p.id} onClick={() => { add(p.id); setQ(''); }} className="flex w-full justify-between gap-2 border-b border-line px-3 py-2 text-left text-sm last:border-0"><span className="min-w-0"><b className="block truncate">{p.name}</b><span className="text-xs text-sub">{[p.brand, p.unit].filter(Boolean).join(' · ')}</span></span><span className="shrink-0 text-accent">{p.price != null ? `৳${p.price}` : ''}</span></button>)}</div>}
        {q.trim() && !hits.length && <p className="text-xs text-sub">কোনো পণ্য পাওয়া যায়নি।</p>}
        {!q.trim() && freq.length > 0 && <div><p className="mb-1 text-xs text-sub">⭐ প্রায়ই অর্ডার হয় (চাপলে যোগ হবে)</p><div className="flex flex-wrap gap-2">{freq.map((p) => <button type="button" key={p.id} onClick={() => add(p.id)} className="rounded-full border border-line bg-alt px-3 py-1 text-xs">+ {p.name}</button>)}</div></div>}
        {last && <button type="button" className="text-sm font-semibold text-accent" onClick={() => setRows(toRows(last.items))}>🔁 এই দোকানের গত অর্ডার ({last.ordered_on}) কপি করুন</button>}
        {rows.map((r) => {
          const p = prods.find((x) => x.id === r.pid);
          return (
            <div key={r.pid} className="space-y-1 rounded-xl border border-line bg-alt p-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1"><b className="block truncate">{p.name}</b><span className="text-xs text-sub">৳{p.price ?? 0}{p.stock != null ? ` · স্টক ${p.stock}` : ''}</span></span>
                <button type="button" className="h-8 w-8 rounded-lg bg-surface" onClick={() => setQty(p.id, Math.max(1, Number(r.qty) - 1))}>−</button>
                <input className="w-12 rounded-lg border border-line bg-surface p-1 text-center text-main" type="number" min="1" value={r.qty} onChange={(e) => setQty(p.id, e.target.value)} />
                <button type="button" className="h-8 w-8 rounded-lg bg-surface" onClick={() => setQty(p.id, Number(r.qty) + 1)}>+</button>
                <button type="button" className="px-1 text-danger" onClick={() => setRows(rows.filter((x) => x.pid !== r.pid))}>✕</button>
              </div>
              {p.stock != null && Number(r.qty) > p.stock && <p className="text-xs text-danger">⚠️ মজুদে মাত্র {p.stock}টি আছে</p>}
            </div>
          );
        })}
        <input className={inp} type="number" placeholder="ছাড়/ডিসকাউন্ট (৳)" value={disc} onChange={(e) => setDisc(e.target.value)} />
        <p className="text-right text-lg font-bold text-accent">{Number(disc) > 0 ? `ছাড় ৳${disc} · ` : ''}মোট ৳{total}</p>
        {shopRow?.credit_limit != null && <p className={`text-right text-xs ${overLimit ? 'font-semibold text-danger' : 'text-sub'}`}>এই অর্ডারের পর মোট বাকি ৳{projDue} (ক্রেডিট লিমিট ৳{shopRow.credit_limit}){overLimit ? ' — ⚠️ লিমিট ছাড়িয়ে যাবে' : ''}</p>}
        {(() => { const g = orderProfit({ items, discount: Number(disc) || 0 }, prods); return g.rev > 0 ? <p className={`text-right text-xs font-semibold ${g.profit < 0 ? 'text-danger' : 'text-accent'}`}>আনুমানিক {g.profit < 0 ? 'ক্ষতি' : 'লাভ'} ৳{Math.abs(r2(g.profit))}{g.miss ? ' (কিছু পণ্যের ক্রয়মূল্য নেই)' : ''}</p> : null; })()}
        <input className={inp} type="number" placeholder="নগদ/অগ্রিম পেয়েছেন (৳)" value={paid} onChange={(e) => setPaid(e.target.value)} />
        <VoiceInput value={note} onChange={setNote} placeholder="নোট (মুখে বলেও লিখতে পারেন 🎤)" />
        {err && <p className="text-sm text-danger">{err}</p>}
        <div className="flex gap-2"><button disabled={busy} className={btn + ' flex-1 disabled:opacity-60'}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'অর্ডার সংরক্ষণ'}</button><button type="button" className="rounded-xl bg-alt px-4" onClick={onClose}>বাতিল</button></div>
      </form>
      {scan && <Scanner onCode={onCode} msg={smsg} onClose={() => setScan(false)} />}
    </div>
  );
}


function BulkWaModal({ shops, areas, prods, onClose }) {
  const withPhone = useMemo(() => shops.filter((s) => s.phone), [shops]);
  const [areaF, setAreaF] = useState('');
  const [sel, setSel] = useState(() => new Set(withPhone.map((s) => s.id)));
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [sentIds, setSentIds] = useState([]);
  const list = useMemo(() => withPhone.filter((s) => !areaF || s.area_id === areaF), [withPhone, areaF]);
  const queue = useMemo(() => list.filter((s) => sel.has(s.id)), [list, sel]);
  const toggle = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSel((s) => (list.every((x) => s.has(x.id)) ? new Set([...s].filter((id) => !list.some((x) => x.id === id))) : new Set([...s, ...list.map((x) => x.id)])));
  const cur = queue[idx];
  const sendCur = () => { if (!cur) return; window.open(waTo(cur, catalogText(cur, prods)), '_blank'); setSentIds((a) => (a.includes(cur.id) ? a : [...a, cur.id])); };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-accent">📤 বাল্ক ক্যাটালগ পাঠান</h2>
        {!started ? (
          <>
            <p className="text-xs text-sub">WhatsApp স্প্যাম ঠেকাতে ব্রাউজার থেকে একসাথে সবাইকে অটো-পাঠাতে দেয় না, তাই দোকান বেছে নিলে একটার পর একটা WhatsApp চ্যাট খুলে যাবে, আপনি শুধু প্রতিটায় "Send" চাপবেন।</p>
            <select className={inp} value={areaF} onChange={(e) => setAreaF(e.target.value)}><option value="">সব এলাকা</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            <button type="button" className="text-sm font-semibold text-accent" onClick={toggleAll}>{list.every((x) => sel.has(x.id)) ? 'সব বাদ দিন' : 'সব বেছে নিন'}</button>
            <div className="max-h-64 space-y-1 overflow-auto rounded-xl border border-line p-2">
              {list.map((s) => (
                <label key={s.id} className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-alt">
                  <input type="checkbox" checked={sel.has(s.id)} onChange={() => toggle(s.id)} />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span><span className="shrink-0 text-xs text-sub">{s.phone}</span>
                </label>
              ))}
              {!list.length && <p className="p-3 text-center text-sm text-sub">ফোন নম্বরসহ কোনো দোকান পাওয়া যায়নি।</p>}
            </div>
            <div className="flex gap-2"><button type="button" disabled={!queue.length} className={btn + ' flex-1 disabled:opacity-60'} onClick={() => { setStarted(true); setIdx(0); setSentIds([]); }}>{queue.length}টি দোকানে পাঠানো শুরু করুন</button><button type="button" className="rounded-xl bg-alt px-4" onClick={onClose}>বাতিল</button></div>
          </>
        ) : (
          <>
            <p className="text-sm text-sub">{sentIds.length} / {queue.length}টি পাঠানো হয়েছে</p>
            {cur ? (
              <div className="space-y-2 rounded-xl border border-line bg-alt p-3">
                <b className="block truncate">{cur.name}</b><p className="text-sm text-sub">{cur.phone}</p>
                <div className="flex gap-2">
                  <button type="button" className={btn + ' flex-1'} onClick={sendCur}>📤 WhatsApp-এ খুলুন</button>
                  {sentIds.includes(cur.id) && <button type="button" className="rounded-xl bg-accent-soft px-4 font-semibold text-accent" onClick={() => setIdx((i) => i + 1)}>পরেরটি ➜</button>}
                </div>
                {!sentIds.includes(cur.id) && <p className="text-xs text-sub">WhatsApp-এ "Send" চাপার পর এখানে ফিরে "পরেরটি" বাটনে চাপুন।</p>}
              </div>
            ) : <p className="rounded-xl bg-accent-soft p-3 text-center text-sm font-semibold text-accent">✅ সব দোকানে পাঠানো শেষ হয়েছে!</p>}
            <button type="button" className="w-full rounded-xl bg-alt px-4 py-2" onClick={onClose}>বন্ধ করুন</button>
          </>
        )}
      </div>
    </div>
  );
}

function MapView({ shops, open, pos }) {
  const ref = useRef(null);
  const pts = shops.filter((x) => x.lat != null && x.lng != null);
  useEffect(() => {
    let map, alive = true;
    import('leaflet').then((L) => {
      if (!alive || !ref.current) return;
      const lim = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA'), b = [];
      map = L.map(ref.current).setView(pos ? [pos.lat, pos.lng] : pts[0] ? [pts[0].lat, pts[0].lng] : [23.8103, 90.4125], 13);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      pts.forEach((x) => {
        const old = overdue(x);
        L.circleMarker([x.lat, x.lng], { radius: 10, color: '#fff', weight: 2, fillColor: old ? '#C2453F' : '#2F7A66', fillOpacity: 0.95 }).addTo(map).bindTooltip(x.name).on('click', () => open(x));
        b.push([x.lat, x.lng]);
      });
      if (pos) L.circleMarker([pos.lat, pos.lng], { radius: 8, color: '#fff', weight: 2, fillColor: '#2563EB', fillOpacity: 1 }).addTo(map).bindTooltip('আপনি');
      if (b.length > 1) map.fitBounds(b, { padding: [30, 30] });
    });
    return () => { alive = false; map?.remove(); };
  }, [shops, pos]);
  return (
    <div className="space-y-1">
      <div ref={ref} className="relative z-0 h-[65vh] w-full overflow-hidden rounded-2xl border border-line" />
      <p className="text-xs text-sub">🟢 সাম্প্রতিক ভিজিট · 🔴 ভিজিট বকেয়া · 🔵 আপনি{shops.length > pts.length ? ` · ${shops.length - pts.length}টি দোকানের লোকেশন সেভ নেই` : ''}</p>
    </div>
  );
}

const ALIAS = {
  shops: { name: ['দোকান', 'name', 'shop'], owner: ['মালিক', 'owner'], phone: ['ফোন', 'মোবাইল', 'phone', 'mobile'], address: ['ঠিকানা', 'address'], grade: ['গ্রেড', 'grade'], division: ['বিভাগ', 'division'], district: ['জেলা', 'district'], upazila: ['উপজেলা', 'upazila'], village: ['গ্রাম', 'village'], area: ['এলাকা', 'area'], last_visit: ['সর্বশেষ ভিজিট', 'last_visit'], visit_note: ['নোট', 'note'] },
  products: { name: ['পণ্য', 'name', 'product'], brand: ['ব্র্যান্ড', 'brand'], category: ['ক্যাটাগরি', 'category'], price: ['দাম', 'price'], barcode: ['বারকোড', 'barcode'], unit: ['একক', 'unit'], note: ['নোট', 'note'] },
};
function parseCsv(t) {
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

function ImportModal({ areas, shops, onClose, onSaved }) {
  const [kind, setKind] = useState('shops'), [rows, setRows] = useState(null), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false);
  const pick = async (f) => {
    if (!f) return; setMsg('');
    try {
      const raw = /\.xlsx$/i.test(f.name)
        ? (await (await import('read-excel-file')).default(f)).map((r) => r.map((c) => (c == null ? '' : c instanceof Date ? c.toLocaleDateString('en-CA') : String(c))))
        : parseCsv(await f.text());
      setRows(raw.filter((r) => r.some((c) => String(c).trim())));
    } catch { setMsg('ফাইল পড়া যায়নি। .xlsx বা .csv ফাইল দিন।'); }
  };
  const build = () => {
    if (!rows?.length) return [];
    const [h, ...d] = rows, idx = {}, used = new Set();
    Object.entries(ALIAS[kind]).forEach(([f, names]) => {
      const i = h.findIndex((x, j) => !used.has(j) && names.some((n) => String(x).toLowerCase().includes(n.toLowerCase())));
      if (i >= 0) { idx[f] = i; used.add(i); }
    });
    if (idx.name == null) idx.name = 0;
    return d.map((r) => Object.fromEntries(Object.entries(idx).map(([f, i]) => [f, String(r[i] ?? '').trim()]))).filter((o) => o.name);
  };
  const list = build();
  const tpl = () => {
    const t = kind === 'shops' ? 'দোকান,মালিক,ফোন,ঠিকানা,এলাকা,সর্বশেষ ভিজিট,নোট\nরহমান স্টোর,আব্দুর রহমান,01700000000,বাজার রোড,মিরপুর,2026-12-01,' : 'পণ্য,ব্র্যান্ড,ক্যাটাগরি,দাম,একক,নোট\nসাবান,ব্র্যান্ড এ,টয়লেট্রিজ,45,পিস,';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = `${kind}-sample.csv`; a.click();
  };
  const run = async () => {
    setBusy(true); let ar = areas;
    if (kind === 'shops') {
      const names = [...new Set(list.map((o) => o.area).filter(Boolean))].filter((n) => !areas.find((a) => a.name === n));
      if (names.length) { await supabase.from('areas').insert(names.map((name) => ({ name }))); ar = (await supabase.from('areas').select('*')).data || areas; }
    }
    const out = list.map((o) => {
      const r = { ...o };
      if (kind === 'shops') { const a = ar.find((x) => x.name === o.area); delete r.area; if (a) r.area_id = a.id; if (!/^\d{4}-\d{2}-\d{2}$/.test(r.last_visit || '')) delete r.last_visit; r.grade = String(r.grade || '').trim().toUpperCase(); if (!/^[ABC]$/.test(r.grade)) delete r.grade; }
      if (kind === 'products' && r.price) r.price = Number(String(r.price).replace(/[^\d.]/g, '')) || null;
      Object.keys(r).forEach((k) => r[k] === '' && delete r[k]);
      return r;
    });
    let ok = 0, err = '', skip = 0; const pool = [...shops];
    const fresh = kind === 'shops' ? out.filter((r) => { if (dupOf(r, pool)) { skip++; return false; } pool.push(r); return true; }) : out;
    for (let i = 0; i < fresh.length; i += 200) {
      const { error } = await supabase.from(kind).insert(fresh.slice(i, i + 200));
      if (error) { err = error.message; break; } ok += Math.min(200, fresh.length - i);
    }
    setBusy(false); setMsg(err ? `${ok}টি সেভ হয়েছে, তারপর ত্রুটি: ${err}` : `✅ ${ok}টি সেভ হয়েছে${skip ? `, ডুপ্লিকেট হওয়ায় ${skip}টি বাদ` : ''}`); onSaved();
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-accent">Excel/CSV ইম্পোর্ট</h2>
        <select className={inp} value={kind} onChange={(e) => { setKind(e.target.value); setMsg(''); }}><option value="shops">দোকান</option><option value="products">পণ্য</option></select>
        <input type="file" accept=".xlsx,.csv" className="text-sm" onChange={(e) => pick(e.target.files[0])} />
        <button type="button" className="block text-sm font-semibold text-accent" onClick={tpl}>⬇️ নমুনা CSV ডাউনলোড করুন</button>
        {rows && <p className="rounded-xl bg-surface p-3 text-sm">{list.length}টি {kind === 'shops' ? 'দোকান' : 'পণ্য'} পাওয়া গেছে{list.length ? `: ${list.slice(0, 3).map((o) => o.name).join(', ')}…` : '। প্রথম সারিতে কলামের নাম থাকতে হবে।'}</p>}
        {msg && <p className="text-sm">{msg}</p>}
        <div className="flex gap-2"><button className={btn + ' flex-1'} disabled={!list.length || busy} onClick={run}>{busy ? 'ইম্পোর্ট হচ্ছে…' : 'ইম্পোর্ট করুন'}</button><button className="rounded-xl bg-alt px-4" onClick={onClose}>বন্ধ</button></div>
      </div>
    </div>
  );
}

const MONTHS_BN = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
function CalendarModal({ visits, pays, proms, shops, onOpen, onClose }) {
  const [cur, setCur] = useState(() => new Date());
  const y = cur.getFullYear(), mo = cur.getMonth(), ym = `${y}-${String(mo + 1).padStart(2, '0')}`;
  const first = new Date(y, mo, 1), dim = new Date(y, mo + 1, 0).getDate(), lead = first.getDay();
  const vByD = {}, pByD = {}, prByD = {};
  visits.forEach((v) => { if (v.visited_on?.startsWith(ym)) { const d = +v.visited_on.slice(8, 10); (vByD[d] = vByD[d] || []).push(v); } });
  pays.forEach((p) => { if (p.paid_on?.startsWith(ym)) { const d = +p.paid_on.slice(8, 10); (pByD[d] = pByD[d] || []).push(p); } });
  proms.forEach((p) => { if (p.promise_on?.startsWith(ym)) { const d = +p.promise_on.slice(8, 10); (prByD[d] = prByD[d] || []).push(p); } });
  const [sel, setSel] = useState(null);
  const nm = (id) => shops.find((x) => x.id === id)?.name || 'অজানা';
  const cells = [...Array(lead).fill(null), ...Array(dim).keys()].map((x) => (x === null ? null : x + 1));
  const todayS = new Date().toLocaleDateString('en-CA');
  const d = sel ? +sel.slice(8, 10) : null;
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <button type="button" className="rounded-lg bg-accent-soft px-3 py-1 text-accent" onClick={() => { setCur(new Date(y, mo - 1, 1)); setSel(null); }}>‹</button>
          <h2 className="text-lg font-bold text-accent">{MONTHS_BN[mo]} {y}</h2>
          <button type="button" className="rounded-lg bg-accent-soft px-3 py-1 text-accent" onClick={() => { setCur(new Date(y, mo + 1, 1)); setSel(null); }}>›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-sub">{['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'].map((x) => <div key={x}>{x}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((dd, i) => {
            if (dd == null) return <div key={i} />;
            const ds = `${ym}-${String(dd).padStart(2, '0')}`, vc = (vByD[dd] || []).length, pc = (pByD[dd] || []).length, prc = (prByD[dd] || []).length;
            return (
              <button type="button" key={i} onClick={() => setSel(ds)} className={`aspect-square rounded-lg border text-xs ${ds === todayS ? 'border-accent' : 'border-line'} ${sel === ds ? 'bg-accent-soft' : 'bg-alt'}`}>
                <div className="font-semibold">{dd}</div>
                <div className="flex justify-center gap-0.5">{vc > 0 && <span className="text-accent">●</span>}{pc > 0 && <span className="text-warn">●</span>}{prc > 0 && <span className="text-danger">●</span>}</div>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-sub">🟢 ভিজিট · 🟡 আদায় · 🔴 আদায়ের তারিখ</p>
        {sel && (
          <div className="space-y-2 rounded-xl border border-line bg-alt p-3">
            <b>{sel}</b>
            {(vByD[d] || []).map((v) => <button type="button" key={v.id} onClick={() => onOpen(v.shop_id)} className="block w-full text-left text-sm">🏪 {nm(v.shop_id)}{v.note ? ` — ${v.note}` : ''}</button>)}
            {(pByD[d] || []).map((p) => <button type="button" key={p.id} onClick={() => onOpen(p.shop_id)} className="block w-full text-left text-sm text-accent">💰 {nm(p.shop_id)} — ৳{p.amount}</button>)}
            {(prByD[d] || []).map((p) => <button type="button" key={p.id} onClick={() => onOpen(p.shop_id)} className="block w-full text-left text-sm text-danger">📅 {nm(p.shop_id)}{p.amount ? ` — ৳${p.amount}` : ''}</button>)}
            {!(vByD[d] || []).length && !(pByD[d] || []).length && !(prByD[d] || []).length && <p className="text-xs text-sub">এই দিনে কিছু নেই।</p>}
          </div>
        )}
        <button type="button" className="w-full rounded-xl bg-alt px-4 py-2" onClick={onClose}>বন্ধ</button>
      </div>
    </div>
  );
}

function DupModal({ groups, areas, visits, orders, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const cnt = (id) => `${visits.filter((x) => x.shop_id === id).length} ভিজিট, ${orders.filter((x) => x.shop_id === id).length} অর্ডার`;
  const merge = async (keep, g) => {
    if (!confirm(`"${keep.name}" রাখা হবে। বাকিগুলোর ভিজিট, অর্ডার ও আদায় এতে যুক্ত হবে এবং সেই দোকান মুছে যাবে। নিশ্চিত?`)) return;
    setBusy(true);
    for (const o of g.filter((x) => x.id !== keep.id)) {
      const { error } = await supabase.rpc('merge_shops', { p_keep: keep.id, p_drop: o.id });
      if (error) { alert(error.message); break; }
    }
    setBusy(false); onDone();
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-accent">সম্ভাব্য ডুপ্লিকেট</h2><button className="text-sm" onClick={onClose}>বন্ধ</button></div>
        <p className="text-xs text-sub">একই ফোন, অথবা একই এলাকায় একই নাম। যেটি রাখতে চান সেটির "রাখুন" চাপুন।</p>
        {groups.map((g, gi) => (
          <div key={gi} className="space-y-2 rounded-2xl border border-line bg-surface p-3">
            {g.map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0"><b className="block truncate">{x.name}</b><p className="truncate text-xs text-sub">{[x.phone, x.areas?.name, x.address].filter(Boolean).join(' · ')}</p><p className="text-xs text-sub">{cnt(x.id)}</p></div>
                <button className="shrink-0 rounded-lg bg-accent-grad px-3 py-1.5 text-xs font-semibold text-on-accent" disabled={busy} onClick={() => merge(x, g)}>✔ রাখুন</button>
              </div>
            ))}
          </div>
        ))}
        {!groups.length && <p className="p-4 text-center text-sm">🎉 কোনো ডুপ্লিকেট নেই।</p>}
      </div>
    </div>
  );
}

const THEMES = [['classic', '🍃', 'আগের থিম (হালকা সবুজ)'], ['premium', '🌿', 'Premium Forest'], ['light', '☀️', 'Light'], ['dark', '🌙', 'Dark'], ['andromeda', '🌌', 'Andromeda']];
function ThemeSwitcher() {
  const [open, setOpen] = useState(false), [cur, setCur] = useState('classic');
  useEffect(() => { setCur(document.documentElement.dataset.theme || 'classic'); }, []);
  const pick = (k) => { document.documentElement.dataset.theme = k; try { localStorage.setItem('field-theme', k); } catch {} setCur(k); setOpen(false); };
  return (
    <div className="relative">
      <button title="থিম পরিবর্তন" className="rounded-xl border border-line bg-alt px-2.5 py-1.5 text-base" onClick={() => setOpen(!open)}>{THEMES.find((t) => t[0] === cur)?.[1]}</button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-48 rounded-2xl border border-line bg-surface p-2 shadow-xl">
          <p className="px-3 py-1 text-xs text-sub">থিম বেছে নিন</p>
          {THEMES.map(([k, e, l]) => <button key={k} onClick={() => pick(k)} className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold ${cur === k ? 'bg-accent-soft text-accent' : 'text-main'}`}>{e} {l}</button>)}
        </div>
      )}
    </div>
  );
}

function AddrField({ v, setV, shops }) {
  const dv = DIV.find((x) => x[1] === v.division), ds = DIS.find((x) => x[2] === v.district && x[1] === dv?.[0]);
  const sug = [...new Set(shops.filter((x) => x.village && x.upazila === v.upazila && x.district === v.district).map((x) => x.village))];
  const set = (o) => setV({ ...v, ...o });
  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <p className="text-xs text-sub">ঠিকানা: বিভাগ → জেলা → উপজেলা → গ্রাম</p>
      <select className={inp} value={v.division || ''} onChange={(e) => set({ division: e.target.value, district: '', upazila: '', village: '' })}>
        <option value="">বিভাগ বেছে নিন</option>{DIV.map((x) => <option key={x[0]} value={x[1]}>{x[1]}</option>)}
      </select>
      <select className={inp} disabled={!dv} value={v.district || ''} onChange={(e) => set({ district: e.target.value, upazila: '', village: '' })}>
        <option value="">জেলা বেছে নিন</option>{DIS.filter((x) => x[1] === dv?.[0]).map((x) => <option key={x[0]} value={x[2]}>{x[2]}</option>)}
      </select>
      <select className={inp} disabled={!ds} value={v.upazila || ''} onChange={(e) => set({ upazila: e.target.value, village: '' })}>
        <option value="">উপজেলা বেছে নিন</option>{UPA.filter((x) => x[1] === ds?.[0]).map((x) => <option key={x[0]} value={x[2]}>{x[2]}</option>)}
      </select>
      <input className={inp} list="vil" placeholder="গ্রাম / মহল্লা / বাজার" value={v.village || ''} onChange={(e) => set({ village: e.target.value })} />
      <datalist id="vil">{sug.map((x) => <option key={x} value={x} />)}</datalist>
    </div>
  );
}

function MapPicker({ q0, init, onPick, onClose }) {
  const ref = useRef(null), mk = useRef(null), mp = useRef(null), Lr = useRef(null), tm = useRef(null), rid = useRef(0);
  const [q, setQ] = useState(q0 || ''), [res, setRes] = useState([]), [sug, setSug] = useState([]), [pt, setPt] = useState(init), [msg, setMsg] = useState('');
  const put = (lat, lng, z) => {
    const L = Lr.current, m = mp.current; if (!m) return;
    if (mk.current) mk.current.setLatLng([lat, lng]);
    else {
      mk.current = L.marker([lat, lng], { draggable: true, icon: L.divIcon({ html: '<div style="font-size:32px;line-height:32px">📍</div>', className: '', iconSize: [32, 32], iconAnchor: [16, 32] }) }).addTo(m);
      mk.current.on('dragend', () => { const g = mk.current.getLatLng(); setPt({ lat: g.lat, lng: g.lng }); });
    }
    if (z) m.setView([lat, lng], z);
    setPt({ lat, lng });
  };
  useEffect(() => {
    let alive = true;
    import('leaflet').then((L) => {
      if (!alive || !ref.current) return;
      Lr.current = L;
      const m = (mp.current = L.map(ref.current).setView(init ? [init.lat, init.lng] : [23.8103, 90.4125], init ? 16 : 7));
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      m.on('click', (e) => put(e.latlng.lat, e.latlng.lng));
      if (init) put(init.lat, init.lng);
      setTimeout(() => m.invalidateSize(), 200);
    });
    return () => { alive = false; mp.current?.remove(); mp.current = null; mk.current = null; };
  }, []);
  const typeahead = (val) => {
    setQ(val); clearTimeout(tm.current);
    if (val.trim().length < 2) { setSug([]); return; }
    tm.current = setTimeout(async () => {
      const id = ++rid.current, c = mp.current?.getCenter();
      try {
        const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(val)}&limit=7&bbox=88.0,20.5,92.7,26.7${c ? `&lat=${c.lat}&lon=${c.lng}` : ''}`);
        const d = await r.json();
        if (id === rid.current) setSug((d.features || []).map((f) => { const p = f.properties || {}; return { id: `${p.osm_type}${p.osm_id}`, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], title: p.name || p.street || p.city || p.state || '', sub: [p.name && p.street ? p.street : '', p.district || p.locality, p.city, p.state].filter(Boolean).join(', ') }; }).filter((x) => x.title));
      } catch {}
    }, 350);
  };
  const pickSug = (x) => { put(x.lat, x.lng, 17); setQ(x.title); setSug([]); setRes([]); setMsg(''); };
  const search = async (e) => {
    e.preventDefault(); if (!q.trim()) return; setSug([]); setMsg('খোঁজা হচ্ছে…');
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=bd&accept-language=bn,en&q=${encodeURIComponent(q)}`);
      const d = await r.json(); setRes(d);
      if (d[0]) { put(+d[0].lat, +d[0].lon, 16); setMsg(''); } else setMsg('কিছু পাওয়া যায়নি। অন্য শব্দে খুঁজুন, অথবা ম্যাপে চাপ দিয়ে বসান।');
    } catch { setMsg('সার্চ করা যায়নি। ইন্টারনেট দেখুন, অথবা ম্যাপে চাপ দিয়ে বসান।'); }
  };
  return (
    <div className="bg-page fixed inset-0 z-40 flex flex-col" onClick={(e) => e.stopPropagation()}>
      <form onSubmit={search} className="space-y-2 border-b border-line bg-header p-3">
        <div className="flex gap-2"><input className={inp} placeholder="জায়গা, বাজার বা দোকানের নাম লিখুন…" value={q} onChange={(e) => typeahead(e.target.value)} autoComplete="off" /><button className={btn + ' shrink-0'}>খুঁজুন</button></div>
        {sug.length > 0 && <div className="max-h-60 overflow-auto rounded-xl border border-line bg-surface">{sug.map((x) => <button type="button" key={x.id} onClick={() => pickSug(x)} className="flex w-full items-start gap-2 border-b border-line px-3 py-2 text-left text-sm last:border-0"><span>📍</span><span className="min-w-0"><b className="block truncate">{x.title}</b><span className="block truncate text-xs text-sub">{x.sub}</span></span></button>)}</div>}
        {msg && <p className="text-xs">{msg}</p>}
        {res.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1">{res.map((x) => <button type="button" key={x.place_id} onClick={() => put(+x.lat, +x.lon, 17)} className="shrink-0 rounded-full border border-line bg-alt px-3 py-1 text-xs">{String(x.display_name).split(',').slice(0, 2).join(',')}</button>)}</div>}
      </form>
      <div ref={ref} className="relative z-0 flex-1" style={{ minHeight: 280 }} />
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-header p-3 text-sm">
        <button type="button" className="rounded-xl bg-accent-soft px-3 py-2 font-semibold text-accent" onClick={() => navigator.geolocation.getCurrentPosition((g) => put(g.coords.latitude, g.coords.longitude, 17), () => setMsg('লোকেশন পাওয়া যায়নি'), { enableHighAccuracy: true, timeout: 15000 })}>📍 আমার অবস্থান</button>
        <span className="flex-1 text-xs text-sub">{pt ? `${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)} (পিন টেনে সরানো যায়)` : 'ম্যাপে চাপ দিয়ে পিন বসান'}</span>
        <button type="button" className="rounded-xl bg-alt px-3 py-2" onClick={onClose}>বাতিল</button>
        <button type="button" className={btn + ' !py-2'} disabled={!pt} onClick={() => onPick(pt.lat, pt.lng)}>✔ এই লোকেশন নিন</button>
      </div>
    </div>
  );
}

function RouteModal({ shops, due, onClose, onOpen }) {
  const [pos, setPos] = useState(null);
  const lim = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA'), ids = new Set(due.map((x) => x.s.id));
  const cand = [...due.map((x) => x.s), ...shops.filter((x) => !ids.has(x.id) && overdue(x))];
  const geo = cand.filter((x) => x.lat != null && x.lng != null), nog = cand.filter((x) => x.lat == null || x.lng == null);
  const route = order(geo, pos);
  const go = () => {
    const p = route.slice(0, 9).map((x) => `${x.lat},${x.lng}`);
    window.open(`https://www.google.com/maps/dir/?api=1${pos ? `&origin=${pos.lat},${pos.lng}` : ''}&destination=${p[p.length - 1]}${p.length > 1 ? `&waypoints=${p.slice(0, -1).join('|')}` : ''}&travelmode=driving`, '_blank');
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-accent">🧭 আজকের রুট</h2><button className="text-sm" onClick={onClose}>বন্ধ</button></div>
        <p className="text-xs text-sub">বকেয়া/আজকের ভিজিট ও গ্রেড অনুযায়ী ভিজিটের সময় পেরোনো দোকান, কাছেরটি আগে সাজানো।</p>
        <button className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => navigator.geolocation.getCurrentPosition((g) => setPos({ lat: g.coords.latitude, lng: g.coords.longitude }), () => alert('লোকেশনের অনুমতি দিন ও GPS চালু করুন'), { enableHighAccuracy: true, timeout: 15000 })}>{pos ? '✅ আপনার অবস্থান নেওয়া হয়েছে' : '📍 আমার অবস্থান থেকে সাজান'}</button>
        {route.map((x, i) => (
          <button key={x.id} onClick={() => onOpen(x)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-alt p-3 text-left text-sm">
            <b className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-grad text-on-accent">{i + 1}</b>
            <span className="min-w-0 flex-1"><b className="block truncate">{x.name}</b><span className="block truncate text-xs text-sub">{addr(x) || x.phone || ''}</span></span>
            {pos && <span className="shrink-0 text-xs text-accent">{km(pos, x).toFixed(1)} কিমি</span>}
          </button>
        ))}
        {!route.length && <p className="p-3 text-center text-sm text-sub">আজ কোনো বকেয়া বা দীর্ঘদিন ভিজিট না হওয়া দোকান (লোকেশন সহ) নেই। 🎉</p>}
        {nog.length > 0 && <p className="text-xs text-sub">লোকেশন সেভ নেই বলে রুটে নেই: {nog.slice(0, 6).map((x) => x.name).join(', ')}{nog.length > 6 ? '…' : ''}</p>}
        {route.length > 0 && <button className={btn + ' w-full'} onClick={go}>🧭 Google Maps-এ রুট খুলুন{route.length > 9 ? ' (প্রথম ৯টি)' : ''}</button>}
      </div>
    </div>
  );
}

function ActivityModal({ users, onClose }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { supabase.from('activity_log').select('*').order('created_at', { ascending: false }).limit(150).then((r) => setRows(r.data || [])); }, []);
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'সিস্টেম'; };
  const E = { shops: 'দোকান', products: 'পণ্য', areas: 'এলাকা', orders: 'অর্ডার', payments: 'আদায়', visits: 'ভিজিট', competitors: 'প্রতিযোগীর তথ্য' }, A = { INSERT: 'যোগ করেছে', UPDATE: 'এডিট করেছে', DELETE: 'মুছেছে' };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-2 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-accent">🕘 অ্যাক্টিভিটি লগ</h2><button className="text-sm" onClick={onClose}>বন্ধ</button></div>
        {rows === null && <p className="text-sm text-sub">লোড হচ্ছে…</p>}
        {rows?.map((x) => (
          <div key={x.id} className="rounded-xl border border-line bg-alt p-3 text-sm">
            <p><b>{nm(x.user_id)}</b> {E[x.entity] || x.entity} <b className={x.action === 'DELETE' ? 'text-danger' : 'text-accent'}>{A[x.action]}</b>{x.label ? `: ${x.label}` : ''}</p>
            <p className="text-xs text-sub">{new Date(x.created_at).toLocaleString('bn-BD')}</p>
          </div>
        ))}
        {rows && !rows.length && <p className="text-sm text-sub">এখনো কোনো লগ নেই। (update-v10.sql চালানো হয়েছে তো?)</p>}
      </div>
    </div>
  );
}

function MyTarget({ vlog, orders, me }) {
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7), [t, setT] = useState({});
  const ld = async () => { const r = await supabase.from('targets').select('*').eq('user_id', me).eq('month', m).maybeSingle(); setT(r.data || {}); };
  useEffect(() => { ld(); }, []);
  const save = async (f, val) => { const { error } = await supabase.from('targets').upsert({ user_id: me, month: m, [f]: val === '' ? null : Number(val) }, { onConflict: 'user_id,month' }); if (error) alert(error.message); ld(); };
  const v = vlog.filter((x) => x.visited_on.startsWith(m)).length, sales = orders.filter((o) => o.ordered_on.startsWith(m)).reduce((a, o) => a + Number(o.total), 0);
  const bar = (label, val, tg) => { const pc = tg ? Math.min(100, (val / tg) * 100) : 0; return <div className="mt-2 text-sm">{label}: <b>{val}</b>{tg ? ` / ${tg} (${Math.round(pc)}%)` : ' (টার্গেট দিন)'}<div className="mt-1 h-2 rounded-full bg-alt"><div className="h-2 rounded-full bg-accent" style={{ width: `${pc}%` }} /></div></div>; };
  const hitTarget = t.sales && sales >= Number(t.sales);
  const commission = r2(sales * (Number(t.commission_rate) || 0) / 100 + (hitTarget ? Number(t.bonus) || 0 : 0));
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent">🎯 আমার এই মাসের টার্গেট</h3>
      {bar('ভিজিট', v, t.visits)}{bar('বিক্রি ৳', sales, t.sales)}
      <div className="mt-3 flex gap-2">
        <input key={`v${t.visits ?? ''}`} className={inp} type="number" placeholder="ভিজিট টার্গেট" defaultValue={t.visits ?? ''} onBlur={(e) => save('visits', e.target.value)} />
        <input key={`s${t.sales ?? ''}`} className={inp} type="number" placeholder="বিক্রির টার্গেট ৳" defaultValue={t.sales ?? ''} onBlur={(e) => save('sales', e.target.value)} />
      </div>
      <div className="mt-4 rounded-xl bg-accent-soft p-3">
        <div className="flex items-center justify-between"><h4 className="text-sm font-bold text-accent">💵 কমিশন/ইনসেন্টিভ</h4><b className="text-lg text-accent">৳{commission}</b></div>
        <p className="mt-1 text-xs text-sub">বিক্রি ৳{sales} × {Number(t.commission_rate) || 0}% কমিশন{t.bonus ? ` + টার্গেট পূরণ বোনাস ৳${t.bonus}${hitTarget ? ' (পেয়েছেন)' : ' (এখনো টার্গেট পূরণ হয়নি)'}` : ''}</p>
        <div className="mt-3 flex gap-2">
          <input key={`c${t.commission_rate ?? ''}`} className={inp} type="number" step="0.1" placeholder="কমিশনের হার (%)" defaultValue={t.commission_rate ?? ''} onBlur={(e) => save('commission_rate', e.target.value)} />
          <input key={`b${t.bonus ?? ''}`} className={inp} type="number" placeholder="টার্গেট পূরণ বোনাস (৳)" defaultValue={t.bonus ?? ''} onBlur={(e) => save('bonus', e.target.value)} />
        </div>
        <p className="mt-1 text-xs text-sub">💡 হার ও বোনাস সাধারণত মালিক/অ্যাডমিন সেট করেন।</p>
      </div>
    </div>
  );
}

function VoiceInput({ value, onChange, placeholder }) {
  const [on, setOn] = useState(false), rec = useRef(null);
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const toggle = () => {
    if (on) { rec.current?.stop(); return; }
    const r = new SR(); r.lang = 'bn-BD'; r.continuous = true; r.interimResults = false;
    let base = value ? value.trim() + ' ' : '';
    r.onresult = (e) => { let t = ''; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript; if (t) { base += t.trim() + ' '; onChange(base.trim()); } };
    r.onend = () => setOn(false);
    r.onerror = (e) => { setOn(false); if (e.error === 'not-allowed') alert('মাইক্রোফোনের অনুমতি দিন'); else if (e.error === 'network') alert('ভয়েস টাইপিংয়ে ইন্টারনেট লাগে'); };
    rec.current = r; r.start(); setOn(true);
  };
  return (
    <div className="relative">
      <textarea rows={2} className={inp + (SR ? ' pr-12' : '')} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      {SR && <button type="button" title="মুখে বলুন (বাংলা)" onClick={toggle} className={`absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full text-lg ${on ? 'animate-pulse bg-danger text-inverse' : 'bg-accent-soft text-accent'}`}>🎤</button>}
      {on && <p className="mt-1 text-xs text-danger">🔴 শুনছি… বাংলায় বলুন, শেষ হলে 🎤 আবার চাপুন</p>}
    </div>
  );
}

function Scanner({ onCode, onClose, msg }) {
  const vid = useRef(null), cb = useRef(onCode), last = useRef({ c: '', t: 0 }), [err, setErr] = useState('');
  cb.current = onCode;
  useEffect(() => {
    let stop = false, stream, ctl;
    const fire = (c) => { if (stop || (c === last.current.c && Date.now() - last.current.t < 2500)) return; last.current = { c, t: Date.now() }; cb.current(c); };
    (async () => {
      try {
        if ('BarcodeDetector' in window) {
          const det = new window.BarcodeDetector();
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          vid.current.srcObject = stream; await vid.current.play();
          const tick = async () => { if (stop) return; try { const r = await det.detect(vid.current); if (r[0]?.rawValue) fire(r[0].rawValue); } catch {} setTimeout(tick, 250); };
          tick();
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          ctl = await new BrowserMultiFormatReader().decodeFromVideoDevice(undefined, vid.current, (res) => { if (res) fire(res.getText()); });
        }
      } catch { setErr('ক্যামেরা চালু করা যায়নি। ক্যামেরার অনুমতি দিন।'); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); ctl?.stop(); };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" onClick={(e) => e.stopPropagation()}>
      <video ref={vid} className="min-h-0 flex-1 object-cover" playsInline muted />
      <div className="pointer-events-none absolute inset-x-8 top-1/3 h-32 rounded-2xl border-2 border-white/80" />
      <div className="space-y-2 bg-black p-4 text-center text-sm text-white">
        <p>{err || msg || 'বারকোড বা QR কোডের ওপর ক্যামেরা ধরুন'}</p>
        <button type="button" className="rounded-xl bg-white px-6 py-2 font-semibold text-black" onClick={onClose}>✔ শেষ</button>
      </div>
    </div>
  );
}
