'use client';
import { Dot } from './ui/Icon';
import { useEffect, useRef } from 'react';
import { overdue } from '../lib/shop';

export function MapView({ shops, open, pos }) {
  const ref = useRef(null);
  const pts = shops.filter((x) => x.lat != null && x.lng != null);
  useEffect(() => {
    let map, alive = true;
    import('leaflet').then((L) => {
      if (!alive || !ref.current) return;
      const lim = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA'), b = [];
      map = L.map(ref.current).setView(pos ? [pos.lat, pos.lng] : pts[0] ? [pts[0].lat, pts[0].lng] : [23.8103, 90.4125], 13);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      pts.forEach((x) => {
        const old = overdue(x);
        L.circleMarker([x.lat, x.lng], { radius: 10, color: '#fff', weight: 2, fillColor: old ? '#C2453F' : '#2F7A66', fillOpacity: 0.95 }).addTo(map).bindTooltip(x.name).on('click', () => open(x));
        b.push([x.lat, x.lng]);
      });
      if (pos) L.circleMarker([pos.lat, pos.lng], { radius: 8, color: '#fff', weight: 2, fillColor: '#2563EB', fillOpacity: 1 }).addTo(map).bindTooltip('আপনি');
      if (b.length > 1) map.fitBounds(b, { padding: [30, 30] });
    });
    return () => { alive = false; map?.remove(); };
  }, [shops, pos]);
  return (
    <div className="space-y-1">
      <div ref={ref} className="relative z-0 h-[65vh] w-full overflow-hidden rounded-2xl border border-line" />
      <p className="text-xs text-sub"><Dot color="#2F7A66" /> সাম্প্রতিক ভিজিট · <Dot color="#C2453F" /> ভিজিট বকেয়া · <Dot color="#2563EB" /> আপনি{shops.length > pts.length ? ` · ${shops.length - pts.length}টি দোকানের লোকেশন সেভ নেই` : ''}</p>
    </div>
  );
}

