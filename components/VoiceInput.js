'use client';
import { Dot, Icon } from './ui/Icon';
import { ui } from './ui/Feedback';
import { useState, useRef } from 'react';
import { bn } from '../lib/format';
import { inp } from '../lib/ui';

export function VoiceInput({ value, onChange, placeholder }) {
  const [on, setOn] = useState(false), rec = useRef(null);
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const toggle = () => {
    if (on) { rec.current?.stop(); return; }
    const r = new SR(); r.lang = 'bn-BD'; r.continuous = true; r.interimResults = false;
    let base = value ? value.trim() + ' ' : '';
    r.onresult = (e) => { let t = ''; for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) t += e.results[i][0].transcript; if (t) { base += t.trim() + ' '; onChange(base.trim()); } };
    r.onend = () => setOn(false);
    r.onerror = (e) => { setOn(false); if (e.error === 'not-allowed') ui.warn('মাইক্রোফোনের অনুমতি দিন'); else if (e.error === 'network') ui.error('ভয়েস টাইপিংয়ে ইন্টারনেট লাগে'); };
    rec.current = r; r.start(); setOn(true);
  };
  return (
    <div className="relative">
      <textarea rows={2} className={inp + (SR ? ' pr-12' : '')} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      {SR && <button type="button" title="মুখে বলুন (বাংলা)" onClick={toggle} className={`absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full text-lg ${on ? 'animate-pulse bg-danger text-inverse' : 'bg-accent-soft text-accent'}`} aria-label="মুখে বলুন" aria-pressed={on}><Icon name="mic" size="1.2em" /></button>}
      {on && <p className="mt-1 text-xs text-danger"><Dot color="var(--danger)" className="animate-pulse" /> শুনছি… বাংলায় বলুন, শেষ হলে <Icon name="mic" /> আবার চাপুন</p>}
    </div>
  );
}

