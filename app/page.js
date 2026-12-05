'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

const inp = 'w-full rounded-xl border border-emerald-900/15 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pat/40';
const btn = 'rounded-xl bg-pat text-white font-semibold px-4 py-2.5 shadow-sm hover:bg-emerald-800 active:scale-95 transition';

const QK = 'fq', NET = /fetch|network|load failed/i;
const getQ = () => { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch { return []; } };
const putQ = (a) => localStorage.setItem(QK, JSON.stringify(a));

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
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const waUrl = (shop, o) => {
  const lines = ['📦 অর্ডার স্লিপ', `দোকান: ${shop.name}`, `তারিখ: ${o.ordered_on}`, ...(o.items || []).map((i) => `• ${i.name} × ${i.qty} = ৳${i.qty * i.price}`), `মোট: ৳${o.total}`, `নগদ/অগ্রিম: ৳${o.paid || 0}`, `এই অর্ডারের বাকি: ৳${o.total - (o.paid || 0)}`];
  let n = String(shop.phone || '').replace(/\D/g, ''); if (n.startsWith('0')) n = '88' + n;
  return `https://wa.me/${n}?text=${encodeURIComponent(lines.join('\n'))}`;
};
function printSlip(shop, o, by) {
  const rows = (o.items || []).map((i) => `<tr><td>${esc(i.name)}</td><td>${i.qty}</td><td>৳${i.price}</td><td>৳${i.qty * i.price}</td></tr>`).join('');
  const w = window.open('', '_blank'); if (!w) return alert('পপ-আপ ব্লক হয়েছে, অনুমতি দিন');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>অর্ডার স্লিপ</title><style>body{font-family:sans-serif;padding:20px;max-width:520px;margin:auto}h2{color:#2F7A66}table{width:100%;border-collapse:collapse;margin:12px 0}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left}.r{text-align:right}</style><h2>অর্ডার স্লিপ</h2><p><b>${esc(shop.name)}</b><br>${esc(shop.address)}<br>${esc(shop.phone)}</p><p>তারিখ: ${esc(o.ordered_on)}</p><table><tr><th>পণ্য</th><th>পরিমাণ</th><th>দাম</th><th>মোট</th></tr>${rows}</table><p class="r"><b>সর্বমোট: ৳${o.total}</b><br>নগদ/অগ্রিম: ৳${o.paid || 0}<br><b>এই অর্ডারের বাকি: ৳${o.total - (o.paid || 0)}</b></p><p>প্রতিনিধি: ${esc(by)}</p>`);
  w.document.close(); w.focus(); setTimeout(() => w.print(), 400);
}
const mapUrl = (x) => x.lat != null && x.lng != null ? `https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}` : `https://www.google.com/maps/search/${encodeURIComponent(`${x.name} ${x.address || ''}`)}`;
const km = (a, b) => { const r = (x) => (x * Math.PI) / 180, dA = r(b.lat - a.lat), dO = r(b.lng - a.lng); const h = Math.sin(dA / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dO / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const b64 = (t) => { const p = '='.repeat((4 - (t.length % 4)) % 4), r = atob((t + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };
async function subscribePush() {
  const reg = await navigator.serviceWorker.ready;
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) }));
  await supabase.from('push_subs').upsert({ endpoint: sub.toJSON().endpoint, sub: sub.toJSON() }, { onConflict: 'endpoint' });
}

export default function App() {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); });
    navigator.storage?.persist?.();
    const { data: l } = supabase.auth.onAuthStateChange((e, s) => { if (s) setUser(s.user); else if (e === 'SIGNED_OUT') setUser(null); });
    return () => l.subscription.unsubscribe();
  }, []);
  if (!ready) return <p className="p-10 text-center">লোড হচ্ছে…</p>;
  return user ? <Main user={user} /> : <Login />;
}

function Login() {
  const [m, setM] = useState('in'), [e, setE] = useState(''), [p, setP] = useState(''), [msg, setMsg] = useState('');
  const go = async (ev) => {
    ev.preventDefault();
    const { error } = m === 'in' ? await supabase.auth.signInWithPassword({ email: e, password: p }) : await supabase.auth.signUp({ email: e, password: p });
    setMsg(error ? error.message : m === 'up' ? 'অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করুন।' : '');
  };
  return (
    <main className="min-h-screen grid place-items-center bg-mist p-5">
      <form onSubmit={go} className="w-full max-w-sm space-y-3 rounded-3xl border border-emerald-900/10 bg-white p-6 shadow-lg">
        <div className="mx-auto h-14 w-14 rounded-full bg-pat ring-8 ring-emerald-100" />
        <h1 className="text-center text-2xl font-bold text-pat">ফিল্ড মার্কেটিং</h1>
        <input className={inp} type="email" placeholder="ইমেইল" value={e} onChange={(x) => setE(x.target.value)} required />
        <input className={inp} type="password" placeholder="পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)" value={p} onChange={(x) => setP(x.target.value)} required minLength={6} />
        {msg && <p className="text-sm text-rose-700">{msg}</p>}
        <button className={btn + ' w-full'}>{m === 'in' ? 'লগইন করুন' : 'অ্যাকাউন্ট খুলুন'}</button>
        <button type="button" className="w-full rounded-xl border border-emerald-900/15 bg-white py-2.5 text-sm font-semibold" onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}>🔵 Google দিয়ে লগইন</button>
        <button type="button" className="w-full text-sm text-pat underline" onClick={() => setM(m === 'in' ? 'up' : 'in')}>
          {m === 'in' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'আগে থেকে অ্যাকাউন্ট আছে'}
        </button>
      </form>
    </main>
  );
}

function Main({ user }) {
  const [tab, setTab] = useState('home'), [areas, setAreas] = useState([]), [shops, setShops] = useState([]), [prods, setProds] = useState([]);
  const [q, setQ] = useState(''), [af, setAf] = useState(''), [modal, setModal] = useState(null);
  const [pending, setPending] = useState(0), [online, setOnline] = useState(true);
  const [role, setRole] = useState('staff'), [users, setUsers] = useState([]), [det, setDet] = useState(null), [visits, setVisits] = useState([]);
  const [perm, setPerm] = useState(''), [sa, setSa] = useState([]), [pos, setPos] = useState(null), [orders, setOrders] = useState([]), [pays, setPays] = useState([]), [view, setView] = useState('list');
  const admin = role === 'admin';
  const load = async () => {
    const [a, s, p] = await Promise.all([
      supabase.from('areas').select('*').order('name'),
      supabase.from('shops').select('*,areas(name)').order('created_at', { ascending: false }),
      supabase.from('products').select('*').order('name'),
    ]);
    if (a.error || s.error || p.error) { try { const c = JSON.parse(localStorage.getItem('fc') || '{}'); setAreas(c.a || []); setShops(c.s || []); setProds(c.p || []); setVisits(c.v || []); setOrders(c.o || []); setPays(c.y || []); } catch {} return; }
    const vs = await supabase.from('visits').select('*').order('visited_on', { ascending: false }).limit(2000), vd = vs.data || [];
    const os = await supabase.from('orders').select('*').order('ordered_on', { ascending: false }).limit(2000), ys = await supabase.from('payments').select('*').limit(2000), od = os.data || [], yd = ys.data || [];
    setAreas(a.data); setShops(s.data); setProds(p.data); setVisits(vd); setOrders(od); setPays(yd);
    try { localStorage.setItem('fc', JSON.stringify({ a: a.data, s: s.data, p: p.data, v: vd, o: od, y: yd })); } catch {}
  };
  const flush = async () => {
    if (!navigator.onLine) return;
    const list = getQ(), rest = [];
    for (const it of list) {
      const { error } = await supabase.from(it.t).insert(it.r);
      if (error && NET.test(error.message)) rest.push(it);
      else if (error) alert('সংরক্ষণ হয়নি: ' + error.message);
    }
    putQ(rest); setPending(rest.length); if (list.length) load();
  };
  useEffect(() => {
    const on = () => { setOnline(navigator.onLine); flush(); }, pop = () => setDet(null);
    setOnline(navigator.onLine); setPending(getQ().length); load(); loadMe(); flush();
    addEventListener('online', on); addEventListener('offline', on); addEventListener('popstate', pop);
    return () => { removeEventListener('online', on); removeEventListener('offline', on); removeEventListener('popstate', pop); };
  }, []);
  const has = (t, s) => t.toLowerCase().includes(s.toLowerCase());
  const fs = useMemo(() => shops.filter((x) => (!af || x.area_id === af) && has(`${x.name} ${x.owner || ''} ${x.address || ''}`, q)), [shops, q, af]);
  const fp = useMemo(() => prods.filter((x) => has(`${x.name} ${x.brand || ''} ${x.category || ''}`, q)), [prods, q]);
  const today = new Date().toLocaleDateString('en-CA'), in7 = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA');
  const due = useMemo(() => {
    const seen = {}, out = [];
    visits.forEach((x) => { if (seen[x.shop_id]) return; seen[x.shop_id] = 1; const sh = shops.find((y) => y.id === x.shop_id); if (x.next_visit && sh) out.push({ s: sh, d: x.next_visit, mine: x.user_id }); });
    return out.sort((a, b) => a.d.localeCompare(b.d));
  }, [visits, shops]);
  const dueL = due.filter((x) => (admin || x.mine === user.id) && x.d <= in7);
  useEffect(() => { setPerm(typeof Notification === 'undefined' ? 'na' : Notification.permission); }, []);
  useEffect(() => { if (perm === 'granted') subscribePush().catch(() => {}); }, [perm]);
  useEffect(() => {
    const n = dueL.filter((x) => x.d <= today).length;
    if (perm !== 'granted' || !n || localStorage.getItem('fn') === today) return;
    localStorage.setItem('fn', today);
    navigator.serviceWorker?.ready.then((r) => r.showNotification('ভিজিটের রিমাইন্ডার', { body: `${n}টি দোকানে আজ বা বকেয়া ভিজিট আছে`, icon: '/icon-192.png' }));
  }, [perm, dueL.length]);
  const dupG = useMemo(() => (admin ? dupGroups(shops) : []), [shops, admin]);
  const fsn = useMemo(() => pos ? fs.map((x) => ({ ...x, dist: x.lat != null && x.lng != null ? km(pos, x) : null })).sort((a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9)) : fs, [fs, pos]);
  const del = async (t, id) => { if (confirm('মুছে ফেলবেন?')) { const { error } = await supabase.from(t).delete().eq('id', id); if (error) alert('মুছতে ইন্টারনেট দরকার'); else { load(); return true; } } };
  const open = (k, row) => { history.pushState({ d: 1 }, ''); setDet({ k, row }); };
  const loadMe = async () => {
    const m = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (m.data) setRole(m.data.role);
    { const u = await supabase.from('profiles').select('*').order('created_at'); setUsers(u.data || []); const x = await supabase.from('staff_areas').select('*'); setSa(x.data || []); }
  };
  const F = {
    shops: ['দোকান', 'shops', [['name', 'দোকানের নাম *', 'text', 1], ['owner', 'মালিকের নাম'], ['phone', 'ফোন', 'tel'], ['address', 'ঠিকানা'], ['lat', 'লোকেশন', 'gps'], ['lng', '', 'hid'], ['area_id', 'এলাকা', 'sel'], ['last_visit', 'সর্বশেষ ভিজিট', 'date'], ['visit_note', 'ভিজিট নোট']]],
    products: ['পণ্য', 'products', [['name', 'পণ্যের নাম *', 'text', 1], ['brand', 'ব্র্যান্ড'], ['category', 'ক্যাটাগরি'], ['price', 'দাম (৳)', 'number'], ['unit', 'একক (পিস/কার্টন)'], ['image_url', 'পণ্যের ছবি', 'img'], ['note', 'নোট']]],
    areas: ['এলাকা', 'areas', [['name', 'এলাকার নাম *', 'text', 1]]],
    visits: ['ভিজিট', 'visits', [['shop_id', '', 'hid'], ['visited_on', 'ভিজিটের তারিখ', 'date', 1], ['note', 'ভিজিটের নোট (কী আলোচনা/অর্ডার হলো)'], ['next_visit', 'পরবর্তী ভিজিটের তারিখ (ঐচ্ছিক)', 'date'], ['photo_url', 'ভিজিটের ছবি', 'img'], ['lat', 'চেক-ইন', 'chk'], ['lng', '', 'hid'], ['dist_m', '', 'hid'], ['verified', '', 'hid']]],
    payments: ['আদায়', 'payments', [['shop_id', '', 'hid'], ['amount', 'আদায়ের পরিমাণ (৳) *', 'number', 1], ['paid_on', 'তারিখ', 'date', 1], ['note', 'নোট']]],
  };
  const nav = [['home', 'হোম', '🏠'], ['shops', 'দোকান', '🏪'], ['prods', 'পণ্য', '📦'], ['rep', 'রিপোর্ট', '📊'], ...(admin ? [['users', 'ইউজার', '👥']] : [])];
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="sticky top-0 z-10 rounded-b-3xl border-b border-emerald-900/10 bg-white/95 p-4 text-ink shadow-sm backdrop-blur">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-pat">ফিল্ড মার্কেটিং</h1>
          <button className="text-sm text-pat underline" onClick={() => supabase.auth.signOut()}>লগআউট</button>
        </div>
        {(tab === 'shops' || tab === 'prods') && (
          <div className="mt-3 flex gap-2">
            <input className={inp + ' text-ink'} placeholder="🔍 খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />
            {tab === 'shops' && (
              <select className={inp + ' w-40 text-ink'} value={af} onChange={(e) => setAf(e.target.value)}>
                <option value="">সব এলাকা</option>
                {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            )}
          </div>
        )}
      </header>
      {(pending > 0 || !online) && <p className="mx-4 mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{!online ? '📴 অফলাইন মোড। ' : ''}{pending > 0 ? `${pending}টি তথ্য ইন্টারনেটের অপেক্ষায়, সংযোগ এলে নিজে থেকে সেভ হবে।` : 'নতুন তথ্য যোগ করলে ফোনে জমা থাকবে।'}</p>}
      <main className="space-y-3 p-4">
        {tab === 'home' && (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[['দোকান', shops.length, 'bg-rose-50 text-rose-900 border border-rose-100'], ['পণ্য', prods.length, 'bg-amber-50 text-amber-900 border border-amber-100'], ['এলাকা', areas.length, 'bg-emerald-50 text-emerald-900 border border-emerald-100']].map(([l, n, c]) => (
                <div key={l} className={`rounded-2xl p-4 ${c}`}><p className="text-3xl font-bold">{n}</p><p className="text-sm">{l}</p></div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.keys(F).filter((k) => !['visits', 'payments'].includes(k) && (admin || k === 'shops')).map((k) => <button key={k} className={btn} onClick={() => setModal({ k })}>+ নতুন {F[k][0]}</button>)}
              {admin && <button className="rounded-xl bg-emerald-100 px-4 py-2.5 font-semibold text-pat" onClick={() => setModal({ k: 'import' })}>⬆️ Excel/CSV ইম্পোর্ট</button>}
            </div>
            {admin && dupG.length > 0 && <button className="w-full rounded-xl border border-rose-100 bg-rose-50 p-3 text-sm font-semibold text-rose-900" onClick={() => setModal({ k: 'dups' })}>⚠️ {dupG.length}টি সম্ভাব্য ডুপ্লিকেট দোকান, দেখুন ও এক করুন</button>}
            {perm === 'default' && <button className="w-full rounded-xl bg-amber-50 p-3 text-sm text-amber-900" onClick={async () => setPerm(await Notification.requestPermission())}>🔔 ভিজিটের রিমাইন্ডার চালু করুন</button>}
            {dueL.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-amber-100 bg-amber-50 p-3">
                <h2 className="font-bold text-amber-900">📅 ভিজিটের সময়</h2>
                {dueL.slice(0, 8).map(({ s: sh, d }) => (
                  <button key={sh.id} onClick={() => open('shops', sh)} className="flex w-full justify-between rounded-xl bg-white p-3 text-left text-sm">
                    <span>{sh.name}</span><b className={d < today ? 'text-rose-700' : 'text-pat'}>{d < today ? 'বকেয়া · ' : d === today ? 'আজ · ' : ''}{d}</b>
                  </button>
                ))}
              </div>
            )}
            {areas.length > 0 && <div className="flex flex-wrap gap-2">{areas.map((a) => <button key={a.id} className="rounded-full bg-emerald-100 px-3 py-1 text-sm text-pat" onClick={() => open('areas', a)}>{a.name}</button>)}</div>}
            <h2 className="font-bold text-pat">সাম্প্রতিক দোকান</h2>
            {shops.slice(0, 5).map((s) => <Shop key={s.id} s={s} del={del} can={admin || s.created_by === user.id} edit={(r) => setModal({ k: 'shops', row: r })} open={(r) => open('shops', r)} />)}
            {!shops.length && <p className="text-sm opacity-70">এখনো কোনো দোকান নেই। আগে একটি এলাকা, তারপর দোকান যোগ করুন।</p>}
          </>
        )}
        {tab === 'rep' && <Report shops={shops} prods={prods} areas={areas} users={users} admin={admin} vlog={visits} orders={orders} pays={pays} me={user.id} />}
        {tab === 'users' && admin && <Users users={users} me={user.id} reload={loadMe} areas={areas} sa={sa} />}
        {tab === 'shops' && (<><button className="w-full rounded-xl bg-emerald-50 p-2.5 text-sm font-semibold text-pat" onClick={() => pos ? setPos(null) : navigator.geolocation.getCurrentPosition((g) => setPos({ lat: g.coords.latitude, lng: g.coords.longitude }), () => alert('লোকেশনের অনুমতি দিন ও GPS চালু করুন'), { enableHighAccuracy: true, timeout: 15000 })}>{pos ? '✖ কাছের দোকান বন্ধ করুন' : '📍 কাছের দোকান আগে দেখান'}</button><button className="w-full rounded-xl bg-emerald-50 p-2.5 text-sm font-semibold text-pat" onClick={() => setView(view === 'map' ? 'list' : 'map')}>{view === 'map' ? '📋 তালিকায় দেখুন' : '🗺️ ম্যাপে দেখুন'}</button>{view === 'map' && <MapView shops={fs} open={(x) => open('shops', x)} pos={pos} />}{(view === 'list' ? fsn : []).map((s) => <Shop key={s.id} s={s} del={del} can={admin || s.created_by === user.id} edit={(r) => setModal({ k: 'shops', row: r })} open={(r) => open('shops', r)} />)}{!fs.length && <p className="p-6 text-center opacity-70">কোনো দোকান পাওয়া যায়নি।</p>}</>)}
        {tab === 'prods' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {fp.map((p) => (
              <div key={p.id} onClick={() => open('products', p)} className="cursor-pointer rounded-2xl border-l-4 border-amber-300 bg-white p-4 shadow-sm">{p.image_url && <img src={p.image_url} alt="" className="mb-2 h-32 w-full rounded-xl object-cover" />}
                <div className="flex justify-between"><b>{p.name}</b><span className="font-bold text-rose-700">{p.price != null ? `৳${p.price}` : ''}</span></div>
                <p className="text-sm opacity-70">{[p.brand, p.category, p.unit].filter(Boolean).join(', ')}</p>
                {p.note && <p className="mt-1 text-sm">{p.note}</p>}
                
              </div>
            ))}
            {!fp.length && <p className="p-6 text-center opacity-70 sm:col-span-2">কোনো পণ্য নেই।</p>}
          </div>
        )}
      </main>
      {(tab === 'shops' || (tab === 'prods' && admin)) && <button className={btn + ' fixed bottom-24 right-5 z-20 !rounded-full !px-5 !py-4 text-lg'} onClick={() => setModal({ k: tab === 'shops' ? 'shops' : 'products' })}>+</button>}
      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-3xl justify-around rounded-t-3xl bg-white p-2 border-t border-emerald-900/10 shadow-[0_-2px_12px_rgba(0,0,0,.05)]">
        {nav.map(([k, l, i]) => (
          <button key={k} onClick={() => { setTab(k); setQ(''); }} className={`flex-1 rounded-2xl py-2 text-sm transition ${tab === k ? 'bg-emerald-100 font-bold text-pat' : 'text-ink/70'}`}>
            <div className="text-xl">{i}</div>{l}
          </button>
        ))}
      </nav>
      {det && <Detail det={det} shops={shops} prods={prods} areas={areas} admin={admin} canShop={(x) => admin || x.created_by === user.id} back={() => history.back()} edit={(k, row) => setModal({ k, row })} del={del} open={open} visits={visits} orders={orders} pays={pays} users={users} me={user.id} addOrder={(r) => setModal({ k: 'order', row: { shop_id: r.id } })} addPay={(r) => setModal({ k: 'payments', row: { shop_id: r.id, paid_on: new Date().toLocaleDateString('en-CA') } })} addVisit={(r) => setModal({ k: 'visits', row: { slat: r.lat, slng: r.lng, shop_id: r.id, visited_on: new Date().toLocaleDateString('en-CA') } })} />}
      {modal?.k === 'dups' && <DupModal groups={dupG} areas={areas} visits={visits} orders={orders} onClose={() => setModal(null)} onDone={load} />}
      {modal?.k === 'import' && <ImportModal areas={areas} shops={shops} onClose={() => setModal(null)} onSaved={load} />}
      {modal?.k === 'order' && <OrderModal shop={modal.row.shop_id} prods={prods} onClose={() => setModal(null)} onSaved={load} onQueued={() => setPending(getQ().length)} />}
      {modal && !['order', 'import', 'dups'].includes(modal.k) && <Modal cfg={F[modal.k]} init={modal.row} areas={areas} shops={shops} onClose={() => setModal(null)} onSaved={load} onQueued={() => setPending(getQ().length)} />}
    </div>
  );
}

function Shop({ s, del, edit, open, can }) {
  return (
    <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div><b className="cursor-pointer" onClick={() => open(s)}>{s.name}</b><p className="text-sm opacity-70">{s.owner}{s.address ? ` · ${s.address}` : ''}</p></div>
        {s.areas?.name && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">{s.areas.name}</span>}
      </div>
      {s.dist != null && <p className="mt-1 text-xs font-semibold text-pat">📍 {s.dist < 1 ? `${Math.round(s.dist * 1000)} মিটার` : `${s.dist.toFixed(1)} কিমি`} দূরে</p>}
      {s.visit_note && <p className="mt-2 text-sm">{s.visit_note}{s.last_visit ? ` (${s.last_visit})` : ''}</p>}
      <div className="mt-3 flex gap-2 text-sm">
        {s.phone && <a className="rounded-lg bg-pat px-3 py-1.5 text-white" href={`tel:${s.phone}`}>📞 কল</a>}
        <a className="rounded-lg bg-emerald-100 px-3 py-1.5" target="_blank" rel="noreferrer" href={mapUrl(s)}>📍 ম্যাপ</a>
        {can && <span className="ml-auto flex gap-3"><button className="text-pat" onClick={() => edit(s)}>✏️ এডিট</button><button className="text-rose-700" onClick={() => del('shops', s.id)}>মুছুন</button></span>}
      </div>
    </div>
  );
}

function Modal({ cfg, areas, init, shops, onClose, onSaved, onQueued }) {
  const [title, table, fields] = cfg, id = init?.id, [v, setV] = useState(init || {}), [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault();
    const row = {}, vv = { ...v };
    if (v._file) { const u = await up(v._file, table === 'visits' ? 'visit-photos' : 'product-images'); if (!u) { setErr('ছবি আপলোড হয়নি। ইন্টারনেট ও Storage সেটআপ দেখুন।'); return; } vv[(fields.find((f) => f[2] === 'img') || [])[0]] = u; }
    fields.forEach(([k]) => { const x = vv[k]; if (x === '' || x == null) { if (id) row[k] = null; } else row[k] = x; });
    if (table === 'shops' && !id) { const d = dupOf(row, shops); if (d && !confirm(`"${d.name}" নামে বা ফোনে একই ধরনের দোকান আগে থেকেই আছে। তবুও নতুন যোগ করবেন?`)) return; }
    const r = id ? await supabase.from(table).update(row).eq('id', id) : await supabase.from(table).insert(row);
    if (!r.error) { onSaved(); onClose(); return; }
    const off = !navigator.onLine || NET.test(r.error.message);
    if (off && !id) { putQ([...getQ(), { t: table, r: row }]); onQueued(); onClose(); }
    else setErr(off ? 'এডিট করতে ইন্টারনেট দরকার।' : r.error.message);
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={save} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-mist p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-pat">{id ? 'এডিট' : 'নতুন'} {title}</h2>
        {fields.map(([k, l, t, r]) => t === 'hid' ? null : t === 'chk' ? (
          <div key={k} className="space-y-1"><button type="button" className="rounded-xl bg-emerald-100 px-3 py-2 text-sm font-semibold text-pat" onClick={() => navigator.geolocation.getCurrentPosition((g) => { const c = { lat: g.coords.latitude, lng: g.coords.longitude }, d = v.slat != null ? Math.round(km(c, { lat: v.slat, lng: v.slng }) * 1000) : null; setV({ ...v, ...c, dist_m: d, verified: d == null ? null : d <= 150 }); }, () => setErr('লোকেশন পাওয়া যায়নি। অনুমতি দিন ও GPS চালু করুন।'), { enableHighAccuracy: true, timeout: 15000 })}>📍 চেক-ইন করুন</button>
            <p className="text-xs">{v.lat == null ? 'চেক-ইন না করলে ভিজিট "যাচাই হয়নি" থাকবে।' : v.dist_m == null ? 'চেক-ইন হয়েছে, তবে দোকানের লোকেশন সেভ নেই, তাই দূরত্ব যাচাই হয়নি।' : v.verified ? `✅ দোকান থেকে ${v.dist_m} মিটারের মধ্যে, যাচাইকৃত` : `⚠️ দোকান থেকে ${v.dist_m} মিটার দূরে`}</p></div>
        ) : t === 'gps' ? (
          <div key={k} className="flex items-center gap-3"><button type="button" className="rounded-xl bg-emerald-100 px-3 py-2 text-sm font-semibold text-pat" onClick={() => navigator.geolocation.getCurrentPosition((g) => setV({ ...v, lat: g.coords.latitude, lng: g.coords.longitude }), () => setErr('লোকেশন পাওয়া যায়নি। অনুমতি দিন ও GPS চালু করুন।'), { enableHighAccuracy: true, timeout: 15000 })}>📍 বর্তমান লোকেশন সেভ করুন</button><span className="text-xs opacity-70">{v.lat != null ? `${Number(v.lat).toFixed(5)}, ${Number(v.lng).toFixed(5)}` : 'এখনো নেই'}</span></div>
        ) : t === 'img' ? (
          <div key={k}>{v[k] && <img src={v[k]} alt="" className="mb-2 h-24 rounded-xl" />}<input type="file" accept="image/*" className="text-sm" onChange={(e) => setV({ ...v, _file: e.target.files[0] })} /></div>
        ) : t === 'sel' ? (
          <select key={k} className={inp} defaultValue={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })}>
            <option value="">{l} বেছে নিন</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        ) : (
          (<label key={k} className="block text-xs opacity-70">{t === 'date' ? l : ''}<input className={inp} type={t || 'text'} placeholder={l} required={!!r} defaultValue={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)
        ))}
        {err && <p className="text-sm text-rose-700">{err}</p>}
        <div className="flex gap-2"><button className={btn + ' flex-1'}>সংরক্ষণ করুন</button><button type="button" className="rounded-xl bg-white px-4" onClick={onClose}>বাতিল</button></div>
      </form>
    </div>
  );
}

function Bars({ title, data }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm">
      <h3 className="mb-3 font-bold text-pat">{title}</h3>
      {data.length ? data.map(([l, n]) => (
        <div key={l} className="mb-2">
          <div className="flex justify-between text-sm"><span>{l}</span><b>{n}</b></div>
          <div className="h-3 rounded-full bg-emerald-50"><div className="h-3 rounded-full bg-pat/80" style={{ width: `${(n / max) * 100}%` }} /></div>
        </div>
      )) : <p className="text-sm opacity-70">এখনো তথ্য নেই।</p>}
    </div>
  );
}

function Report({ shops, prods, areas, users, admin, vlog, orders, pays, me }) {
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const dueOf = (id) => orders.filter((o) => o.shop_id === id).reduce((a, o) => a + Number(o.total) - Number(o.paid || 0), 0) - pays.filter((y) => y.shop_id === id).reduce((a, y) => a + Number(y.amount), 0);
  const monthSales = orders.filter((o) => o.ordered_on.startsWith(m)).reduce((a, o) => a + Number(o.total), 0);
  const dues = shops.map((x) => [x.name, dueOf(x.id)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const totalDue = dues.reduce((a, x) => a + x[1], 0), topDue = dues.slice(0, 8);
  const cnt = (list, key = 'created_by') => { const m = {}; list.forEach((x) => { const n = nm(x[key]); m[n] = (m[n] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const csvP = () => {
    const rows = [['পণ্য', 'ব্র্যান্ড', 'ক্যাটাগরি', 'দাম', 'একক', 'নোট', 'ছবির লিংক'], ...prods.map((x) => [x.name, x.brand, x.category, x.price, x.unit, x.note, x.image_url])];
    const t = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = 'products.csv'; a.click();
  };
  const byArea = areas.map((a) => [a.name, shops.filter((s) => s.area_id === a.id).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  const cats = {}; prods.forEach((p) => { const c = p.category || 'অন্যান্য'; cats[c] = (cats[c] || 0) + 1; });
  const days = [...Array(7)].map((_, i) => new Date(Date.now() - (6 - i) * 864e5).toLocaleDateString('en-CA'));
  const visits = days.map((d) => [d.slice(5), vlog.filter((x) => x.visited_on === d).length]);
  const lim = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA');
  const stale = shops.filter((s) => !s.last_visit || s.last_visit < lim);
  const csv = () => {
    const rows = [['দোকান', 'মালিক', 'ফোন', 'ঠিকানা', 'এলাকা', 'সর্বশেষ ভিজিট', 'নোট'], ...shops.map((s) => [s.name, s.owner, s.phone, s.address, s.areas?.name, s.last_visit, s.visit_note])];
    const t = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })); a.download = 'shops.csv'; a.click();
  };
  return (
    <div className="space-y-3">
      <Rank users={users} admin={admin} me={me} />
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-3"><p className="text-xl font-bold text-emerald-900">৳{monthSales}</p><p className="text-xs">এই মাসের বিক্রি</p></div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50 p-3"><p className="text-xl font-bold text-rose-900">৳{totalDue}</p><p className="text-xs">মোট বাকি</p></div>
      </div>
      <Bars title="সবচেয়ে বেশি বাকি (৳)" data={topDue} />
      <Bars title="এলাকা অনুযায়ী দোকান" data={byArea} />
      <Bars title="গত ৭ দিনের ভিজিট" data={visits} />
      {admin && <Bars title="স্টাফ অনুযায়ী যোগ করা দোকান" data={cnt(shops)} />}
      {admin && <Bars title="স্টাফ অনুযায়ী গত ৭ দিনের ভিজিট" data={cnt(vlog.filter((x) => x.visited_on >= days[0]), 'user_id')} />}
      <Bars title="ক্যাটাগরি অনুযায়ী পণ্য" data={Object.entries(cats).sort((a, b) => b[1] - a[1])} />
      <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
        <h3 className="font-bold text-amber-900">৩০ দিনের বেশি ভিজিট হয়নি: {stale.length}টি</h3>
        <ul className="mt-2 list-disc pl-5 text-sm">{stale.slice(0, 8).map((x) => <li key={x.id}>{x.name}</li>)}</ul>
      </div>
      <button className={btn + ' w-full'} onClick={csv}>⬇️ দোকানের তালিকা CSV করুন</button>
      {admin && <button className={btn + ' w-full'} onClick={csvP}>⬇️ পণ্যের তালিকা (ছবির লিংক সহ) CSV</button>}
    </div>
  );
}

async function up(file, bucket = 'product-images') {
  try {
    const img = await createImageBitmap(file), sc = Math.min(1, 800 / img.width), c = document.createElement('canvas');
    c.width = img.width * sc; c.height = img.height * sc; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8)), path = `${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg' });
    return error ? null : supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  } catch { return null; }
}

function Detail({ det, shops, prods, areas, admin, canShop, back, edit, del, open, visits, orders, pays, users, me, addVisit, addOrder, addPay }) {
  const { k } = det, row = ({ shops, products: prods, areas }[k]).find((x) => x.id === det.row.id) || det.row;
  const can = k === 'shops' ? canShop(row) : admin;
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const vs = visits.filter((x) => x.shop_id === row.id);
  const info = k === 'shops'
    ? [['মালিক', row.owner], ['ফোন', row.phone], ['ঠিকানা', row.address], ['এলাকা', row.areas?.name], ['লোকেশন', row.lat != null ? `${Number(row.lat).toFixed(5)}, ${Number(row.lng).toFixed(5)}` : ''], ['সর্বশেষ ভিজিট', row.last_visit], ['নোট', row.visit_note], ['পরবর্তী ভিজিট', vs[0]?.next_visit]]
    : k === 'products'
      ? [['ব্র্যান্ড', row.brand], ['ক্যাটাগরি', row.category], ['দাম', row.price != null ? `৳${row.price}` : ''], ['একক', row.unit], ['নোট', row.note]]
      : [['দোকানের সংখ্যা', shops.filter((x) => x.area_id === row.id).length]];
  return (
    <div className="fixed inset-0 z-20 overflow-auto bg-mist">
      <div className="mx-auto max-w-3xl space-y-3 p-4 pb-10">
        <button className="font-semibold text-pat" onClick={back}>← ফিরে যান</button>
        {k === 'products' && row.image_url && <img src={row.image_url} alt={row.name} className="max-h-72 w-full rounded-2xl object-cover" />}
        <h1 className="text-2xl font-bold text-pat">{row.name}</h1>
        <dl className="space-y-2 rounded-2xl border border-emerald-900/10 bg-white p-4 text-sm">
          {info.filter((x) => x[1] !== '' && x[1] != null).map(([l, x]) => <div key={l} className="flex justify-between gap-4"><dt className="opacity-70">{l}</dt><dd className="text-right font-medium">{x}</dd></div>)}
        </dl>
        {k === 'shops' && <div className="flex gap-2">{row.phone && <a className={btn} href={`tel:${row.phone}`}>📞 কল</a>}<a className="rounded-xl bg-emerald-100 px-4 py-2.5" target="_blank" rel="noreferrer" href={mapUrl(row)}>📍 ম্যাপ</a></div>}
        {k === 'shops' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h2 className="font-bold text-pat">ভিজিট লগ ({vs.length})</h2><button className={btn + ' !py-1.5 text-sm'} onClick={() => addVisit(row)}>+ ভিজিট যোগ</button></div>
            {vs.map((x) => (
              <div key={x.id} className="rounded-xl border border-emerald-900/10 bg-white p-3 text-sm">
                <div className="flex justify-between"><b>{x.visited_on}</b><span className="opacity-70">{nm(x.user_id)}</span></div>
                {x.note && <p className="mt-1">{x.note}</p>}
                {x.next_visit && <p className="mt-1 text-xs text-amber-900">পরবর্তী ভিজিট: {x.next_visit}</p>}
                {x.verified != null && <p className={`text-xs ${x.verified ? 'text-pat' : 'text-rose-700'}`}>{x.verified ? '✅ যাচাইকৃত চেক-ইন' : `⚠️ চেক-ইনের সময় ${x.dist_m} মি দূরে`}</p>}
                {x.photo_url && <a href={x.photo_url} target="_blank" rel="noreferrer"><img src={x.photo_url} alt="" className="mt-1 h-20 rounded-lg" /></a>}
                {(x.user_id === me || admin) && <button className="mt-1 text-xs text-rose-700" onClick={() => del('visits', x.id)}>মুছুন</button>}
              </div>
            ))}
            {!vs.length && <p className="text-sm opacity-70">এখনো কোনো ভিজিট লগ নেই।</p>}
          </div>
        )}
        {k === 'shops' && (() => {
          const os = orders.filter((o) => o.shop_id === row.id), ps = pays.filter((y) => y.shop_id === row.id);
          const due = os.reduce((a, o) => a + Number(o.total) - Number(o.paid || 0), 0) - ps.reduce((a, y) => a + Number(y.amount), 0);
          const card = 'rounded-xl border border-emerald-900/10 bg-white p-3 text-sm';
          return (
            <div className="space-y-2">
              <div className="flex items-center justify-between"><h2 className="font-bold text-pat">অর্ডার ও বাকি</h2><b className={due > 0 ? 'text-rose-700' : 'text-pat'}>বাকি ৳{due}</b></div>
              <div className="flex gap-2"><button className={btn + ' !py-1.5 text-sm'} onClick={() => addOrder(row)}>+ অর্ডার</button><button className="rounded-xl bg-emerald-100 px-3 py-1.5 text-sm font-semibold text-pat" onClick={() => addPay(row)}>+ আদায়</button></div>
              {os.map((o) => (
                <div key={o.id} className={card}>
                  <div className="flex justify-between"><b>{o.ordered_on} · ৳{o.total}</b><span className="opacity-70">{nm(o.user_id)}</span></div>
                  <p className="text-xs opacity-80">{(o.items || []).map((i) => `${i.name}×${i.qty}`).join(', ')}</p>
                  {o.paid > 0 && <p className="text-xs">নগদ/অগ্রিম: ৳{o.paid}</p>}
                  <div className="mt-1 flex gap-4 text-xs"><button className="font-semibold text-pat" onClick={() => printSlip(row, o, nm(o.user_id))}>📄 স্লিপ PDF</button><a className="font-semibold text-pat" target="_blank" rel="noreferrer" href={waUrl(row, o)}>💬 WhatsApp</a></div>
                  {(o.user_id === me || admin) && <button className="text-xs text-rose-700" onClick={() => del('orders', o.id)}>মুছুন</button>}
                </div>
              ))}
              {ps.map((y) => (
                <div key={y.id} className={card}>
                  <div className="flex justify-between"><b>💰 আদায় ৳{y.amount} · {y.paid_on}</b><span className="opacity-70">{nm(y.user_id)}</span></div>
                  {(y.user_id === me || admin) && <button className="text-xs text-rose-700" onClick={() => del('payments', y.id)}>মুছুন</button>}
                </div>
              ))}
            </div>
          );
        })()}
        {k === 'areas' && shops.filter((x) => x.area_id === row.id).map((x) => <button key={x.id} onClick={() => open('shops', x)} className="block w-full rounded-xl border border-emerald-900/10 bg-white p-3 text-left text-sm">{x.name} <span className="opacity-60">{x.owner}</span></button>)}
        {can && <div className="flex gap-4 pt-2"><button className="font-semibold text-pat" onClick={() => edit(k, row)}>✏️ এডিট</button><button className="text-rose-700" onClick={async () => { if (await del(k, row.id)) back(); }}>মুছুন</button></div>}
      </div>
    </div>
  );
}

function Users({ users, me, reload, areas, sa }) {
  const set = async (id, role) => { const { error } = await supabase.from('profiles').update({ role }).eq('id', id); if (error) alert(error.message); reload(); };
  const tog = async (uid, aid, on) => {
    const { error } = on ? await supabase.from('staff_areas').delete().eq('user_id', uid).eq('area_id', aid) : await supabase.from('staff_areas').insert({ user_id: uid, area_id: aid });
    if (error) alert(error.message); reload();
  };
  return (
    <div className="space-y-2">
      {users.map((u) => {
        const mine = sa.filter((x) => x.user_id === u.id).map((x) => x.area_id);
        return (
          <div key={u.id} className="space-y-2 rounded-2xl border border-emerald-900/10 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><b className="block truncate">{u.name || u.email}</b><p className="truncate text-xs opacity-70">{u.email}</p></div>
              <select className={inp + ' !w-28'} disabled={u.id === me} value={u.role} onChange={(e) => set(u.id, e.target.value)}><option value="admin">অ্যাডমিন</option><option value="staff">স্টাফ</option></select>
            </div>
            {u.role === 'staff' && (
              <div>
                <p className="mb-1 text-xs opacity-70">যে এলাকা দেখবে (কিছু না বাছলে সব এলাকা)</p>
                <div className="flex flex-wrap gap-2">{areas.map((a) => { const on = mine.includes(a.id); return <button key={a.id} onClick={() => tog(u.id, a.id, on)} className={`rounded-full px-3 py-1 text-xs ${on ? 'bg-pat text-white' : 'bg-emerald-50 text-pat'}`}>{a.name}</button>; })}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function OrderModal({ shop, prods, onClose, onSaved, onQueued }) {
  const [rows, setRows] = useState([{ pid: '', qty: 1 }]), [paid, setPaid] = useState(''), [note, setNote] = useState(''), [err, setErr] = useState('');
  const items = rows.filter((r) => r.pid).map((r) => { const p = prods.find((x) => x.id === r.pid); return { name: p.name, qty: Number(r.qty) || 1, price: Number(p.price) || 0 }; });
  const total = items.reduce((a, i) => a + i.qty * i.price, 0);
  const up2 = (i, f, val) => setRows(rows.map((r, j) => (j === i ? { ...r, [f]: val } : r)));
  const save = async (e) => {
    e.preventDefault();
    if (!items.length) return setErr('অন্তত একটি পণ্য বাছুন');
    const row = { shop_id: shop, items, total, paid: Number(paid) || 0, note: note || null };
    const { error } = await supabase.from('orders').insert(row);
    if (!error) { onSaved(); onClose(); return; }
    if (!navigator.onLine || NET.test(error.message)) { putQ([...getQ(), { t: 'orders', r: row }]); onQueued(); onClose(); } else setErr(error.message);
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={save} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-mist p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-pat">নতুন অর্ডার</h2>
        {rows.map((r, i) => (
          <div key={i} className="flex gap-2">
            <select className={inp} value={r.pid} onChange={(e) => up2(i, 'pid', e.target.value)}><option value="">পণ্য বাছুন</option>{prods.map((p) => <option key={p.id} value={p.id}>{p.name}{p.price != null ? ` (৳${p.price})` : ''}</option>)}</select>
            <input className={inp + ' !w-20'} type="number" min="1" value={r.qty} onChange={(e) => up2(i, 'qty', e.target.value)} />
          </div>
        ))}
        <button type="button" className="text-sm font-semibold text-pat" onClick={() => setRows([...rows, { pid: '', qty: 1 }])}>+ আরেকটি পণ্য</button>
        <p className="text-right text-lg font-bold text-pat">মোট ৳{total}</p>
        <input className={inp} type="number" placeholder="নগদ/অগ্রিম পেয়েছেন (৳)" value={paid} onChange={(e) => setPaid(e.target.value)} />
        <input className={inp} placeholder="নোট" value={note} onChange={(e) => setNote(e.target.value)} />
        {err && <p className="text-sm text-rose-700">{err}</p>}
        <div className="flex gap-2"><button className={btn + ' flex-1'}>অর্ডার সংরক্ষণ</button><button type="button" className="rounded-xl bg-white px-4" onClick={onClose}>বাতিল</button></div>
      </form>
    </div>
  );
}

function Rank({ users, admin, me }) {
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const [st, setSt] = useState([]), [tg, setTg] = useState([]);
  const ld = async () => {
    const a = await supabase.rpc('staff_stats', { m }), b = await supabase.from('targets').select('*').eq('month', m);
    setSt(a.data || []); setTg(b.data || []);
  };
  useEffect(() => { ld(); }, []);
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const setT = async (uid, f, val) => {
    const { error } = await supabase.from('targets').upsert({ user_id: uid, month: m, [f]: val === '' ? null : Number(val) }, { onConflict: 'user_id,month' });
    if (error) alert(error.message); ld();
  };
  const rows = st.map((x) => {
    const t = tg.find((y) => y.user_id === x.user_id) || {};
    const pv = t.visits ? Math.min(100, (x.visits / t.visits) * 100) : null, ps = t.sales ? Math.min(100, (x.sales / t.sales) * 100) : null;
    const sc = [pv, ps].filter((z) => z != null);
    return { ...x, t, pv, ps, score: sc.length ? sc.reduce((a, b) => a + b, 0) / sc.length : 0 };
  }).sort((a, b) => b.score - a.score || b.sales - a.sales);
  const bar = (label, p) => <div className="mt-1 text-xs">{label}<div className="h-2 rounded-full bg-white"><div className="h-2 rounded-full bg-pat/80" style={{ width: `${p ?? 0}%` }} /></div></div>;
  return (
    <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm">
      <h3 className="mb-3 font-bold text-pat">🏆 এই মাসের র‍্যাংকিং</h3>
      {rows.map((r, i) => (
        <div key={r.user_id} className={`mb-3 rounded-xl p-3 ${r.user_id === me ? 'bg-emerald-50' : 'bg-mist'}`}>
          <div className="flex justify-between text-sm"><b>{['🥇', '🥈', '🥉'][i] || i + 1}. {nm(r.user_id)}</b><span>{Math.round(r.score)}%</span></div>
          {bar(`ভিজিট ${r.visits}/${r.t.visits || '—'} (যাচাইকৃত ${r.verified})`, r.pv)}
          {bar(`বিক্রি ৳${r.sales}/${r.t.sales || '—'}`, r.ps)}
          {admin && <div className="mt-2 flex gap-2"><input className={inp} type="number" placeholder="ভিজিট টার্গেট" defaultValue={r.t.visits ?? ''} onBlur={(e) => setT(r.user_id, 'visits', e.target.value)} /><input className={inp} type="number" placeholder="বিক্রির টার্গেট ৳" defaultValue={r.t.sales ?? ''} onBlur={(e) => setT(r.user_id, 'sales', e.target.value)} /></div>}
        </div>
      ))}
      {!rows.length && <p className="text-sm opacity-70">কোনো স্টাফ নেই।</p>}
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
        const old = !x.last_visit || x.last_visit < lim;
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
      <div ref={ref} className="h-[65vh] w-full overflow-hidden rounded-2xl border border-emerald-900/10" />
      <p className="text-xs opacity-80">🟢 সাম্প্রতিক ভিজিট · 🔴 ৩০ দিনের বেশি/ভিজিট নেই · 🔵 আপনি{shops.length > pts.length ? ` · ${shops.length - pts.length}টি দোকানের লোকেশন সেভ নেই` : ''}</p>
    </div>
  );
}

const ALIAS = {
  shops: { name: ['দোকান', 'name', 'shop'], owner: ['মালিক', 'owner'], phone: ['ফোন', 'মোবাইল', 'phone', 'mobile'], address: ['ঠিকানা', 'address'], area: ['এলাকা', 'area'], last_visit: ['সর্বশেষ ভিজিট', 'last_visit'], visit_note: ['নোট', 'note'] },
  products: { name: ['পণ্য', 'name', 'product'], brand: ['ব্র্যান্ড', 'brand'], category: ['ক্যাটাগরি', 'category'], price: ['দাম', 'price'], unit: ['একক', 'unit'], note: ['নোট', 'note'] },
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
      if (kind === 'shops') { const a = ar.find((x) => x.name === o.area); delete r.area; if (a) r.area_id = a.id; if (!/^\d{4}-\d{2}-\d{2}$/.test(r.last_visit || '')) delete r.last_visit; }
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
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-mist p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-pat">Excel/CSV ইম্পোর্ট</h2>
        <select className={inp} value={kind} onChange={(e) => { setKind(e.target.value); setMsg(''); }}><option value="shops">দোকান</option><option value="products">পণ্য</option></select>
        <input type="file" accept=".xlsx,.csv" className="text-sm" onChange={(e) => pick(e.target.files[0])} />
        <button type="button" className="block text-sm font-semibold text-pat" onClick={tpl}>⬇️ নমুনা CSV ডাউনলোড করুন</button>
        {rows && <p className="rounded-xl bg-white p-3 text-sm">{list.length}টি {kind === 'shops' ? 'দোকান' : 'পণ্য'} পাওয়া গেছে{list.length ? `: ${list.slice(0, 3).map((o) => o.name).join(', ')}…` : '। প্রথম সারিতে কলামের নাম থাকতে হবে।'}</p>}
        {msg && <p className="text-sm">{msg}</p>}
        <div className="flex gap-2"><button className={btn + ' flex-1'} disabled={!list.length || busy} onClick={run}>{busy ? 'ইম্পোর্ট হচ্ছে…' : 'ইম্পোর্ট করুন'}</button><button className="rounded-xl bg-white px-4" onClick={onClose}>বন্ধ</button></div>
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
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-mist p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-pat">সম্ভাব্য ডুপ্লিকেট</h2><button className="text-sm" onClick={onClose}>বন্ধ</button></div>
        <p className="text-xs opacity-70">একই ফোন, অথবা একই এলাকায় একই নাম। যেটি রাখতে চান সেটির "রাখুন" চাপুন।</p>
        {groups.map((g, gi) => (
          <div key={gi} className="space-y-2 rounded-2xl border border-rose-100 bg-white p-3">
            {g.map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0"><b className="block truncate">{x.name}</b><p className="truncate text-xs opacity-70">{[x.phone, x.areas?.name, x.address].filter(Boolean).join(' · ')}</p><p className="text-xs opacity-70">{cnt(x.id)}</p></div>
                <button className="shrink-0 rounded-lg bg-pat px-3 py-1.5 text-xs font-semibold text-white" disabled={busy} onClick={() => merge(x, g)}>✔ রাখুন</button>
              </div>
            ))}
          </div>
        ))}
        {!groups.length && <p className="p-4 text-center text-sm">🎉 কোনো ডুপ্লিকেট নেই।</p>}
      </div>
    </div>
  );
}
