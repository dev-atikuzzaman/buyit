'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { r2 } from '../lib/format';
import { NET, getQ, putQ } from '../lib/offline';
import { dueOfShop, orderProfit } from '../lib/shop';
import { btn, inp } from '../lib/ui';
import { Scanner } from './Scanner';
import { VoiceInput } from './VoiceInput';

export function OrderModal({ shop, shops = [], pays = [], prods, orders, prefill, onClose, onSaved, onQueued }) {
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
    if (p) { add(p.id); setSmsg({ ok: true, t: `${p.name} যোগ হয়েছে` }); navigator.vibrate?.(60); } else setSmsg({ ok: false, t: `কোড ${code}-এর কোনো পণ্য নেই` });
  };
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!items.length) return setErr('অন্তত একটি পণ্য যোগ করুন');
    if (overLimit && !(await ui.confirm({ title: 'ক্রেডিট লিমিট ছাড়িয়ে যাবে', message: `এই অর্ডারের পর ${shopRow.name}-এর বাকি দাঁড়াবে ৳${projDue}, যা ক্রেডিট লিমিট ৳${shopRow.credit_limit}-এর বেশি। তবুও অর্ডার নেবেন?`, confirmText: 'তবুও অর্ডার নিন', tone: 'danger' }))) return;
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
        <div className="flex gap-2"><div className="relative flex-1"><Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sub" /><input className={inp + ' pl-9'} placeholder="পণ্য খুঁজুন (নাম/ব্র্যান্ড/বারকোড)" value={q} onChange={(e) => setQ(e.target.value)} /></div><button type="button" title="বারকোড স্ক্যান" aria-label="বারকোড স্ক্যান" className="shrink-0 rounded-xl bg-accent-soft px-3 text-lg" onClick={() => { setSmsg(''); setScan(true); }}><Icon name="camera" size="1.2em" /></button></div>
        {hits.length > 0 && <div className="rounded-xl border border-line">{hits.map((p) => <button type="button" key={p.id} onClick={() => { add(p.id); setQ(''); }} className="flex w-full justify-between gap-2 border-b border-line px-3 py-2 text-left text-sm last:border-0"><span className="min-w-0"><b className="block truncate">{p.name}</b><span className="text-xs text-sub">{[p.brand, p.unit].filter(Boolean).join(' · ')}</span></span><span className="shrink-0 text-accent">{p.price != null ? `৳${p.price}` : ''}</span></button>)}</div>}
        {q.trim() && !hits.length && <p className="text-xs text-sub">কোনো পণ্য পাওয়া যায়নি।</p>}
        {!q.trim() && freq.length > 0 && <div><p className="mb-1 text-xs text-sub"><Icon name="star" className="text-warn" /> প্রায়ই অর্ডার হয় (চাপলে যোগ হবে)</p><div className="flex flex-wrap gap-2">{freq.map((p) => <button type="button" key={p.id} onClick={() => add(p.id)} className="rounded-full border border-line bg-alt px-3 py-1 text-xs">+ {p.name}</button>)}</div></div>}
        {last && <button type="button" className="text-sm font-semibold text-accent" onClick={() => setRows(toRows(last.items))}><Icon name="repeat" /> এই দোকানের গত অর্ডার ({last.ordered_on}) কপি করুন</button>}
        {rows.map((r) => {
          const p = prods.find((x) => x.id === r.pid);
          return (
            <div key={r.pid} className="space-y-1 rounded-xl border border-line bg-alt p-2 text-sm">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1"><b className="block truncate">{p.name}</b><span className="text-xs text-sub">৳{p.price ?? 0}{p.stock != null ? ` · স্টক ${p.stock}` : ''}</span></span>
                <button type="button" className="h-8 w-8 rounded-lg bg-surface" onClick={() => setQty(p.id, Math.max(1, Number(r.qty) - 1))}>−</button>
                <input className="w-12 rounded-lg border border-line bg-surface p-1 text-center text-main" type="number" min="1" value={r.qty} onChange={(e) => setQty(p.id, e.target.value)} />
                <button type="button" className="h-8 w-8 rounded-lg bg-surface" onClick={() => setQty(p.id, Number(r.qty) + 1)}>+</button>
                <button type="button" className="px-1 text-danger" aria-label="সরান" onClick={() => setRows(rows.filter((x) => x.pid !== r.pid))}><Icon name="x" /></button>
              </div>
              {p.stock != null && Number(r.qty) > p.stock && <p className="text-xs text-danger"><Icon name="warn" /> মজুদে মাত্র {p.stock}টি আছে</p>}
            </div>
          );
        })}
        <input className={inp} type="number" placeholder="ছাড়/ডিসকাউন্ট (৳)" value={disc} onChange={(e) => setDisc(e.target.value)} />
        <p className="text-right text-lg font-bold text-accent">{Number(disc) > 0 ? `ছাড় ৳${disc} · ` : ''}মোট ৳{total}</p>
        {shopRow?.credit_limit != null && <p className={`text-right text-xs ${overLimit ? 'font-semibold text-danger' : 'text-sub'}`}>এই অর্ডারের পর মোট বাকি ৳{projDue} (ক্রেডিট লিমিট ৳{shopRow.credit_limit}){overLimit ? <> — <Icon name="warn" /> লিমিট ছাড়িয়ে যাবে</> : ''}</p>}
        {(() => { const g = orderProfit({ items, discount: Number(disc) || 0 }, prods); return g.rev > 0 ? <p className={`text-right text-xs font-semibold ${g.profit < 0 ? 'text-danger' : 'text-accent'}`}>আনুমানিক {g.profit < 0 ? 'ক্ষতি' : 'লাভ'} ৳{Math.abs(r2(g.profit))}{g.miss ? ' (কিছু পণ্যের ক্রয়মূল্য নেই)' : ''}</p> : null; })()}
        <input className={inp} type="number" placeholder="নগদ/অগ্রিম পেয়েছেন (৳)" value={paid} onChange={(e) => setPaid(e.target.value)} />
        <VoiceInput value={note} onChange={setNote} placeholder="নোট (মুখে বলেও লিখতে পারেন)" />
        {err && <p className="text-sm text-danger">{err}</p>}
        <div className="flex gap-2"><button disabled={busy} className={btn + ' flex-1 disabled:opacity-60'}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'অর্ডার সংরক্ষণ'}</button><button type="button" className="rounded-xl bg-alt px-4" onClick={onClose}>বাতিল</button></div>
      </form>
      {scan && <Scanner onCode={onCode} msg={smsg} onClose={() => setScan(false)} />}
    </div>
  );
}


