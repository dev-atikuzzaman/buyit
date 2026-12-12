'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

export function DupModal({ groups, areas, visits, orders, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const cnt = (id) => `${visits.filter((x) => x.shop_id === id).length} ভিজিট, ${orders.filter((x) => x.shop_id === id).length} অর্ডার`;
  const merge = async (keep, g) => {
    if (!(await ui.confirm({ title: 'দোকান এক করবেন?', message: `"${keep.name}" রাখা হবে। বাকিগুলোর ভিজিট, অর্ডার ও আদায় এতে যুক্ত হবে এবং সেই দোকান মুছে যাবে।`, confirmText: 'এক করুন', tone: 'danger' }))) return;
    setBusy(true);
    for (const o of g.filter((x) => x.id !== keep.id)) {
      const { error } = await supabase.rpc('merge_shops', { p_keep: keep.id, p_drop: o.id });
      if (error) { ui.error(error.message); break; }
    }
    setBusy(false); onDone();
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-accent">সম্ভাব্য ডুপ্লিকেট</h2><button className="text-sm" onClick={onClose}>বন্ধ</button></div>
        <p className="text-xs text-sub">একই ফোন, অথবা একই এলাকায় একই নাম। যেটি রাখতে চান সেটির "রাখুন" চাপুন।</p>
        {groups.map((g, gi) => (
          <div key={gi} className="space-y-2 rounded-2xl border border-line bg-surface p-3">
            {g.map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0"><b className="block truncate">{x.name}</b><p className="truncate text-xs text-sub">{[x.phone, x.areas?.name, x.address].filter(Boolean).join(' · ')}</p><p className="text-xs text-sub">{cnt(x.id)}</p></div>
                <button className="shrink-0 rounded-lg bg-accent-grad px-3 py-1.5 text-xs font-semibold text-on-accent" disabled={busy} onClick={() => merge(x, g)}><Icon name="check" /> রাখুন</button>
              </div>
            ))}
          </div>
        ))}
        {!groups.length && <p className="p-4 text-center text-sm"><Icon name="party" className="text-accent" /> কোনো ডুপ্লিকেট নেই।</p>}
      </div>
    </div>
  );
}

