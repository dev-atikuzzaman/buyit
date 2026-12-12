'use client';
import { Icon } from './ui/Icon';
import { useState, useMemo } from 'react';
import { catalogText, waTo } from '../lib/messages';
import { btn, inp } from '../lib/ui';

export function BulkWaModal({ shops, areas, prods, onClose }) {
  const withPhone = useMemo(() => shops.filter((s) => s.phone), [shops]);
  const [areaF, setAreaF] = useState('');
  const [sel, setSel] = useState(() => new Set(withPhone.map((s) => s.id)));
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [sentIds, setSentIds] = useState([]);
  const list = useMemo(() => withPhone.filter((s) => !areaF || s.area_id === areaF), [withPhone, areaF]);
  const queue = useMemo(() => list.filter((s) => sel.has(s.id)), [list, sel]);
  const toggle = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSel((s) => (list.every((x) => s.has(x.id)) ? new Set([...s].filter((id) => !list.some((x) => x.id === id))) : new Set([...s, ...list.map((x) => x.id)])));
  const cur = queue[idx];
  const sendCur = () => { if (!cur) return; window.open(waTo(cur, catalogText(cur, prods)), '_blank'); setSentIds((a) => (a.includes(cur.id) ? a : [...a, cur.id])); };
  return (
    <div className="fixed inset-0 z-30 grid items-end bg-black/50 sm:place-items-center" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-md space-y-3 overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-lg font-bold text-accent"><Icon name="send" /> বাল্ক ক্যাটালগ পাঠান</h2>
        {!started ? (
          <>
            <p className="text-xs text-sub">WhatsApp স্প্যাম ঠেকাতে ব্রাউজার থেকে একসাথে সবাইকে অটো-পাঠাতে দেয় না, তাই দোকান বেছে নিলে একটার পর একটা WhatsApp চ্যাট খুলে যাবে, আপনি শুধু প্রতিটায় "Send" চাপবেন।</p>
            <select className={inp} value={areaF} onChange={(e) => setAreaF(e.target.value)}><option value="">সব এলাকা</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
            <button type="button" className="text-sm font-semibold text-accent" onClick={toggleAll}>{list.every((x) => sel.has(x.id)) ? 'সব বাদ দিন' : 'সব বেছে নিন'}</button>
            <div className="max-h-64 space-y-1 overflow-auto rounded-xl border border-line p-2">
              {list.map((s) => (
                <label key={s.id} className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-alt">
                  <input type="checkbox" checked={sel.has(s.id)} onChange={() => toggle(s.id)} />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span><span className="shrink-0 text-xs text-sub">{s.phone}</span>
                </label>
              ))}
              {!list.length && <p className="p-3 text-center text-sm text-sub">ফোন নম্বরসহ কোনো দোকান পাওয়া যায়নি।</p>}
            </div>
            <div className="flex gap-2"><button type="button" disabled={!queue.length} className={btn + ' flex-1 disabled:opacity-60'} onClick={() => { setStarted(true); setIdx(0); setSentIds([]); }}>{queue.length}টি দোকানে পাঠানো শুরু করুন</button><button type="button" className="rounded-xl bg-alt px-4" onClick={onClose}>বাতিল</button></div>
          </>
        ) : (
          <>
            <p className="text-sm text-sub">{sentIds.length} / {queue.length}টি পাঠানো হয়েছে</p>
            {cur ? (
              <div className="space-y-2 rounded-xl border border-line bg-alt p-3">
                <b className="block truncate">{cur.name}</b><p className="text-sm text-sub">{cur.phone}</p>
                <div className="flex gap-2">
                  <button type="button" className={btn + ' flex-1'} onClick={sendCur}><Icon name="send" /> WhatsApp-এ খুলুন</button>
                  {sentIds.includes(cur.id) && <button type="button" className="rounded-xl bg-accent-soft px-4 font-semibold text-accent" onClick={() => setIdx((i) => i + 1)}>পরেরটি <Icon name="arrow-right" /></button>}
                </div>
                {!sentIds.includes(cur.id) && <p className="text-xs text-sub">WhatsApp-এ "Send" চাপার পর এখানে ফিরে "পরেরটি" বাটনে চাপুন।</p>}
              </div>
            ) : <p className="rounded-xl bg-accent-soft p-3 text-center text-sm font-semibold text-accent"><Icon name="check-circle" /> সব দোকানে পাঠানো শেষ হয়েছে!</p>}
            <button type="button" className="w-full rounded-xl bg-alt px-4 py-2" onClick={onClose}>বন্ধ করুন</button>
          </>
        )}
      </div>
    </div>
  );
}

