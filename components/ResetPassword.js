'use client';
import { Icon } from './ui/Icon';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { bnErr } from '../lib/format';
import { btn, inp, lbl } from '../lib/ui';
import { AuthShell } from './AuthShell';

export function ResetPassword({ onDone, onCancel }) {
  const [p, setP] = useState(''), [p2, setP2] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState(false), [busy, setBusy] = useState(false);
  const go = async (ev) => {
    ev.preventDefault();
    setErr('');
    if (p !== p2) { setErr('দুটি পাসওয়ার্ড মিলছে না।'); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: p });
    setBusy(false);
    if (error) { setErr(bnErr(error.message)); return; }
    history.replaceState(null, '', location.pathname);
    setOk(true);
    setTimeout(onDone, 1500);
  };
  return (
    <AuthShell sub="নতুন পাসওয়ার্ড সেট করুন">
      <form onSubmit={go} className="space-y-3.5 p-6">
        <h3 className="font-bold text-main">নতুন পাসওয়ার্ড দিন</h3>
        <div><label className={lbl}>নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label><input className={inp} type="password" autoComplete="new-password" minLength={6} required value={p} onChange={(x) => setP(x.target.value)} /></div>
        <div><label className={lbl}>পাসওয়ার্ড আবার লিখুন</label><input className={inp} type="password" autoComplete="new-password" minLength={6} required value={p2} onChange={(x) => setP2(x.target.value)} /></div>
        {err && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{err}</p>}
        {ok && <p className="rounded-xl bg-success-soft p-3 text-sm text-success"><Icon name="check-circle" /> পাসওয়ার্ড পরিবর্তন হয়েছে। অ্যাপে নিয়ে যাওয়া হচ্ছে…</p>}
        <button disabled={busy || ok} className={btn + ' w-full py-3 disabled:opacity-60'}>{busy ? 'সেভ হচ্ছে…' : 'পাসওয়ার্ড সেভ করুন'}</button>
        <button type="button" className="w-full text-sm font-semibold text-accent underline" onClick={onCancel}>বাতিল করে লগইন পাতায় যান</button>
      </form>
    </AuthShell>
  );
}

