'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { NET } from '../lib/offline';
import { btn, inp } from '../lib/ui';
import { up } from '../lib/upload';

export function BrandSettings({ brand, onSaved }) {
  const [name, setName] = useState(''), [logo, setLogo] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  useEffect(() => { setName(brand?.brand_name || ''); setLogo(brand?.brand_logo_url || ''); }, [brand]);
  const onFile = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    setBusy(true); const url = await up(f, 'shop-photos'); setBusy(false);
    if (url) setLogo(url); else setMsg('ছবি আপলোড ব্যর্থ হয়েছে');
  };
  const save = async () => {
    setBusy(true);
    const { error } = await supabase.from('settings').upsert({ id: 1, brand_name: name || null, brand_logo_url: logo || null }, { onConflict: 'id' });
    setBusy(false);
    if (error) setMsg(NET.test(error.message) ? 'সেভ করতে ইন্টারনেট দরকার' : error.message); else { setMsg(''); ui.success('সেভ হয়েছে — পেজ রিফ্রেশ করলে সবাই নতুন নাম/লোগো দেখবে'); }
    if (!error) onSaved();
  };
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent"><Icon name="tag" /> ব্র্যান্ডিং (হোয়াইট-লেবেল)</h3>
      <p className="text-xs text-sub">এই অ্যাপকে নিজের কোম্পানির নামে/লোগোতে সাজাতে চাইলে এখানে বসান — হেডারে সবার জন্য এই নাম/লোগো দেখাবে।</p>
      <div className="flex items-center gap-3">
        {logo ? <img src={logo} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <div className="grid h-14 w-14 place-items-center rounded-xl bg-gold-grad text-2xl"><Icon name="store" className="text-navy" /></div>}
        <label className="cursor-pointer rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent">{busy ? 'আপলোড হচ্ছে...' : 'লোগো বদলান'}<input type="file" accept="image/*" className="hidden" onChange={onFile} disabled={busy} /></label>
      </div>
      <input className={inp} placeholder="কোম্পানি/অ্যাপের নাম (খালি রাখলে ডিফল্ট থাকবে)" value={name} onChange={(e) => setName(e.target.value)} />
      {msg && <p className="text-sm">{msg}</p>}
      <button className={btn + ' w-full'} onClick={save} disabled={busy}>সেভ করুন</button>
    </div>
  );
}

