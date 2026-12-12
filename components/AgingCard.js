'use client';
import { Icon } from './ui/Icon';
import { useMemo } from 'react';
import { r2 } from '../lib/format';
import { agingOf } from '../lib/shop';

export function AgingCard({ shops, orders, pays }) {
  const { tot, byShop } = useMemo(() => agingOf(shops, orders, pays), [shops, orders, pays]);
  const total = tot.d7 + tot.d15 + tot.d30 + tot.d30p;
  const buckets = [['d7', '০–৭ দিন', 'text-accent', 'bg-accent-soft', 'bg-accent'], ['d15', '৮–১৫ দিন', 'text-warn', 'bg-warn-soft', 'bg-warn'], ['d30', '১৬–৩০ দিন', 'text-orange-600', 'bg-orange-100', 'bg-orange-500'], ['d30p', '৩০+ দিন', 'text-danger', 'bg-danger-soft', 'bg-danger']];
  const worst = Object.entries(byShop).filter(([, b]) => b.d30p > 0).map(([id, b]) => [id, b.d30p]).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const nmOf = (id) => shops.find((s) => s.id === id)?.name || 'অজানা';
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent">⏳ বাকির এজিং রিপোর্ট</h3>
      <p className="text-xs text-sub">মোট বাকি ৳{r2(total)} — কত দিন ধরে বকেয়া আছে তা অনুযায়ী ভাগ করা হলো</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {buckets.map(([k, label, text, soft]) => (
          <div key={k} className={`rounded-xl p-3 text-center ${soft}`}>
            <p className={`text-lg font-bold ${text}`}>৳{r2(tot[k])}</p>
            <p className="text-xs">{label}</p>
          </div>
        ))}
      </div>
      {total > 0 && (
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-alt">
          {buckets.map(([k, , , , bar]) => tot[k] > 0 ? <div key={k} className={bar} style={{ width: `${(tot[k] / total) * 100}%` }} /> : null)}
        </div>
      )}
      {worst.length > 0 && (
        <div className="mt-3">
          <h4 className="text-sm font-bold text-danger"><Icon name="siren" /> সবচেয়ে বেশিদিন (৩০+) ধরে বাকি</h4>
          <ul className="mt-1 list-disc pl-5 text-sm">{worst.map(([id, amt]) => <li key={id}>{nmOf(id)} — ৳{r2(amt)}</li>)}</ul>
        </div>
      )}
      {!total && <p className="mt-2 text-sm text-sub">এখন কোনো বাকি নেই। <Icon name="party" className="text-accent" /></p>}
    </div>
  );
}

