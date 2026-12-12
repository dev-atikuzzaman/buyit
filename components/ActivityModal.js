'use client';
import { Icon } from './ui/Icon';
import { RowsSkeleton } from './ui/Skeleton';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { bn } from '../lib/format';
import { order } from '../lib/geo';

export function ActivityModal({ users, onClose }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { supabase.from('activity_log').select('*').order('created_at', { ascending: false }).limit(150).then((r) => setRows(r.data || [])); }, []);
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'সিস্টেম'; };
  const E = { shops: 'দোকান', products: 'পণ্য', areas: 'এলাকা', orders: 'অর্ডার', payments: 'আদায়', visits: 'ভিজিট', competitors: 'প্রতিযোগীর তথ্য' }, A = { INSERT: 'যোগ করেছে', UPDATE: 'এডিট করেছে', DELETE: 'মুছেছে' };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-2 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-accent"><Icon name="history" /> অ্যাক্টিভিটি লগ</h2><button className="text-sm" onClick={onClose}>বন্ধ</button></div>
        {rows === null && <RowsSkeleton />}
        {rows?.map((x) => (
          <div key={x.id} className="rounded-xl border border-line bg-alt p-3 text-sm">
            <p><b>{nm(x.user_id)}</b> {E[x.entity] || x.entity} <b className={x.action === 'DELETE' ? 'text-danger' : 'text-accent'}>{A[x.action]}</b>{x.label ? `: ${x.label}` : ''}</p>
            <p className="text-xs text-sub">{new Date(x.created_at).toLocaleString('bn-BD')}</p>
          </div>
        ))}
        {rows && !rows.length && <p className="text-sm text-sub">এখনো কোনো লগ নেই। (update-v10.sql চালানো হয়েছে তো?)</p>}
      </div>
    </div>
  );
}

