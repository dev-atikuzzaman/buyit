'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { KINDS, enDigits } from '../lib/format';
import { NET } from '../lib/offline';
import { btn, inp } from '../lib/ui';

export function PayInfo({ me, pay, onSaved }) {
  const [v, setV] = useState({ bkash: '', bkash_type: '', nagad: '', nagad_type: '' }), [msg, setMsg] = useState('');
  useEffect(() => { setV({ bkash: pay?.bkash || '', bkash_type: pay?.bkash_type || '', nagad: pay?.nagad || '', nagad_type: pay?.nagad_type || '' }); }, [pay]);
  const clean = (t) => enDigits(t).replace(/[\s-]/g, ''), ok = (t) => !clean(t) || /^01[3-9]\d{8}$/.test(clean(t));
  const save = async () => {
    if (!ok(v.bkash) || !ok(v.nagad)) return setMsg('নম্বর ১১ সংখ্যার হতে হবে (যেমন 01712345678)');
    const row = { user_id: me, bkash: clean(v.bkash) || null, bkash_type: clean(v.bkash) && v.bkash_type ? v.bkash_type : null, nagad: clean(v.nagad) || null, nagad_type: clean(v.nagad) && v.nagad_type ? v.nagad_type : null, updated_at: new Date().toISOString() };
    const { error } = await supabase.from('user_settings').upsert(row, { onConflict: 'user_id' });
    if (error) setMsg(NET.test(error.message) ? 'সেভ করতে ইন্টারনেট দরকার' : error.message); else { setMsg(''); ui.success('পেমেন্ট নম্বর সেভ হয়েছে'); onSaved(); }
  };
  const row = (k, label) => (
    <div className="flex gap-2"><input className={inp} type="tel" placeholder={`${label} নম্বর`} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
      <select className={inp + ' !w-32 shrink-0'} value={v[k + '_type']} onChange={(e) => setV({ ...v, [k + '_type']: e.target.value })}><option value="">ধরন</option>{KINDS.map((x) => <option key={x} value={x}>{x}</option>)}</select></div>
  );
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent"><Icon name="phone-mobile" /> পেমেন্ট নম্বর (বিকাশ / নগদ)</h3>
      <p className="text-xs text-sub">বাকির অনুরোধ ও লেজারে এই নম্বর যাবে।</p>
      {row('bkash', 'বিকাশ')}{row('nagad', 'নগদ')}
      {msg && <p className="text-sm">{msg}</p>}
      <button className={btn + ' w-full'} onClick={save}>নম্বর সেভ করুন</button>
    </div>
  );
}

