'use client';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';

const inp = 'w-full rounded-xl border border-emerald-900/15 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-pat/40';
const btn = 'rounded-xl bg-pat text-white font-semibold px-4 py-2.5 shadow-sm hover:bg-emerald-800 active:scale-95 transition';

export default function App() {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); });
    const { data: l } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => l.subscription.unsubscribe();
  }, []);
  if (!ready) return <p className="p-10 text-center">লোড হচ্ছে…</p>;
  return user ? <Main /> : <Login />;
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
        <button type="button" className="w-full text-sm text-pat underline" onClick={() => setM(m === 'in' ? 'up' : 'in')}>
          {m === 'in' ? 'নতুন অ্যাকাউন্ট খুলুন' : 'আগে থেকে অ্যাকাউন্ট আছে'}
        </button>
      </form>
    </main>
  );
}

function Main() {
  const [tab, setTab] = useState('home'), [areas, setAreas] = useState([]), [shops, setShops] = useState([]), [prods, setProds] = useState([]);
  const [q, setQ] = useState(''), [af, setAf] = useState(''), [modal, setModal] = useState(null);
  const load = async () => {
    const [a, s, p] = await Promise.all([
      supabase.from('areas').select('*').order('name'),
      supabase.from('shops').select('*,areas(name)').order('created_at', { ascending: false }),
      supabase.from('products').select('*').order('name'),
    ]);
    setAreas(a.data || []); setShops(s.data || []); setProds(p.data || []);
  };
  useEffect(() => { load(); }, []);
  const has = (t, s) => t.toLowerCase().includes(s.toLowerCase());
  const fs = useMemo(() => shops.filter((x) => (!af || x.area_id === af) && has(`${x.name} ${x.owner || ''} ${x.address || ''}`, q)), [shops, q, af]);
  const fp = useMemo(() => prods.filter((x) => has(`${x.name} ${x.brand || ''} ${x.category || ''}`, q)), [prods, q]);
  const del = async (t, id) => { if (confirm('মুছে ফেলবেন?')) { await supabase.from(t).delete().eq('id', id); load(); } };
  const F = {
    shops: ['দোকান', 'shops', [['name', 'দোকানের নাম *', 'text', 1], ['owner', 'মালিকের নাম'], ['phone', 'ফোন', 'tel'], ['address', 'ঠিকানা'], ['area_id', 'এলাকা', 'sel'], ['last_visit', 'সর্বশেষ ভিজিট', 'date'], ['visit_note', 'ভিজিট নোট']]],
    products: ['পণ্য', 'products', [['name', 'পণ্যের নাম *', 'text', 1], ['brand', 'ব্র্যান্ড'], ['category', 'ক্যাটাগরি'], ['price', 'দাম (৳)', 'number'], ['unit', 'একক (পিস/কার্টন)'], ['note', 'নোট']]],
    areas: ['এলাকা', 'areas', [['name', 'এলাকার নাম *', 'text', 1]]],
  };
  const nav = [['home', 'হোম', '🏠'], ['shops', 'দোকান', '🏪'], ['prods', 'পণ্য', '📦']];
  return (
    <div className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="sticky top-0 z-10 rounded-b-3xl border-b border-emerald-900/10 bg-white/95 p-4 text-ink shadow-sm backdrop-blur">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold text-pat">ফিল্ড মার্কেটিং</h1>
          <button className="text-sm text-pat underline" onClick={() => supabase.auth.signOut()}>লগআউট</button>
        </div>
        {tab !== 'home' && (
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
      <main className="space-y-3 p-4">
        {tab === 'home' && (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[['দোকান', shops.length, 'bg-rose-50 text-rose-900 border border-rose-100'], ['পণ্য', prods.length, 'bg-amber-50 text-amber-900 border border-amber-100'], ['এলাকা', areas.length, 'bg-emerald-50 text-emerald-900 border border-emerald-100']].map(([l, n, c]) => (
                <div key={l} className={`rounded-2xl p-4 ${c}`}><p className="text-3xl font-bold">{n}</p><p className="text-sm">{l}</p></div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.keys(F).map((k) => <button key={k} className={btn} onClick={() => setModal(k)}>+ নতুন {F[k][0]}</button>)}
            </div>
            <h2 className="font-bold text-pat">সাম্প্রতিক দোকান</h2>
            {shops.slice(0, 5).map((s) => <Shop key={s.id} s={s} del={del} />)}
            {!shops.length && <p className="text-sm opacity-70">এখনো কোনো দোকান নেই। আগে একটি এলাকা, তারপর দোকান যোগ করুন।</p>}
          </>
        )}
        {tab === 'shops' && (<>{fs.map((s) => <Shop key={s.id} s={s} del={del} />)}{!fs.length && <p className="p-6 text-center opacity-70">কোনো দোকান পাওয়া যায়নি।</p>}</>)}
        {tab === 'prods' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {fp.map((p) => (
              <div key={p.id} className="rounded-2xl border-l-4 border-amber-300 bg-white p-4 shadow-sm">
                <div className="flex justify-between"><b>{p.name}</b><span className="font-bold text-rose-700">{p.price != null ? `৳${p.price}` : ''}</span></div>
                <p className="text-sm opacity-70">{[p.brand, p.category, p.unit].filter(Boolean).join(', ')}</p>
                {p.note && <p className="mt-1 text-sm">{p.note}</p>}
                <button className="mt-2 text-xs text-rose-700" onClick={() => del('products', p.id)}>মুছুন</button>
              </div>
            ))}
            {!fp.length && <p className="p-6 text-center opacity-70 sm:col-span-2">কোনো পণ্য নেই।</p>}
          </div>
        )}
      </main>
      {tab !== 'home' && <button className={btn + ' fixed bottom-24 right-5 z-20 !rounded-full !px-5 !py-4 text-lg'} onClick={() => setModal(tab === 'shops' ? 'shops' : 'products')}>+</button>}
      <nav className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-3xl justify-around rounded-t-3xl bg-white p-2 border-t border-emerald-900/10 shadow-[0_-2px_12px_rgba(0,0,0,.05)]">
        {nav.map(([k, l, i]) => (
          <button key={k} onClick={() => { setTab(k); setQ(''); }} className={`flex-1 rounded-2xl py-2 text-sm transition ${tab === k ? 'bg-emerald-100 font-bold text-pat' : 'text-ink/70'}`}>
            <div className="text-xl">{i}</div>{l}
          </button>
        ))}
      </nav>
      {modal && <Modal cfg={F[modal]} areas={areas} onClose={() => setModal(null)} onSaved={load} />}
    </div>
  );
}

function Shop({ s, del }) {
  return (
    <div className="rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div><b>{s.name}</b><p className="text-sm opacity-70">{s.owner}{s.address ? ` · ${s.address}` : ''}</p></div>
        {s.areas?.name && <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">{s.areas.name}</span>}
      </div>
      {s.visit_note && <p className="mt-2 text-sm">{s.visit_note}{s.last_visit ? ` (${s.last_visit})` : ''}</p>}
      <div className="mt-3 flex gap-2 text-sm">
        {s.phone && <a className="rounded-lg bg-pat px-3 py-1.5 text-white" href={`tel:${s.phone}`}>📞 কল</a>}
        <a className="rounded-lg bg-emerald-100 px-3 py-1.5" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/${encodeURIComponent(`${s.name} ${s.address || ''}`)}`}>📍 ম্যাপ</a>
        <button className="ml-auto text-rose-700" onClick={() => del('shops', s.id)}>মুছুন</button>
      </div>
    </div>
  );
}

function Modal({ cfg, areas, onClose, onSaved }) {
  const [title, table, fields] = cfg, [v, setV] = useState({}), [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault();
    const row = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== ''));
    const { error } = await supabase.from(table).insert(row);
    if (error) setErr(error.message); else { onSaved(); onClose(); }
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={save} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-mist p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-pat">নতুন {title}</h2>
        {fields.map(([k, l, t, r]) => t === 'sel' ? (
          <select key={k} className={inp} onChange={(e) => setV({ ...v, [k]: e.target.value })}>
            <option value="">{l} বেছে নিন</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        ) : (
          <input key={k} className={inp} type={t || 'text'} placeholder={l} required={!!r} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
        ))}
        {err && <p className="text-sm text-rose-700">{err}</p>}
        <div className="flex gap-2"><button className={btn + ' flex-1'}>সংরক্ষণ করুন</button><button type="button" className="rounded-xl bg-white px-4" onClick={onClose}>বাতিল</button></div>
      </form>
    </div>
  );
}
