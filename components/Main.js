'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { ChipsSkeleton, ListSkeleton, ProductCardSkeleton, StatTilesSkeleton } from './ui/Skeleton';
import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { DIV, DIS, UPA } from '../lib/bd';
import { dupGroups } from '../lib/dedupe';
import { r2 } from '../lib/format';
import { km, order } from '../lib/geo';
import { idbDel, idbGet } from '../lib/idb';
import { NET, QK, getQ, putQ } from '../lib/offline';
import { subscribePush } from '../lib/push';
import { F_LABEL } from '../lib/restore';
import { addr, dueOfShop } from '../lib/shop';
import { btn, inp } from '../lib/ui';
import { photoBucket, uploadBlob } from '../lib/upload';
import { BulkWaModal } from './BulkWaModal';
import { CalendarModal } from './CalendarModal';
import { Detail } from './Detail';
import { DupModal } from './DupModal';
import { ImportModal } from './ImportModal';
import { MapView } from './MapView';
import { Modal } from './Modal';
import { OrderModal } from './OrderModal';
import { Report } from './Report';
import { RouteModal } from './RouteModal';
import { Shop } from './Shop';
import { ThemeSwitcher } from './ThemeSwitcher';
import { Users } from './Users';

export function Main({ user }) {
  const [tab, setTab] = useState('home'), [areas, setAreas] = useState([]), [shops, setShops] = useState([]), [prods, setProds] = useState([]);
  const [q, setQ] = useState(''), [af, setAf] = useState(''), [modal, setModal] = useState(null);
  const [pending, setPending] = useState(0), [online, setOnline] = useState(true);
  const [role, setRole] = useState('staff'), [users, setUsers] = useState([]), [det, setDet] = useState(null), [visits, setVisits] = useState([]);
  const [perm, setPerm] = useState(''), [sa, setSa] = useState([]), [pos, setPos] = useState(null), [orders, setOrders] = useState([]), [pays, setPays] = useState([]), [view, setView] = useState('list'), [lf, setLf] = useState({}), [comp, setComp] = useState([]);
  const [proms, setProms] = useState([]), [pay, setPay] = useState(null), [targets, setTargets] = useState([]), [expenses, setExpenses] = useState([]), [brand, setBrand] = useState(null), [staffAreas, setStaffAreas] = useState([]);
  const [syncing, setSyncing] = useState(false), [loaded, setLoaded] = useState(false);
  const admin = role === 'admin';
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
    const saq = await supabase.from('staff_areas').select('*'), saqd = saq.data || [];
    setAreas(a.data); setShops(s.data); setProds(p.data); setVisits(vd); setOrders(od); setPays(yd); setComp(cd); setProms(pmd); setTargets(tgd); setExpenses(exd); setBrand(br.data || null); setStaffAreas(saqd);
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
    if (failed) ui.warn(`${failed}টি তথ্য সংরক্ষণ হয়নি, ফোনেই জমা আছে`);
    else if (list.length && !rest.length) ui.success(`${list.length}টি তথ্য সার্ভারে সংরক্ষণ হয়েছে`);
    if (list.length) load();
  };
  useEffect(() => {
    const on = () => { setOnline(navigator.onLine); flush(); }, pop = () => setDet(null);
    if (localStorage.getItem('fu') !== user.id) { ['fc', QK, 'fn', 'fp', 'fpay'].forEach((k) => localStorage.removeItem(k)); localStorage.setItem('fu', user.id); }
    setOnline(navigator.onLine); setPending(getQ().length); load().finally(() => setLoaded(true)); loadMe(); loadPay(); flush();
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
  const del = async (t, id) => {
    const ok = await ui.confirm({ title: `এই ${F_LABEL[t] || 'তথ্য'}টি মুছে ফেলবেন?`, message: 'এটি ফিরিয়ে আনা যাবে না।', confirmText: 'মুছে ফেলুন', tone: 'danger' });
    if (!ok) return;
    const { error } = await supabase.from(t).delete().eq('id', id);
    if (error) ui.error('মুছতে ইন্টারনেট দরকার'); else { load(); return true; }
  };
  const open = (k, row) => { history.pushState({ d: 1 }, ''); setDet({ k, row }); };
  const loadPay = async () => {
    const r = await supabase.from('user_settings').select('*').maybeSingle();
    if (!r.error) { setPay(r.data || {}); try { localStorage.setItem('fpay', JSON.stringify(r.data || {})); } catch {} }
    else { try { setPay(JSON.parse(localStorage.getItem('fpay') || '{}')); } catch {} }
  };
  const donePromise = async (id, v = true) => { const { error } = await supabase.from('promises').update({ done: v }).eq('id', id); if (error) ui.error('ইন্টারনেট দরকার'); else load(); };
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
  const nav = [['home', 'হোম', 'home'], ['shops', 'দোকান', 'store'], ['prods', 'পণ্য', 'package'], ['rep', 'রিপোর্ট', 'chart'], ['users', 'আমি', 'user']];
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="sticky top-0 z-10 rounded-b-3xl bg-navy-grad p-4 text-white shadow-[0_2px_20px_rgba(0,0,0,.3)]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {brand?.brand_logo_url ? <img src={brand.brand_logo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover shadow-md" /> : <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gold-grad text-2xl shadow-md"><Icon name="store" className="text-navy" /></div>}
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight">{brand?.brand_name || 'ফিল্ড মার্কেটিং'}</h1>
              <p className="truncate text-xs text-white/60">{user.email}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2"><ThemeSwitcher /><button className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20" onClick={async () => { ['fc', QK, 'fn', 'fu', 'fp', 'fpay'].forEach((k) => localStorage.removeItem(k)); await supabase.auth.signOut(); }}>লগআউট</button></div>
        </div>
        {(tab === 'shops' || tab === 'prods') && (
          <div className="mt-3 flex gap-2">
            <div className="relative flex-1"><Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sub" /><input className={inp + ' pl-9 text-main' + (q ? ' pr-8' : '')} placeholder="খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />{q && <button type="button" aria-label="মুছুন" className="absolute right-3 top-1/2 -translate-y-1/2 text-sub" onClick={() => setQ('')}><Icon name="x" /></button>}</div>
            {tab === 'shops' && (
              <select className={inp + ' w-40 text-main'} value={af} onChange={(e) => setAf(e.target.value)}>
                <option value="">সব এলাকা</option>
                {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            )}
          </div>
        )}
      </header>
      {(pending > 0 || !online) && <p className="mx-4 mt-3 rounded-xl bg-warn-soft p-3 text-sm text-warn">{!online ? <><Icon name="wifi-off" /> অফলাইন মোড। </> : syncing ? <><Icon name="refresh" className="animate-spin" /> সিঙ্ক হচ্ছে… </> : ''}{pending > 0 ? `${pending}টি তথ্য ইন্টারনেটের অপেক্ষায়, সংযোগ এলে নিজে থেকে সেভ হবে।` : 'নতুন তথ্য যোগ করলে ফোনে জমা থাকবে।'}</p>}
      <main className="space-y-3 p-4">
        {tab === 'home' && (
          <>
            {!loaded ? <StatTilesSkeleton /> : <div className="grid grid-cols-3 gap-3 text-center">
              {[['দোকান', shops.length, 'bg-danger-soft text-danger border border-line'], ['পণ্য', prods.length, 'bg-warn-soft text-warn border border-line'], ['এলাকা', areas.length, 'bg-accent-soft text-accent border border-line']].map(([l, n, c]) => (
                <div key={l} className={`rounded-2xl p-4 ${c}`}><p className="text-3xl font-bold">{n}</p><p className="text-sm">{l}</p></div>
              ))}
            </div>}
            <div className="flex flex-wrap gap-2">
              <button className="rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setModal({ k: 'route' })}><Icon name="compass" /> আজকের রুট</button>
              <button className="rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setModal({ k: 'calendar' })}><Icon name="calendar" /> ক্যালেন্ডার</button>
              {admin && <button className="rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setModal({ k: 'import' })}><Icon name="upload" /> Excel/CSV ইম্পোর্ট</button>}
            </div>
            {/* নতুন দোকান/পণ্য যোগ করার বাটন এখন দোকান ও পণ্য ট্যাবের ভাসমান + বাটনে আছে, এখানে আলাদা করে রাখা হয়নি (একই কাজের ডুপ্লিকেট এড়াতে) */}
            {admin && dupG.length > 0 && <button className="w-full rounded-xl border border-line bg-danger-soft p-3 text-sm font-semibold text-danger" onClick={() => setModal({ k: 'dups' })}><Icon name="warn" /> {dupG.length}টি সম্ভাব্য ডুপ্লিকেট দোকান, দেখুন ও এক করুন</button>}
            {perm === 'default' && <button className="w-full rounded-xl bg-warn-soft p-3 text-sm text-warn" onClick={async () => setPerm(await Notification.requestPermission())}><Icon name="bell" /> রিমাইন্ডার চালু করুন (ভিজিট ও বাকি আদায়)</button>}
            {dueL.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-line bg-warn-soft p-3">
                <h2 className="font-bold text-warn"><Icon name="calendar" /> ভিজিটের সময়</h2>
                {dueL.slice(0, 8).map(({ s: sh, d }) => (
                  <button key={sh.id} onClick={() => open('shops', sh)} className="flex w-full justify-between rounded-xl bg-surface p-3 text-left text-sm">
                    <span>{sh.name}</span><b className={d < today ? 'text-danger' : 'text-accent'}>{d < today ? 'বকেয়া · ' : d === today ? 'আজ · ' : ''}{d}</b>
                  </button>
                ))}
              </div>
            )}
            {promL.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-line bg-danger-soft p-3">
                <h2 className="font-bold text-danger"><Icon name="money" /> বাকি আদায়ের তারিখ</h2>
                {promL.slice(0, 8).map((x) => (
                  <div key={x.id} className="flex items-center gap-2 rounded-xl bg-surface p-3 text-sm">
                    <button className="min-w-0 flex-1 text-left" onClick={() => open('shops', x.s)}>
                      <b className="block truncate">{x.s.name}</b>
                      <span className="text-xs text-sub">বাকি ৳{r2(shopDue(x.shop_id))}{x.amount ? ` · কথা দিয়েছে ৳${x.amount}` : ''}</span>
                    </button>
                    <b className={x.promise_on < today ? 'text-danger' : x.promise_on === today ? 'text-accent' : 'text-sub'}>{x.promise_on < today ? 'বকেয়া · ' : x.promise_on === today ? 'আজ · ' : ''}{x.promise_on}</b>
                    <button className="shrink-0 rounded-lg bg-accent-soft px-2 py-1 text-xs font-semibold text-accent" onClick={() => donePromise(x.id)}><Icon name="check" /> হয়েছে</button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {!loaded ? <ChipsSkeleton bare /> : areas.map((a) => <button key={a.id} className="rounded-full bg-accent-soft px-3 py-1 text-sm text-accent" onClick={() => open('areas', a)}>{a.name}</button>)}
              <button className="rounded-full border border-dashed border-line px-3 py-1 text-sm text-sub" onClick={() => setModal({ k: 'areas' })}>+ এলাকা</button>
            </div>
            <h2 className="font-bold text-accent">সাম্প্রতিক দোকান</h2>
            {!loaded ? <ListSkeleton bare count={3} /> : [...shops].sort((a, b) => (b.last_visit || '').localeCompare(a.last_visit || '')).slice(0, 5).map((s) => <Shop key={s.id} s={s} due={shopDue(s.id)} del={del} can={admin || s.created_by === user.id} edit={(r) => setModal({ k: 'shops', row: r })} open={(r) => open('shops', r)} visit={(r) => setModal({ k: 'visits', row: { slat: r.lat, slng: r.lng, shop_id: r.id, visited_on: today } })} />)}
            {loaded && !shops.length && (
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
        {tab === 'users' && <Users users={users} me={user.id} admin={admin} pay={pay} onPay={loadPay} onRestored={load} brand={brand} onBrand={load} areas={areas} staffAreas={staffAreas} onStaffAreas={load} />}
        {tab === 'shops' && (<><details className="rounded-xl border border-line bg-surface p-3" open={!!lf.division}>
            <summary className="cursor-pointer text-sm font-semibold text-accent"><Icon name="pin" /> বিভাগ / জেলা / উপজেলা অনুযায়ী ফিল্টার{lf.division ? ` (${[lf.division, lf.district, lf.upazila].filter(Boolean).join(' › ')})` : ''}</summary>
            <div className="mt-2 space-y-2">
              <select className={inp} value={lf.division || ''} onChange={(e) => setLf({ division: e.target.value })}><option value="">সব বিভাগ</option>{DIV.map((x) => <option key={x[0]} value={x[1]}>{x[1]}</option>)}</select>
              <select className={inp} disabled={!dvf} value={lf.district || ''} onChange={(e) => setLf({ division: lf.division, district: e.target.value })}><option value="">সব জেলা</option>{DIS.filter((x) => x[1] === dvf?.[0]).map((x) => <option key={x[0]} value={x[2]}>{x[2]}</option>)}</select>
              <select className={inp} disabled={!dsf} value={lf.upazila || ''} onChange={(e) => setLf({ ...lf, upazila: e.target.value })}><option value="">সব উপজেলা</option>{UPA.filter((x) => x[1] === dsf?.[0]).map((x) => <option key={x[0]} value={x[2]}>{x[2]}</option>)}</select>
              {lf.division && <button className="text-sm text-danger" onClick={() => setLf({})}><Icon name="x" /> ফিল্টার মুছুন</button>}
            </div>
          </details><button className="w-full rounded-xl bg-accent-soft p-2.5 text-sm font-semibold text-accent" onClick={() => pos ? setPos(null) : navigator.geolocation.getCurrentPosition((g) => setPos({ lat: g.coords.latitude, lng: g.coords.longitude }), () => ui.warn('লোকেশনের অনুমতি দিন ও GPS চালু করুন'), { enableHighAccuracy: true, timeout: 15000 })}>{pos ? <><Icon name="x" /> কাছের দোকান বন্ধ করুন</> : <><Icon name="pin" /> কাছের দোকান আগে দেখান</>}</button><button className="w-full rounded-xl bg-accent-soft p-2.5 text-sm font-semibold text-accent" onClick={() => setView(view === 'map' ? 'list' : 'map')}>{view === 'map' ? <><Icon name="list" /> তালিকায় দেখুন</> : <><Icon name="map" /> ম্যাপে দেখুন</>}</button><button className="w-full rounded-xl bg-accent-soft p-2.5 text-sm font-semibold text-accent" onClick={() => setModal({ k: 'bulkwa' })}><Icon name="send" /> বাল্ক ক্যাটালগ পাঠান</button>{view === 'map' && <MapView shops={fs} open={(x) => open('shops', x)} pos={pos} />}{(view === 'list' ? fsn : []).map((s) => <Shop key={s.id} s={s} due={shopDue(s.id)} del={del} can={admin || s.created_by === user.id} edit={(r) => setModal({ k: 'shops', row: r })} open={(r) => open('shops', r)} visit={(r) => setModal({ k: 'visits', row: { slat: r.lat, slng: r.lng, shop_id: r.id, visited_on: today } })} />)}{!loaded && <ListSkeleton />}{loaded && !fs.length && <p className="p-6 text-center text-sub">কোনো দোকান পাওয়া যায়নি।</p>}</>)}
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
            {!loaded && <div className="sm:col-span-2"><ListSkeleton count={4} Card={ProductCardSkeleton} className="grid gap-3 sm:grid-cols-2" /></div>}{loaded && !fp.length && <p className="p-6 text-center text-sub sm:col-span-2">কোনো পণ্য নেই।</p>}
          </div>
        )}
      </main>
      {(tab === 'shops' || (tab === 'prods' && admin)) && <button className={btn + ' fixed bottom-24 right-5 z-20 !rounded-full !px-5 !py-4 text-lg'} onClick={() => setModal({ k: tab === 'shops' ? 'shops' : 'products' })}>+</button>}
      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-3xl justify-around gap-1 rounded-t-3xl border-t border-line bg-surface p-2 shadow-[0_-2px_12px_rgba(0,0,0,.05)]">
        {nav.map(([k, l, i]) => (
          <button key={k} onClick={() => { setTab(k); setQ(''); }} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl py-2.5 transition ${tab === k ? 'bg-accent-grad font-bold text-on-accent shadow-md' : 'text-sub'}`}>
            <div className="text-2xl leading-none"><Icon name={i} size="1em" /></div><span className="w-full truncate px-0.5 text-center text-xs">{l}</span>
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

