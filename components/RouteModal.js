'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState } from 'react';
import { km, order } from '../lib/geo';
import { addr, overdue } from '../lib/shop';
import { btn } from '../lib/ui';

export function RouteModal({ shops, due, onClose, onOpen }) {
  const [pos, setPos] = useState(null);
  const lim = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA'), ids = new Set(due.map((x) => x.s.id));
  const cand = [...due.map((x) => x.s), ...shops.filter((x) => !ids.has(x.id) && overdue(x))];
  const geo = cand.filter((x) => x.lat != null && x.lng != null), nog = cand.filter((x) => x.lat == null || x.lng == null);
  const route = order(geo, pos);
  const go = () => {
    const p = route.slice(0, 9).map((x) => `${x.lat},${x.lng}`);
    window.open(`https://www.google.com/maps/dir/?api=1${pos ? `&origin=${pos.lat},${pos.lng}` : ''}&destination=${p[p.length - 1]}${p.length > 1 ? `&waypoints=${p.slice(0, -1).join('|')}` : ''}&travelmode=driving`, '_blank');
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-bold text-accent"><Icon name="compass" /> আজকের রুট</h2><button className="text-sm" onClick={onClose}>বন্ধ</button></div>
        <p className="text-xs text-sub">বকেয়া/আজকের ভিজিট ও গ্রেড অনুযায়ী ভিজিটের সময় পেরোনো দোকান, কাছেরটি আগে সাজানো।</p>
        <button className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => navigator.geolocation.getCurrentPosition((g) => setPos({ lat: g.coords.latitude, lng: g.coords.longitude }), () => ui.warn('লোকেশনের অনুমতি দিন ও GPS চালু করুন'), { enableHighAccuracy: true, timeout: 15000 })}>{pos ? <><Icon name="check-circle" /> আপনার অবস্থান নেওয়া হয়েছে</> : <><Icon name="pin" /> আমার অবস্থান থেকে সাজান</>}</button>
        {route.map((x, i) => (
          <button key={x.id} onClick={() => onOpen(x)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-alt p-3 text-left text-sm">
            <b className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent-grad text-on-accent">{i + 1}</b>
            <span className="min-w-0 flex-1"><b className="block truncate">{x.name}</b><span className="block truncate text-xs text-sub">{addr(x) || x.phone || ''}</span></span>
            {pos && <span className="shrink-0 text-xs text-accent">{km(pos, x).toFixed(1)} কিমি</span>}
          </button>
        ))}
        {!route.length && <p className="p-3 text-center text-sm text-sub">আজ কোনো বকেয়া বা দীর্ঘদিন ভিজিট না হওয়া দোকান (লোকেশন সহ) নেই। <Icon name="party" className="text-accent" /></p>}
        {nog.length > 0 && <p className="text-xs text-sub">লোকেশন সেভ নেই বলে রুটে নেই: {nog.slice(0, 6).map((x) => x.name).join(', ')}{nog.length > 6 ? '…' : ''}</p>}
        {route.length > 0 && <button className={btn + ' w-full'} onClick={go}><Icon name="compass" /> Google Maps-এ রুট খুলুন{route.length > 9 ? ' (প্রথম ৯টি)' : ''}</button>}
      </div>
    </div>
  );
}

