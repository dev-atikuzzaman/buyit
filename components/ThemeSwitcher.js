'use client';
import { Icon } from './ui/Icon';
import { useState, useEffect } from 'react';
import { THEMES } from '../lib/themes';

export function ThemeSwitcher() {
  const [open, setOpen] = useState(false), [cur, setCur] = useState('classic');
  useEffect(() => { setCur(document.documentElement.dataset.theme || 'classic'); }, []);
  const pick = (k) => { document.documentElement.dataset.theme = k; try { localStorage.setItem('field-theme', k); } catch {} setCur(k); setOpen(false); };
  return (
    <div className="relative">
      <button title="থিম পরিবর্তন" className="rounded-xl border border-line bg-alt px-2.5 py-1.5 text-base" onClick={() => setOpen(!open)}><Icon name={THEMES.find((t) => t[0] === cur)?.[1] || 'leaf'} size="1.25em" /></button>
      {open && (
        <div className="absolute right-0 top-11 z-50 w-48 rounded-2xl border border-line bg-surface p-2 shadow-xl">
          <p className="px-3 py-1 text-xs text-sub">থিম বেছে নিন</p>
          {THEMES.map(([k, e, l]) => <button key={k} onClick={() => pick(k)} className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold ${cur === k ? 'bg-accent-soft text-accent' : 'text-main'}`}><Icon name={e} /> {l}</button>)}
        </div>
      )}
    </div>
  );
}

