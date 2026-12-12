'use client';
import { Icon } from './ui/Icon';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { btn } from '../lib/ui';
import { ActivityModal } from './ActivityModal';
import { AppLockSettings } from './AppLockSettings';
import { BrandSettings } from './BrandSettings';
import { PayInfo } from './PayInfo';
import { RestoreModal } from './RestoreModal';
import { StaffAreaSettings } from './StaffAreaSettings';

export function Users({ users, me, admin, pay, onPay, onRestored, brand, onBrand, areas, staffAreas, onStaffAreas }) {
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
        <p className="text-sm text-sub">{mine.email} {admin ? <>· <Icon name="crown" /> অ্যাডমিন</> : '· প্রতিনিধি'}</p>
        {admin
          ? <p className="mt-3 rounded-xl bg-accent-soft p-3 text-xs text-accent"><Icon name="crown" /> আপনি অ্যাডমিন — টিমের সব দোকান, অর্ডার, কমিশন ও খরচ দেখতে ও পরিচালনা করতে পারবেন।</p>
          : <p className="mt-3 rounded-xl bg-accent-soft p-3 text-xs text-accent"><Icon name="lock" /> আপনি আপনার বরাদ্দকৃত এলাকার (বা নিজের যোগ করা) দোকান-অর্ডার দেখতে পারবেন। আপনার নিজের কমিশন ও খরচ শুধু আপনিই দেখবেন, অন্য প্রতিনিধিরা দেখবে না।</p>}
      </div>
      <AppLockSettings uid={me} email={mine.email} />
      <PayInfo me={me} pay={pay} onSaved={onPay} />
      {admin && <BrandSettings brand={brand} onSaved={onBrand} />}
      {admin && <StaffAreaSettings users={users} areas={areas} staffAreas={staffAreas} onSaved={onStaffAreas} />}
      <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
        <h3 className="font-bold text-accent"><Icon name="database" /> ডেটা ব্যবস্থাপনা</h3>
        <button className={btn + ' w-full'} onClick={backup}><Icon name="backup" /> ব্যাকআপ নামান (JSON)</button>
        <button className="w-full rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setRest(true)}><Icon name="upload" /> ব্যাকআপ থেকে ফেরত আনুন</button>
        {admin && <button className="w-full rounded-xl bg-accent-soft px-4 py-2.5 font-semibold text-accent" onClick={() => setAct(true)}><Icon name="history" /> টিমের অ্যাক্টিভিটি লগ</button>}
      </div>
      {act && <ActivityModal users={users} onClose={() => setAct(false)} />}
      {rest && <RestoreModal me={me} onClose={() => setRest(false)} onSaved={onRestored} />}
    </div>
  );
}

