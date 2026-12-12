'use client';
import { Dot, Icon } from './ui/Icon';
import { useState } from 'react';
import { MONTHS_BN } from '../lib/format';

export function CalendarModal({ visits, pays, proms, shops, onOpen, onClose }) {
  const [cur, setCur] = useState(() => new Date());
  const y = cur.getFullYear(), mo = cur.getMonth(), ym = `${y}-${String(mo + 1).padStart(2, '0')}`;
  const first = new Date(y, mo, 1), dim = new Date(y, mo + 1, 0).getDate(), lead = first.getDay();
  const vByD = {}, pByD = {}, prByD = {};
  visits.forEach((v) => { if (v.visited_on?.startsWith(ym)) { const d = +v.visited_on.slice(8, 10); (vByD[d] = vByD[d] || []).push(v); } });
  pays.forEach((p) => { if (p.paid_on?.startsWith(ym)) { const d = +p.paid_on.slice(8, 10); (pByD[d] = pByD[d] || []).push(p); } });
  proms.forEach((p) => { if (p.promise_on?.startsWith(ym)) { const d = +p.promise_on.slice(8, 10); (prByD[d] = prByD[d] || []).push(p); } });
  const [sel, setSel] = useState(null);
  const nm = (id) => shops.find((x) => x.id === id)?.name || 'অজানা';
  const cells = [...Array(lead).fill(null), ...Array(dim).keys()].map((x) => (x === null ? null : x + 1));
  const todayS = new Date().toLocaleDateString('en-CA');
  const d = sel ? +sel.slice(8, 10) : null;
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <button type="button" className="rounded-lg bg-accent-soft px-3 py-1 text-accent" onClick={() => { setCur(new Date(y, mo - 1, 1)); setSel(null); }}>‹</button>
          <h2 className="text-lg font-bold text-accent">{MONTHS_BN[mo]} {y}</h2>
          <button type="button" className="rounded-lg bg-accent-soft px-3 py-1 text-accent" onClick={() => { setCur(new Date(y, mo + 1, 1)); setSel(null); }}>›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs text-sub">{['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'].map((x) => <div key={x}>{x}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((dd, i) => {
            if (dd == null) return <div key={i} />;
            const ds = `${ym}-${String(dd).padStart(2, '0')}`, vc = (vByD[dd] || []).length, pc = (pByD[dd] || []).length, prc = (prByD[dd] || []).length;
            return (
              <button type="button" key={i} onClick={() => setSel(ds)} className={`aspect-square rounded-lg border text-xs ${ds === todayS ? 'border-accent' : 'border-line'} ${sel === ds ? 'bg-accent-soft' : 'bg-alt'}`}>
                <div className="font-semibold">{dd}</div>
                <div className="flex justify-center gap-0.5">{vc > 0 && <span className="text-accent">●</span>}{pc > 0 && <span className="text-warn">●</span>}{prc > 0 && <span className="text-danger">●</span>}</div>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-sub"><Dot color="var(--accent)" /> ভিজিট · <Dot color="var(--warning)" /> আদায় · <Dot color="var(--danger)" /> আদায়ের তারিখ</p>
        {sel && (
          <div className="space-y-2 rounded-xl border border-line bg-alt p-3">
            <b>{sel}</b>
            {(vByD[d] || []).map((v) => <button type="button" key={v.id} onClick={() => onOpen(v.shop_id)} className="block w-full text-left text-sm"><Icon name="store" /> {nm(v.shop_id)}{v.note ? ` — ${v.note}` : ''}</button>)}
            {(pByD[d] || []).map((p) => <button type="button" key={p.id} onClick={() => onOpen(p.shop_id)} className="block w-full text-left text-sm text-accent"><Icon name="money" /> {nm(p.shop_id)} — ৳{p.amount}</button>)}
            {(prByD[d] || []).map((p) => <button type="button" key={p.id} onClick={() => onOpen(p.shop_id)} className="block w-full text-left text-sm text-danger"><Icon name="calendar" /> {nm(p.shop_id)}{p.amount ? ` — ৳${p.amount}` : ''}</button>)}
            {!(vByD[d] || []).length && !(pByD[d] || []).length && !(prByD[d] || []).length && <p className="text-xs text-sub">এই দিনে কিছু নেই।</p>}
          </div>
        )}
        <button type="button" className="w-full rounded-xl bg-alt px-4 py-2" onClick={onClose}>বন্ধ</button>
      </div>
    </div>
  );
}

