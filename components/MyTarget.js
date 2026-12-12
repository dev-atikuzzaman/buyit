'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { r2 } from '../lib/format';
import { inp } from '../lib/ui';

export function MyTarget({ vlog, orders, me, admin }) {
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7), [t, setT] = useState({});
  const ld = async () => { const r = await supabase.from('targets').select('*').eq('user_id', me).eq('month', m).maybeSingle(); setT(r.data || {}); };
  useEffect(() => { ld(); }, []);
  const save = async (f, val) => { const { error } = await supabase.from('targets').upsert({ user_id: me, month: m, [f]: val === '' ? null : Number(val) }, { onConflict: 'user_id,month' }); if (error) ui.error(error.message); ld(); };
  const v = vlog.filter((x) => x.visited_on.startsWith(m)).length, sales = orders.filter((o) => o.ordered_on.startsWith(m)).reduce((a, o) => a + Number(o.total), 0);
  const bar = (label, val, tg) => { const pc = tg ? Math.min(100, (val / tg) * 100) : 0; return <div className="mt-2 text-sm">{label}: <b>{val}</b>{tg ? ` / ${tg} (${Math.round(pc)}%)` : ' (টার্গেট দিন)'}<div className="mt-1 h-2 rounded-full bg-alt"><div className="h-2 rounded-full bg-accent" style={{ width: `${pc}%` }} /></div></div>; };
  const hitTarget = t.sales && sales >= Number(t.sales);
  const commission = r2(sales * (Number(t.commission_rate) || 0) / 100 + (hitTarget ? Number(t.bonus) || 0 : 0));
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent"><Icon name="target" /> আমার এই মাসের টার্গেট</h3>
      {bar('ভিজিট', v, t.visits)}{bar('বিক্রি ৳', sales, t.sales)}
      {admin ? (
        <div className="mt-3 flex gap-2">
          <input key={`v${t.visits ?? ''}`} className={inp} type="number" placeholder="ভিজিট টার্গেট" defaultValue={t.visits ?? ''} onBlur={(e) => save('visits', e.target.value)} />
          <input key={`s${t.sales ?? ''}`} className={inp} type="number" placeholder="বিক্রির টার্গেট ৳" defaultValue={t.sales ?? ''} onBlur={(e) => save('sales', e.target.value)} />
        </div>
      ) : <p className="mt-1 text-xs text-sub">টার্গেট মালিক/অ্যাডমিন ঠিক করে দেন।</p>}
      <div className="mt-4 rounded-xl bg-accent-soft p-3">
        <div className="flex items-center justify-between"><h4 className="text-sm font-bold text-accent"><Icon name="money" /> কমিশন/ইনসেন্টিভ</h4><b className="text-lg text-accent">৳{commission}</b></div>
        <p className="mt-1 text-xs text-sub">বিক্রি ৳{sales} × {Number(t.commission_rate) || 0}% কমিশন{t.bonus ? ` + টার্গেট পূরণ বোনাস ৳${t.bonus}${hitTarget ? ' (পেয়েছেন)' : ' (এখনো টার্গেট পূরণ হয়নি)'}` : ''}</p>
        {admin ? (
          <div className="mt-3 flex gap-2">
            <input key={`c${t.commission_rate ?? ''}`} className={inp} type="number" step="0.1" placeholder="কমিশনের হার (%)" defaultValue={t.commission_rate ?? ''} onBlur={(e) => save('commission_rate', e.target.value)} />
            <input key={`b${t.bonus ?? ''}`} className={inp} type="number" placeholder="টার্গেট পূরণ বোনাস (৳)" defaultValue={t.bonus ?? ''} onBlur={(e) => save('bonus', e.target.value)} />
          </div>
        ) : <p className="mt-1 text-xs text-sub"><Icon name="bulb" /> হার ও বোনাস মালিক/অ্যাডমিন সেট করেন।</p>}
      </div>
    </div>
  );
}

