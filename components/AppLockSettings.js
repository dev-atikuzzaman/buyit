'use client';
import { Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState, useEffect } from 'react';
import { sha256hex } from '../lib/crypto';
import { enDigits } from '../lib/format';
import { b64url } from '../lib/push';
import { btn, inp } from '../lib/ui';

export function AppLockSettings({ uid, email }) {
  const key = `flk_${uid}`;
  const [cfg, setCfg] = useState(() => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } });
  const [p1, setP1] = useState(''), [p2, setP2] = useState(''), [msg, setMsg] = useState(''), [bioOk, setBioOk] = useState(false);
  useEffect(() => { (async () => { try { setBioOk(!!(window.PublicKeyCredential && await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())); } catch { setBioOk(false); } })(); }, []);
  const save = (c) => { try { localStorage.setItem(key, JSON.stringify(c)); } catch {} setCfg(c); };
  const enable = async (e) => {
    e.preventDefault();
    if (enDigits(p1).length < 4) return setMsg('কমপক্ষে ৪ সংখ্যার PIN দিন');
    if (p1 !== p2) return setMsg('দুটি PIN মিলছে না');
    const salt = crypto.randomUUID(), hash = await sha256hex(p1 + salt);
    save({ hash, salt }); setP1(''); setP2(''); setMsg(''); ui.success('অ্যাপ লক চালু হয়েছে');
  };
  const disable = () => { try { localStorage.removeItem(key); } catch {} setCfg(null); setMsg(''); };
  const addBio = async () => {
    try {
      const cred = await navigator.credentials.create({ publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: 'ফিল্ড মার্কেটিং' },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: email || 'user', displayName: email || 'user' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000,
      } });
      save({ ...cfg, cred: b64url(cred.rawId) }); setMsg(''); ui.success('ফিঙ্গারপ্রিন্ট/ফেস যোগ হয়েছে');
    } catch { setMsg('ফিঙ্গারপ্রিন্ট/ফেস যোগ করা যায়নি।'); }
  };
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="font-bold text-accent"><Icon name="lock" /> অ্যাপ লক</h3>
      <p className="text-xs text-sub">চালু থাকলে অ্যাপ খোলার সময় বা একবার সরিয়ে রেখে ফেরার সময় PIN/ফিঙ্গারপ্রিন্ট চাইবে। এটি শুধু এই ফোনের জন্য, অ্যাকাউন্টের পাসওয়ার্ডের বিকল্প নয়।</p>
      {cfg ? (
        <>
          <p className="text-sm text-accent">চালু আছে{cfg.cred ? ' · ফিঙ্গারপ্রিন্ট/ফেস যোগ করা' : ''}</p>
          <div className="flex flex-wrap gap-2">
            {!cfg.cred && bioOk && <button type="button" className="rounded-xl bg-accent-soft px-3 py-2 text-sm font-semibold text-accent" onClick={addBio}><Icon name="fingerprint" /> ফিঙ্গারপ্রিন্ট/ফেস যোগ করুন</button>}
            <button type="button" className="rounded-xl bg-danger-soft px-3 py-2 text-sm font-semibold text-danger" onClick={disable}>লক বন্ধ করুন</button>
          </div>
        </>
      ) : (
        <form onSubmit={enable} className="space-y-2">
          <input className={inp} type="password" inputMode="numeric" placeholder="নতুন PIN (৪-৮ সংখ্যা)" value={p1} onChange={(e) => setP1(e.target.value)} maxLength={8} />
          <input className={inp} type="password" inputMode="numeric" placeholder="PIN আবার লিখুন" value={p2} onChange={(e) => setP2(e.target.value)} maxLength={8} />
          <button className={btn + ' w-full'}>অ্যাপ লক চালু করুন</button>
        </form>
      )}
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}

