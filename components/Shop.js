'use client';
import { Icon } from './ui/Icon';
import { r2 } from '../lib/format';
import { mapUrl } from '../lib/geo';
import { addr } from '../lib/shop';

export function Shop({ s, del, edit, open, can, visit, due }) {
  const overLimit = s.credit_limit != null && due != null && due > Number(s.credit_limit);
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-start justify-between">
        <div className="flex min-w-0 gap-2">{s.signboard_url && <img src={s.signboard_url} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />}<div className="min-w-0"><b className="block cursor-pointer truncate text-base" onClick={() => open(s)}>{s.name}</b><p className="truncate text-sm text-sub">{s.owner}</p>{addr(s) && <p className="truncate text-sm text-sub"><Icon name="pin" /> {addr(s)}</p>}</div></div>
        <span className="flex shrink-0 flex-col items-end gap-1">{s.areas?.name && <span className="rounded-full bg-warn-soft px-3 py-1 text-xs font-semibold text-warn">{s.areas.name}</span>}{s.grade && <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">গ্রেড {s.grade}</span>}</span>
      </div>
      {s.dist != null && <p className="mt-1 text-xs font-semibold text-accent"><Icon name="pin" /> {s.dist < 1 ? `${Math.round(s.dist * 1000)} মিটার` : `${s.dist.toFixed(1)} কিমি`} দূরে</p>}
      {overLimit && <p className="mt-1 rounded-lg bg-danger-soft px-2 py-1 text-xs font-semibold text-danger"><Icon name="warn" /> ক্রেডিট লিমিট (৳{s.credit_limit}) ছাড়িয়ে বাকি ৳{r2(due)}</p>}
      {s.visit_note && <p className="mt-2 text-sm">{s.visit_note}{s.last_visit ? ` (${s.last_visit})` : ''}</p>}
      <div className="mt-3 flex gap-2 text-sm">
        {s.phone && <a className="rounded-lg bg-accent-grad px-3 py-1.5 text-on-accent" href={`tel:${s.phone}`}><Icon name="phone" /> কল</a>}
        <button className="rounded-lg bg-accent-soft px-3 py-1.5 text-accent" onClick={() => visit(s)}><Icon name="check-circle" /> ভিজিট</button><a className="rounded-lg bg-accent-soft px-3 py-1.5" target="_blank" rel="noreferrer" href={mapUrl(s)}><Icon name="pin" /> ম্যাপ</a>
        {can && <span className="ml-auto flex gap-3"><button className="text-accent" onClick={() => edit(s)}><Icon name="edit" /> এডিট</button><button className="text-danger" onClick={() => del('shops', s.id)}>মুছুন</button></span>}
      </div>
    </div>
  );
}

