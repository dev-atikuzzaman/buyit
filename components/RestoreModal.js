'use client';
import { ui } from './ui/Feedback';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { F_LABEL, RESTORE_TABLES } from '../lib/restore';
import { btn } from '../lib/ui';

export function RestoreModal({ me, onClose, onSaved }) {
  const [data, setData] = useState(null), [busy, setBusy] = useState(false), [log, setLog] = useState([]), [err, setErr] = useState('');
  const pick = async (f) => {
    setErr(''); setData(null); setLog([]);
    if (!f) return;
    try { setData(JSON.parse(await f.text())); }
    catch { setErr('ফাইল পড়া যায়নি। "আমি" ট্যাবের ব্যাকআপ থেকে পাওয়া .json ফাইল দিন।'); }
  };
  const run = async () => {
    if (!data) return;
    if (!(await ui.confirm({ title: 'ব্যাকআপ ফেরত আনবেন?', message: 'এটি ব্যাকআপের তথ্য এই অ্যাকাউন্টে যোগ করবে (মুছবে না)। একই ব্যাকআপ একাধিকবার চালালে ডুপ্লিকেট হবে না।', confirmText: 'ফেরত আনুন' }))) return;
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

