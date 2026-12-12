'use client';
import { GoogleG } from './ui/Icon';
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { bnErr } from '../lib/format';
import { btn, inp, lbl } from '../lib/ui';
import { up } from '../lib/upload';
import { AuthShell } from './AuthShell';

export function Login({ notice = '' }) {
  const [m, setM] = useState('in'), [e, setE] = useState(''), [p, setP] = useState(''), [err, setErr] = useState(notice), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  const switchTo = (k) => { setM(k); setErr(''); setMsg(''); };
  const go = async (ev) => {
    ev.preventDefault();
    setErr(''); setMsg(''); setBusy(true);
    const email = e.trim();
    if (m === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
      setBusy(false);
      if (error) setErr(bnErr(error.message));
      else setMsg('রিসেট লিংক পাঠানো হয়েছে। ইনবক্স ও স্প্যাম ফোল্ডার দেখুন, তারপর লিংকে ক্লিক করুন।');
      return;
    }
    const { error } = m === 'in' ? await supabase.auth.signInWithPassword({ email, password: p }) : await supabase.auth.signUp({ email, password: p });
    setBusy(false);
    if (error) setErr(bnErr(error.message));
    else if (m === 'up') { setMsg('অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করুন।'); setM('in'); setP(''); }
  };
  const isForgot = m === 'forgot';
  return (
    <AuthShell sub={isForgot ? 'পাসওয়ার্ড রিসেট করুন' : 'দোকান, ভিজিট ও বাকি — এক জায়গায়'}>
      {!isForgot && (
        <div className="flex border-b-2 border-line">
          {[['in', 'লগইন'], ['up', 'নতুন অ্যাকাউন্ট']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => switchTo(k)} className={`-mb-[2px] flex-1 border-b-2 py-3.5 text-sm font-semibold transition ${m === k ? 'border-gold text-main' : 'border-transparent text-sub'}`}>{l}</button>
          ))}
        </div>
      )}
      <form onSubmit={go} className="space-y-3.5 p-6">
        {isForgot && (
          <div>
            <h3 className="font-bold text-main">পাসওয়ার্ড ভুলে গেছেন?</h3>
            <p className="mt-1 text-sm text-sub">আপনার ইমেইলে একটি রিসেট লিংক পাঠানো হবে।</p>
          </div>
        )}
        <div><label className={lbl}>ইমেইল</label><input className={inp} type="email" autoComplete="email" value={e} onChange={(x) => setE(x.target.value)} required /></div>
        {!isForgot && (
          <div>
            <label className={lbl}>পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label>
            <div className="relative">
              <input className={inp + ' pr-14'} type={show ? 'text' : 'password'} autoComplete={m === 'in' ? 'current-password' : 'new-password'} minLength={6} required value={p} onChange={(x) => setP(x.target.value)} />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-semibold text-accent" onClick={() => setShow(!show)}>{show ? 'লুকান' : 'দেখুন'}</button>
            </div>
          </div>
        )}
        {m === 'in' && (
          <div className="text-right"><button type="button" className="text-sm font-semibold text-accent underline" onClick={() => switchTo('forgot')}>পাসওয়ার্ড ভুলে গেছেন?</button></div>
        )}
        {err && <p className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{err}</p>}
        {msg && <p className="rounded-xl bg-success-soft p-3 text-sm text-success">{msg}</p>}
        <button disabled={busy} className={btn + ' w-full py-3 disabled:opacity-60'}>{busy ? 'অপেক্ষা করুন…' : isForgot ? 'রিসেট লিংক পাঠান' : m === 'in' ? 'লগইন করুন' : 'অ্যাকাউন্ট খুলুন'}</button>
        {!isForgot && (
          <>
            <div className="flex items-center gap-3 text-xs text-sub"><span className="h-px flex-1 bg-line" />অথবা<span className="h-px flex-1 bg-line" /></div>
            <button type="button" className="w-full rounded-xl border border-line bg-surface py-2.5 text-sm font-semibold text-main" onClick={() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } })}><GoogleG /> Google দিয়ে লগইন</button>
          </>
        )}
        {isForgot && <button type="button" className="w-full text-sm font-semibold text-accent underline" onClick={() => switchTo('in')}>← লগইনে ফিরে যান</button>}
      </form>
    </AuthShell>
  );
}

