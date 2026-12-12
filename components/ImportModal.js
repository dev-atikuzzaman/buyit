'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { ALIAS, parseCsv } from '../lib/csv';
import { dupOf } from '../lib/dedupe';
import { btn, inp } from '../lib/ui';

export function ImportModal({ areas, shops, onClose, onSaved }) {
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
    setBusy(false); if (err) setMsg(`${ok}টি সেভ হয়েছে, তারপর ত্রুটি: ${err}`); else { setMsg(''); ui.success(`${ok}টি সেভ হয়েছে${skip ? `, ডুপ্লিকেট হওয়ায় ${skip}টি বাদ` : ''}`); } onSaved();
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-accent">Excel/CSV ইম্পোর্ট</h2>
        <select className={inp} value={kind} onChange={(e) => { setKind(e.target.value); setMsg(''); }}><option value="shops">দোকান</option><option value="products">পণ্য</option></select>
        <input type="file" accept=".xlsx,.csv" className="text-sm" onChange={(e) => pick(e.target.files[0])} />
        <button type="button" className="block text-sm font-semibold text-accent" onClick={tpl}><Icon name="download" /> নমুনা CSV ডাউনলোড করুন</button>
        {rows && <p className="rounded-xl bg-surface p-3 text-sm">{list.length}টি {kind === 'shops' ? 'দোকান' : 'পণ্য'} পাওয়া গেছে{list.length ? `: ${list.slice(0, 3).map((o) => o.name).join(', ')}…` : '। প্রথম সারিতে কলামের নাম থাকতে হবে।'}</p>}
        {msg && <p className="text-sm">{msg}</p>}
        <div className="flex gap-2"><button className={btn + ' flex-1'} disabled={!list.length || busy} onClick={run}>{busy ? 'ইম্পোর্ট হচ্ছে…' : 'ইম্পোর্ট করুন'}</button><button className="rounded-xl bg-alt px-4" onClick={onClose}>বন্ধ</button></div>
      </div>
    </div>
  );
}

