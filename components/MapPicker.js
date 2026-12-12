'use client';
import { Icon, iconSvg } from './ui/Icon';
import { useState, useEffect, useRef } from 'react';
import { bn } from '../lib/format';
import { btn, inp } from '../lib/ui';

export function MapPicker({ q0, init, onPick, onClose }) {
  const ref = useRef(null), mk = useRef(null), mp = useRef(null), Lr = useRef(null), tm = useRef(null), rid = useRef(0);
  const [q, setQ] = useState(q0 || ''), [res, setRes] = useState([]), [sug, setSug] = useState([]), [pt, setPt] = useState(init), [msg, setMsg] = useState('');
  const put = (lat, lng, z) => {
    const L = Lr.current, m = mp.current; if (!m) return;
    if (mk.current) mk.current.setLatLng([lat, lng]);
    else {
      mk.current = L.marker([lat, lng], { draggable: true, icon: L.divIcon({ html: `<div style="color:#C2453F;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))">${iconSvg('pin', 32)}</div>`, className: '', iconSize: [32, 32], iconAnchor: [16, 32] }) }).addTo(m);
      mk.current.on('dragend', () => { const g = mk.current.getLatLng(); setPt({ lat: g.lat, lng: g.lng }); });
    }
    if (z) m.setView([lat, lng], z);
    setPt({ lat, lng });
  };
  useEffect(() => {
    let alive = true;
    import('leaflet').then((L) => {
      if (!alive || !ref.current) return;
      Lr.current = L;
      const m = (mp.current = L.map(ref.current).setView(init ? [init.lat, init.lng] : [23.8103, 90.4125], init ? 16 : 7));
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
      m.on('click', (e) => put(e.latlng.lat, e.latlng.lng));
      if (init) put(init.lat, init.lng);
      setTimeout(() => m.invalidateSize(), 200);
    });
    return () => { alive = false; mp.current?.remove(); mp.current = null; mk.current = null; };
  }, []);
  const typeahead = (val) => {
    setQ(val); clearTimeout(tm.current);
    if (val.trim().length < 2) { setSug([]); return; }
    tm.current = setTimeout(async () => {
      const id = ++rid.current, c = mp.current?.getCenter();
      try {
        const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(val)}&limit=7&bbox=88.0,20.5,92.7,26.7${c ? `&lat=${c.lat}&lon=${c.lng}` : ''}`);
        const d = await r.json();
        if (id === rid.current) setSug((d.features || []).map((f) => { const p = f.properties || {}; return { id: `${p.osm_type}${p.osm_id}`, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], title: p.name || p.street || p.city || p.state || '', sub: [p.name && p.street ? p.street : '', p.district || p.locality, p.city, p.state].filter(Boolean).join(', ') }; }).filter((x) => x.title));
      } catch {}
    }, 350);
  };
  const pickSug = (x) => { put(x.lat, x.lng, 17); setQ(x.title); setSug([]); setRes([]); setMsg(''); };
  const search = async (e) => {
    e.preventDefault(); if (!q.trim()) return; setSug([]); setMsg('খোঁজা হচ্ছে…');
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=bd&accept-language=bn,en&q=${encodeURIComponent(q)}`);
      const d = await r.json(); setRes(d);
      if (d[0]) { put(+d[0].lat, +d[0].lon, 16); setMsg(''); } else setMsg('কিছু পাওয়া যায়নি। অন্য শব্দে খুঁজুন, অথবা ম্যাপে চাপ দিয়ে বসান।');
    } catch { setMsg('সার্চ করা যায়নি। ইন্টারনেট দেখুন, অথবা ম্যাপে চাপ দিয়ে বসান।'); }
  };
  return (
    <div className="bg-page fixed inset-0 z-40 flex flex-col" onClick={(e) => e.stopPropagation()}>
      <form onSubmit={search} className="space-y-2 border-b border-line bg-header p-3">
        <div className="flex gap-2"><input className={inp} placeholder="জায়গা, বাজার বা দোকানের নাম লিখুন…" value={q} onChange={(e) => typeahead(e.target.value)} autoComplete="off" /><button className={btn + ' shrink-0'}>খুঁজুন</button></div>
        {sug.length > 0 && <div className="max-h-60 overflow-auto rounded-xl border border-line bg-surface">{sug.map((x) => <button type="button" key={x.id} onClick={() => pickSug(x)} className="flex w-full items-start gap-2 border-b border-line px-3 py-2 text-left text-sm last:border-0"><Icon name="pin" className="mt-0.5 text-accent" /><span className="min-w-0"><b className="block truncate">{x.title}</b><span className="block truncate text-xs text-sub">{x.sub}</span></span></button>)}</div>}
        {msg && <p className="text-xs">{msg}</p>}
        {res.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1">{res.map((x) => <button type="button" key={x.place_id} onClick={() => put(+x.lat, +x.lon, 17)} className="shrink-0 rounded-full border border-line bg-alt px-3 py-1 text-xs">{String(x.display_name).split(',').slice(0, 2).join(',')}</button>)}</div>}
      </form>
      <div ref={ref} className="relative z-0 flex-1" style={{ minHeight: 280 }} />
      <div className="flex flex-wrap items-center gap-2 border-t border-line bg-header p-3 text-sm">
        <button type="button" className="rounded-xl bg-accent-soft px-3 py-2 font-semibold text-accent" onClick={() => navigator.geolocation.getCurrentPosition((g) => put(g.coords.latitude, g.coords.longitude, 17), () => setMsg('লোকেশন পাওয়া যায়নি'), { enableHighAccuracy: true, timeout: 15000 })}><Icon name="pin" /> আমার অবস্থান</button>
        <span className="flex-1 text-xs text-sub">{pt ? `${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)} (পিন টেনে সরানো যায়)` : 'ম্যাপে চাপ দিয়ে পিন বসান'}</span>
        <button type="button" className="rounded-xl bg-alt px-3 py-2" onClick={onClose}>বাতিল</button>
        <button type="button" className={btn + ' !py-2'} disabled={!pt} onClick={() => onPick(pt.lat, pt.lng)}><Icon name="check" /> এই লোকেশন নিন</button>
      </div>
    </div>
  );
}

