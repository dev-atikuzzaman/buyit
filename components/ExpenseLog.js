'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { r2 } from '../lib/format';
import { NET } from '../lib/offline';
import { btn, inp } from '../lib/ui';

export function ExpenseLog({ expenses, me, onChange }) {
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
  const del = async (id) => { if (!(await ui.confirm({ title: 'খরচটি মুছবেন?', message: 'এই খরচের হিসাব মুছে যাবে।', confirmText: 'মুছে ফেলুন', tone: 'danger' }))) return; await supabase.from('expenses').delete().eq('id', id); onChange(); };
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between"><h3 className="font-bold text-accent"><Icon name="receipt" /> যাতায়াত/জ্বালানি খরচ</h3><b className="text-accent">এই মাসে ৳{total}</b></div>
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
              <span className="flex shrink-0 items-center gap-2"><b>৳{x.amount}</b><button type="button" className="text-danger" aria-label="খরচ মুছুন" onClick={() => del(x.id)}><Icon name="x" /></button></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

