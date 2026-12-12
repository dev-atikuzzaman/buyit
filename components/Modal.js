'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { dupOf } from '../lib/dedupe';
import { km } from '../lib/geo';
import { idbPut } from '../lib/idb';
import { NET, getQ, putQ } from '../lib/offline';
import { NOTE_KEYS } from '../lib/shop';
import { btn, inp } from '../lib/ui';
import { photoBucket, toJpeg, up } from '../lib/upload';
import { AddrField } from './AddrField';
import { MapPicker } from './MapPicker';
import { Scanner } from './Scanner';
import { VoiceInput } from './VoiceInput';

export function Modal({ cfg, areas, init, shops, onClose, onSaved, onQueued }) {
  const [title, table, fields] = cfg, id = init?.id, [v, setV] = useState(init || {}), [err, setErr] = useState(''), [pick, setPick] = useState(false), [scan, setScan] = useState(false), [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const row = {}, vv = { ...v };
    let pk = null, pf = null;
    if (v._file) {
      const field = (fields.find((f) => f[2] === 'img') || [])[0], bucket = photoBucket(table);
      if (navigator.onLine) {
        const u = await up(v._file, bucket);
        if (u) vv[field] = u;
        else { setErr('ছবি আপলোড হয়নি। ইন্টারনেট ও Storage সেটআপ দেখুন।'); setBusy(false); return; }
      } else {
        // অফলাইন: ছবি এখনই আপলোড না করে ফোনেই (IndexedDB) জমা রাখা হয়, সংযোগ এলে flush() আপলোড করবে
        try { const blob = await toJpeg(v._file); pk = crypto.randomUUID(); await idbPut(pk, blob); pf = field; }
        catch { setErr('ছবি প্রসেস করা যায়নি।'); setBusy(false); return; }
      }
    }
    fields.forEach(([k]) => { const x = vv[k]; if (x === '' || x == null) { if (id) row[k] = null; } else row[k] = x; });
    if (table === 'shops' && !id) { const d = dupOf(row, shops); if (d && !(await ui.confirm({ title: 'একই ধরনের দোকান আছে', message: `"${d.name}" নামে বা ফোনে একই ধরনের দোকান আগে থেকেই আছে। তবুও নতুন যোগ করবেন?`, confirmText: 'তবুও যোগ করুন' }))) { setBusy(false); return; } }
    const r = id ? await supabase.from(table).update(row).eq('id', id) : await supabase.from(table).insert(row);
    if (!r.error) { onSaved(); onClose(); return; }
    const off = !navigator.onLine || NET.test(r.error.message);
    if (off && !id) { putQ([...getQ(), { t: table, r: row, ...(pk ? { pk, pf } : {}) }]); onQueued(); onClose(); return; }
    setErr(off ? 'এডিট করতে ইন্টারনেট দরকার।' : r.error.message); setBusy(false);
  };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={save} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-accent">{id ? 'এডিট' : 'নতুন'} {title}</h2>
        {fields.map(([k, l, t, r]) => t === 'hid' ? null : t === 'bc' ? (
          <div key={k} className="flex gap-2"><input className={inp} placeholder={l} value={v.barcode || ''} onChange={(e) => setV({ ...v, barcode: e.target.value })} /><button type="button" className="shrink-0 rounded-xl bg-accent-soft px-3 text-lg" aria-label="বারকোড স্ক্যান" onClick={() => setScan(true)}><Icon name="camera" size="1.3em" /></button></div>
        ) : t === 'gr' ? (
          <select key={k} className={inp} value={v.grade || ''} onChange={(e) => setV({ ...v, grade: e.target.value })}><option value="">গ্রেড (ঐচ্ছিক)</option><option value="A">A — প্রতি ৭ দিনে ভিজিট</option><option value="B">B — প্রতি ১৫ দিনে ভিজিট</option><option value="C">C — প্রতি ৩০ দিনে ভিজিট</option></select>
        ) : t === 'bd' ? <AddrField key={k} v={v} setV={setV} shops={shops} /> : t === 'chk' ? (
          <div key={k} className="space-y-1"><button type="button" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => navigator.geolocation.getCurrentPosition((g) => { const c = { lat: g.coords.latitude, lng: g.coords.longitude }, d = v.slat != null ? Math.round(km(c, { lat: v.slat, lng: v.slng }) * 1000) : null; setV({ ...v, ...c, dist_m: d, verified: d == null ? null : d <= 150 }); }, () => setErr('লোকেশন পাওয়া যায়নি। অনুমতি দিন ও GPS চালু করুন।'), { enableHighAccuracy: true, timeout: 15000 })}><Icon name="pin" /> চেক-ইন করুন</button>
            <p className="text-xs">{v.lat == null ? 'চেক-ইন না করলে ভিজিট "যাচাই হয়নি" থাকবে।' : v.dist_m == null ? 'চেক-ইন হয়েছে, তবে দোকানের লোকেশন সেভ নেই, তাই দূরত্ব যাচাই হয়নি।' : v.verified ? <><Icon name="check-circle" className="text-success" /> দোকান থেকে {v.dist_m} মিটারের মধ্যে, যাচাইকৃত</> : <><Icon name="warn" className="text-warn" /> দোকান থেকে {v.dist_m} মিটার দূরে</>}</p></div>
        ) : t === 'gps' ? (
          <div key={k} className="flex flex-wrap items-center gap-2"><button type="button" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => navigator.geolocation.getCurrentPosition((g) => setV({ ...v, lat: g.coords.latitude, lng: g.coords.longitude }), () => setErr('লোকেশন পাওয়া যায়নি। অনুমতি দিন ও GPS চালু করুন।'), { enableHighAccuracy: true, timeout: 15000 })}><Icon name="pin" /> বর্তমান লোকেশন সেভ করুন</button><button type="button" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={() => setPick(true)}><Icon name="map" /> ম্যাপে খুঁজে বসান</button><span className="text-xs text-sub">{v.lat != null ? `${Number(v.lat).toFixed(5)}, ${Number(v.lng).toFixed(5)}` : 'এখনো নেই'}</span></div>
        ) : t === 'img' ? (
          <div key={k}>{(v._filePrev || v[k]) && <img src={v._filePrev || v[k]} alt="" className="mb-2 h-24 rounded-xl object-cover" />}<input type="file" accept="image/*" className="text-sm" onChange={(e) => { const f = e.target.files[0]; setV({ ...v, _file: f, _filePrev: f ? URL.createObjectURL(f) : v._filePrev }); }} /></div>
        ) : t === 'sel' ? (
          <select key={k} className={inp} defaultValue={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })}>
            <option value="">{l} বেছে নিন</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        ) : (
          (NOTE_KEYS.includes(k) ? <VoiceInput key={k} value={v[k] || ''} onChange={(x) => setV({ ...v, [k]: x })} placeholder={l} /> : <label key={k} className="block text-xs text-sub">{t === 'date' && <span className="mb-1 block">{l}</span>}<input className={inp} type={t || 'text'} placeholder={l} required={!!r} defaultValue={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)
        ))}
        {err && <p className="text-sm text-danger">{err}</p>}
        <div className="flex gap-2"><button disabled={busy} className={btn + ' flex-1 disabled:opacity-60'}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}</button><button type="button" className="rounded-xl bg-alt px-4" onClick={onClose}>বাতিল</button></div>
      </form>
      {pick && <MapPicker q0={[v.name, v.village, v.upazila, v.district].filter(Boolean).join(' ')} init={v.lat != null ? { lat: Number(v.lat), lng: Number(v.lng) } : null} onClose={() => setPick(false)} onPick={(lat, lng) => { setV({ ...v, lat, lng }); setPick(false); }} />}
      {scan && <Scanner onCode={(c) => { setV({ ...v, barcode: c }); setScan(false); }} onClose={() => setScan(false)} />}
    </div>
  );
}

