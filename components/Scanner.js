'use client';
import { Icon } from './ui/Icon';
import { useState, useEffect, useRef } from 'react';

export function Scanner({ onCode, onClose, msg }) {
  const vid = useRef(null), cb = useRef(onCode), last = useRef({ c: '', t: 0 }), [err, setErr] = useState('');
  cb.current = onCode;
  useEffect(() => {
    let stop = false, stream, ctl;
    const fire = (c) => { if (stop || (c === last.current.c && Date.now() - last.current.t < 2500)) return; last.current = { c, t: Date.now() }; cb.current(c); };
    (async () => {
      try {
        if ('BarcodeDetector' in window) {
          const det = new window.BarcodeDetector();
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          vid.current.srcObject = stream; await vid.current.play();
          const tick = async () => { if (stop) return; try { const r = await det.detect(vid.current); if (r[0]?.rawValue) fire(r[0].rawValue); } catch {} setTimeout(tick, 250); };
          tick();
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          ctl = await new BrowserMultiFormatReader().decodeFromVideoDevice(undefined, vid.current, (res) => { if (res) fire(res.getText()); });
        }
      } catch { setErr('ক্যামেরা চালু করা যায়নি। ক্যামেরার অনুমতি দিন।'); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); ctl?.stop(); };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" onClick={(e) => e.stopPropagation()}>
      <video ref={vid} className="min-h-0 flex-1 object-cover" playsInline muted />
      <div className="pointer-events-none absolute inset-x-8 top-1/3 h-32 rounded-2xl border-2 border-white/80" />
      <div className="space-y-2 bg-black p-4 text-center text-sm text-white">
        <p>{err ? err : msg?.t ? <><Icon name={msg.ok ? 'check-circle' : 'warn'} className={msg.ok ? 'text-success' : 'text-warn'} /> {msg.t}</> : 'বারকোড বা QR কোডের ওপর ক্যামেরা ধরুন'}</p>
        <button type="button" className="rounded-xl bg-white px-6 py-2 font-semibold text-black" onClick={onClose}><Icon name="check" /> শেষ</button>
      </div>
    </div>
  );
}
