'use client';
import { Icon } from './ui/Icon';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

export function StaffAreaSettings({ users, areas, staffAreas, onSaved }) {
  const [busy, setBusy] = useState(null);
  const staff = users.filter((u) => u.role !== 'admin');
  const areasOf = (uid) => staffAreas.filter((x) => x.user_id === uid).map((x) => x.area_id);
  const toggle = async (uid, aid) => {
    setBusy(`${uid}:${aid}`);
    const has = staffAreas.some((x) => x.user_id === uid && x.area_id === aid);
    if (has) await supabase.from('staff_areas').delete().eq('user_id', uid).eq('area_id', aid);
    else await supabase.from('staff_areas').insert({ user_id: uid, area_id: aid });
    setBusy(null); onSaved();
  };
  if (!staff.length) return null;
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent"><Icon name="map" /> প্রতিনিধিদের এলাকা বরাদ্দ</h3>
      <p className="text-xs text-sub">যে প্রতিনিধিকে কোনো এলাকা দেওয়া হয়নি, সে আপাতত সব দোকান দেখবে। নির্দিষ্ট এলাকা বেছে দিলে সে শুধু সেই এলাকার দোকান/অর্ডার দেখবে।</p>
      {staff.map((u) => (
        <div key={u.id} className="rounded-xl bg-alt p-3">
          <b className="block truncate text-sm">{u.name || u.email}</b>
          <div className="mt-2 flex flex-wrap gap-2">
            {areas.map((a) => { const on = areasOf(u.id).includes(a.id); return (
              <button key={a.id} type="button" disabled={busy === `${u.id}:${a.id}`} onClick={() => toggle(u.id, a.id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${on ? 'bg-accent-grad text-on-accent' : 'bg-surface text-sub'}`}>{a.name}</button>
            ); })}
            {!areas.length && <span className="text-xs text-sub">কোনো এলাকা তৈরি করা নেই</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

