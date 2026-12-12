'use client';
// alert()/confirm()-এর বদলে কাস্টম টোস্ট ও কনফার্ম মডাল।
// যেকোনো জায়গা থেকে (কম্পোনেন্ট বা lib) ডাকা যায়:
//   ui.success('সেভ হয়েছে')  ui.error(msg)  ui.warn(msg)  ui.info(msg)
//   if (!(await ui.confirm({ title, message, confirmText, tone: 'danger' }))) return;
// <FeedbackHost /> একবার app/layout.js-এ বসানো আছে।
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { btn } from '../../lib/ui';

let bus = null;

export const ui = {
  toast: (msg, type = 'info', ms) => bus?.toast(msg, type, ms),
  success: (msg, ms) => ui.toast(msg, 'success', ms),
  error: (msg, ms) => ui.toast(msg, 'error', ms),
  warn: (msg, ms) => ui.toast(msg, 'warn', ms),
  info: (msg, ms) => ui.toast(msg, 'info', ms),
  // সবসময় Promise<boolean> ফেরত দেয়; হোস্ট না থাকলে নিরাপদ দিকে (false = কিছু করবে না)
  confirm: (o) => (bus ? bus.confirm(typeof o === 'string' ? { message: o } : o) : Promise.resolve(false)),
};

const TYPES = {
  success: ['check-circle', 'bg-success-soft text-success'],
  error: ['alert-circle', 'bg-danger-soft text-danger'],
  warn: ['warn', 'bg-warn-soft text-warn'],
  info: ['info', 'bg-accent-soft text-accent'],
};

export function FeedbackHost() {
  const [toasts, setToasts] = useState([]), [dlg, setDlg] = useState(null);
  const seq = useRef(0), pending = useRef(null);

  useEffect(() => {
    const drop = (id) => setToasts((t) => t.filter((x) => x.id !== id));
    bus = {
      toast: (msg, type = 'info', ms) => {
        if (!msg) return;
        const id = ++seq.current;
        // একই বার্তা বারবার এলে একটাই থাকবে; সর্বোচ্চ ৩টি একসাথে
        setToasts((t) => [...t.filter((x) => x.msg !== msg).slice(-2), { id, msg: String(msg), type: TYPES[type] ? type : 'info' }]);
        setTimeout(() => drop(id), ms || (type === 'error' ? 6000 : 4000));
      },
      confirm: (o) => new Promise((resolve) => {
        pending.current?.(false); // আগের খোলা ডায়ালগ থাকলে বাতিল ধরা হয়
        pending.current = resolve;
        setDlg(o);
      }),
    };
    return () => { bus = null; pending.current?.(false); pending.current = null; };
  }, []);

  const answer = (v) => { pending.current?.(v); pending.current = null; setDlg(null); };

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => {
          const [icon, tone] = TYPES[t.type];
          return (
            <div key={t.id} role={t.type === 'error' ? 'alert' : 'status'} className="fb-slide pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line bg-surface p-3 shadow-lg">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${tone}`}><Icon name={icon} size="1em" /></span>
              <p className="min-w-0 flex-1 py-0.5 text-sm text-main">{t.msg}</p>
              <button type="button" aria-label="বন্ধ করুন" className="rounded-lg p-1 text-sub" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}><Icon name="x" size="1em" /></button>
            </div>
          );
        })}
      </div>
      {dlg && <ConfirmDialog o={dlg} onAnswer={answer} />}
    </>
  );
}

function ConfirmDialog({ o, onAnswer }) {
  const danger = o.tone === 'danger', okRef = useRef(null), noRef = useRef(null);
  const { title = danger ? 'নিশ্চিত করুন' : 'আপনি কি নিশ্চিত?', message, confirmText = danger ? 'মুছে ফেলুন' : 'হ্যাঁ, এগিয়ে যান', cancelText = 'বাতিল' } = o;
  useEffect(() => {
    const prev = document.activeElement;
    // মুছে ফেলার মতো কাজে ভুল চাপ এড়াতে ফোকাস "বাতিল"-এ, অন্যথায় নিশ্চিতকরণে
    (danger ? noRef : okRef).current?.focus();
    return () => prev?.focus?.();
  }, [danger]);
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); onAnswer(false); return; }
    if (e.key !== 'Tab') return;
    const a = noRef.current, b = okRef.current;
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus(); }
    else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus(); }
  };
  return (
    <div className="fb-fade fixed inset-0 z-[60] grid place-items-center bg-black/50 p-4" onClick={() => onAnswer(false)} onKeyDown={onKey}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="fb-t" aria-describedby="fb-m" onClick={(e) => e.stopPropagation()} className="fb-pop w-full max-w-sm rounded-3xl border border-line bg-surface p-5 shadow-2xl">
        <div className="flex gap-3">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${danger ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-accent'}`}><Icon name={o.icon || (danger ? 'warn' : 'info')} size="1.3em" /></span>
          <div className="min-w-0">
            <h2 id="fb-t" className="font-bold text-main">{title}</h2>
            <p id="fb-m" className="mt-1 whitespace-pre-line text-sm text-sub">{message}</p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button ref={noRef} type="button" className="rounded-xl bg-alt px-4 py-2.5 text-sm font-semibold text-main" onClick={() => onAnswer(false)}>{cancelText}</button>
          <button ref={okRef} type="button" className={danger ? 'rounded-xl bg-danger px-4 py-2.5 text-sm font-bold text-inverse active:scale-95 transition' : btn + ' !py-2.5 text-sm'} onClick={() => onAnswer(true)}>{confirmText}</button>
        </div>
      </div>
    </div>
  );
}
