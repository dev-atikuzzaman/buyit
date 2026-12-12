'use client';
import { Icon } from './ui/Icon';
import { useState, useEffect } from 'react';
import { sha256hex } from '../lib/crypto';
import { b64 } from '../lib/push';
import { btn, inp } from '../lib/ui';

export function LockScreen({ lockKey, onUnlock }) {
  const [cfg] = useState(() => { try { return JSON.parse(localStorage.getItem(lockKey) || '{}'); } catch { return {}; } });
  const [pin, setPin] = useState(''), [err, setErr] = useState(''), [trying, setTrying] = useState(false);
  const tryBio = async () => {
    if (!cfg.cred) return;
    setTrying(true); setErr('');
    try {
      await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ id: b64(cfg.cred), type: 'public-key' }], userVerification: 'required', timeout: 30000 } });
      onUnlock();
    } catch { setErr('ফিঙ্গারপ্রিন্ট/ফেস যাচাই ব্যর্থ। PIN দিন।'); }
    setTrying(false);
  };
  useEffect(() => { if (cfg.cred) tryBio(); }, []);
  const checkPin = async (e) => {
    e.preventDefault();
    if (!cfg.hash) { onUnlock(); return; }
    const h = await sha256hex(pin + cfg.salt);
    if (h === cfg.hash) onUnlock(); else { setErr('ভুল PIN'); setPin(''); }
  };
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <form onSubmit={checkPin} className="w-full max-w-sm space-y-3 rounded-3xl border border-line bg-surface p-6 text-center shadow-lg">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-accent-grad text-2xl ring-8 ring-accent-soft"><Icon name="lock" size="1em" className="text-on-accent" /></div>
        <h1 className="text-xl font-bold text-accent">অ্যাপ লক</h1>
        {cfg.cred && <button type="button" disabled={trying} className={btn + ' w-full'} onClick={tryBio}><Icon name="fingerprint" /> ফিঙ্গারপ্রিন্ট/ফেস দিয়ে আনলক</button>}
        <input className={inp + ' text-center text-xl tracking-widest'} type="password" inputMode="numeric" placeholder="PIN" value={pin} onChange={(e) => setPin(e.target.value)} autoFocus maxLength={8} />
        {err && <p className="text-sm text-danger">{err}</p>}
        <button className={btn + ' w-full'}>আনলক করুন</button>
      </form>
    </main>
  );
}
