'use client';
import { Icon } from './ui/Icon';
import { useState, useEffect } from 'react';
import { invNo, r2 } from '../lib/format';
import { mapUrl } from '../lib/geo';
import { catalogText, dueText, smsTo, waTo, waUrl } from '../lib/messages';
import { printLedger, printSlip } from '../lib/print';
import { ivl, orderProfit } from '../lib/shop';
import { btn } from '../lib/ui';

export function Detail({ det, shops, prods, areas, admin, canShop, back, edit, del, open, visits, orders, pays, comp, addComp, users, me, addVisit, addOrder, addPay, proms, pay, donePromise, addPromise }) {
  const { k } = det, row = ({ shops, products: prods, areas }[k]).find((x) => x.id === det.row.id) || det.row;
  const can = k === 'shops' ? canShop(row) : admin;
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const vs = visits.filter((x) => x.shop_id === row.id);
  const [dTab, setDTab] = useState('visits');
  useEffect(() => setDTab('visits'), [row.id]);
  const os = orders.filter((o) => o.shop_id === row.id), ps = pays.filter((y) => y.shop_id === row.id);
  const due = os.reduce((a, o) => a + Number(o.total) - Number(o.paid || 0), 0) - ps.reduce((a, y) => a + Number(y.amount), 0);
  const mp = proms.filter((p) => p.shop_id === row.id).sort((a, b) => Number(a.done) - Number(b.done) || a.promise_on.localeCompare(b.promise_on)), nextP = mp.find((p) => !p.done);
  const pf = os.reduce((a, o) => a + orderProfit(o, prods).profit, 0), sold = os.reduce((a, o) => a + Number(o.total), 0), anyCost = os.some((o) => orderProfit(o, prods).rev > 0);
  const cs = comp.filter((c) => c.shop_id === row.id);
  const info = k === 'shops'
    ? [['মালিক', row.owner], ['ফোন', row.phone], ['বিভাগ', row.division], ['জেলা', row.district], ['উপজেলা', row.upazila], ['গ্রাম/মহল্লা', row.village], ['বিস্তারিত ঠিকানা', row.address], ['এলাকা', row.areas?.name], ['গ্রেড', row.grade ? `${row.grade} (প্রতি ${ivl(row.grade)} দিনে ভিজিট)` : ''], ['লোকেশন', row.lat != null ? `${Number(row.lat).toFixed(5)}, ${Number(row.lng).toFixed(5)}` : ''], ['সর্বশেষ ভিজিট', row.last_visit], ['নোট', row.visit_note], ['পরবর্তী ভিজিট', vs[0]?.next_visit]]
    : k === 'products'
      ? [['ব্র্যান্ড', row.brand], ['ক্যাটাগরি', row.category], ['দাম', row.price != null ? `৳${row.price}` : ''], ['ক্রয়মূল্য', row.cost != null ? `৳${row.cost}` : ''], ['লাভ/একক', row.cost != null && row.price != null ? `৳${r2(row.price - row.cost)}` : ''], ['একক', row.unit], ['স্টক', row.stock != null ? String(row.stock) : ''], ['বারকোড', row.barcode], ['নোট', row.note]]
      : [['দোকানের সংখ্যা', shops.filter((x) => x.area_id === row.id).length]];
  return (
    <div className="bg-page fixed inset-0 z-20 overflow-auto">
      <div className="mx-auto max-w-3xl space-y-3 p-4 pb-10">
        <button className="font-semibold text-accent" onClick={back}>← ফিরে যান</button>
        {k === 'products' && row.image_url && <img src={row.image_url} alt={row.name} className="max-h-72 w-full rounded-2xl object-cover" />}
        {k === 'shops' && row.signboard_url && <img src={row.signboard_url} alt={row.name} className="max-h-72 w-full rounded-2xl object-cover" />}
        <h1 className="text-2xl font-bold text-accent">{row.name}</h1>
        <dl className="space-y-2 rounded-2xl border border-line bg-surface p-4 text-sm">
          {info.filter((x) => x[1] !== '' && x[1] != null).map(([l, x]) => <div key={l} className="flex justify-between gap-4"><dt className="text-sub">{l}</dt><dd className="text-right font-medium">{x}</dd></div>)}
        </dl>
        {k === 'shops' && <div className="flex gap-2">{row.phone && <a className={btn} href={`tel:${row.phone}`}><Icon name="phone" /> কল</a>}<a className="rounded-xl bg-accent-soft px-4 py-2.5" target="_blank" rel="noreferrer" href={mapUrl(row)}><Icon name="pin" /> ম্যাপ</a></div>}
        {k === 'shops' && (
          <div className="flex gap-1 overflow-x-auto rounded-2xl bg-alt p-1 text-sm">
            {[['visits', 'compass', `ভিজিট (${vs.length})`], ['money', 'money', 'অর্ডার ও বাকি'], ['comp', 'search', `প্রতিযোগী (${cs.length})`]].map(([key, ic, label]) => (
              <button key={key} type="button" onClick={() => setDTab(key)} className={`relative flex-1 whitespace-nowrap rounded-xl px-3 py-2 font-semibold transition ${dTab === key ? 'bg-surface text-accent shadow-sm' : 'text-sub'}`}>
                <Icon name={ic} /> {label}{key === 'money' && due > 0 && <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-danger" />}
              </button>
            ))}
          </div>
        )}
        {k === 'shops' && dTab === 'visits' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h2 className="font-bold text-accent">ভিজিট লগ ({vs.length})</h2><button className={btn + ' !py-1.5 text-sm'} onClick={() => addVisit(row)}>+ ভিজিট যোগ</button></div>
            {vs.map((x) => (
              <div key={x.id} className="rounded-xl border border-line bg-surface p-3 text-sm">
                <div className="flex justify-between"><b>{x.visited_on}</b><span className="text-sub">{nm(x.user_id)}</span></div>
                {x.note && <p className="mt-1">{x.note}</p>}
                {x.next_visit && <p className="mt-1 text-xs text-warn">পরবর্তী ভিজিট: {x.next_visit}</p>}
                {x.verified != null && <p className={`text-xs ${x.verified ? 'text-accent' : 'text-danger'}`}>{x.verified ? <><Icon name="check-circle" /> যাচাইকৃত চেক-ইন</> : <><Icon name="warn" /> চেক-ইনের সময় {x.dist_m} মি দূরে</>}</p>}
                {x.photo_url && <a href={x.photo_url} target="_blank" rel="noreferrer"><img src={x.photo_url} alt="" className="mt-1 h-20 rounded-lg" /></a>}
                {(x.user_id === me || admin) && <button className="mt-1 text-xs text-danger" onClick={() => del('visits', x.id)}>মুছুন</button>}
              </div>
            ))}
            {!vs.length && <p className="text-sm text-sub">এখনো কোনো ভিজিট লগ নেই।</p>}
          </div>
        )}
        {k === 'shops' && dTab === 'money' && (() => {
          const card = 'rounded-xl border border-line bg-surface p-3 text-sm';
          const td = new Date().toLocaleDateString('en-CA');
          return (
            <div className="space-y-2">
              <div className="flex items-center justify-between"><h2 className="font-bold text-accent">অর্ডার ও বাকি</h2><b className={due > 0 ? 'text-danger' : 'text-accent'}>বাকি ৳{r2(due)}</b></div>
              {row.credit_limit != null && <p className={`text-xs ${due > Number(row.credit_limit) ? 'font-semibold text-danger' : 'text-sub'}`}>ক্রেডিট লিমিট ৳{row.credit_limit}{due > Number(row.credit_limit) ? <> — <Icon name="warn" /> লিমিট ছাড়িয়ে গেছে</> : ''}</p>}
              {anyCost && <p className="text-xs text-sub">মোট বিক্রি ৳{r2(sold)} · আনুমানিক {pf < 0 ? 'ক্ষতি' : 'লাভ'} <b className={pf < 0 ? 'text-danger' : 'text-accent'}>৳{Math.abs(r2(pf))}</b></p>}
              <div className="flex gap-2"><button className={btn + ' !py-1.5 text-sm'} onClick={() => addOrder(row)}>+ অর্ডার</button><button className="rounded-xl bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent" onClick={() => addPay(row)}>+ আদায়</button><button className="rounded-xl bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent" onClick={() => printLedger(row, os, ps, nm(me), pay, nextP)}><Icon name="file" /> লেজার PDF</button></div>
              {row.phone && <div className="flex flex-wrap gap-2 text-xs"><a className="rounded-lg bg-accent-soft px-3 py-1.5 font-semibold text-accent" target="_blank" rel="noreferrer" href={waTo(row, catalogText(row, prods))}><Icon name="send" /> ক্যাটালগ পাঠান</a>{due > 0 && <><a className="rounded-lg bg-danger-soft px-3 py-1.5 font-semibold text-danger" target="_blank" rel="noreferrer" href={waTo(row, dueText(row, due, pay, nextP))}><Icon name="money" /> বাকির অনুরোধ (WhatsApp)</a><a className="rounded-lg bg-danger-soft px-3 py-1.5 font-semibold text-danger" href={smsTo(row, dueText(row, due, pay, nextP))}><Icon name="mail" /> SMS</a></>}</div>}
              {due > 0 && row.phone && !(pay?.bkash || pay?.nagad) && <p className="text-xs text-sub"><Icon name="bulb" /> "আমি" ট্যাবে বিকাশ/নগদ নম্বর সেভ করলে বাকির অনুরোধে নম্বরও যাবে।</p>}
              <div className="space-y-2 rounded-xl border border-line bg-warn-soft p-3">
                <div className="flex items-center justify-between"><h3 className="font-bold text-warn"><Icon name="calendar" /> বাকি আদায়ের তারিখ</h3><button className="rounded-lg bg-surface px-3 py-1 text-xs font-semibold text-accent" onClick={() => addPromise(row)}>+ তারিখ</button></div>
                {mp.map((p) => (
                  <div key={p.id} className={`flex items-center gap-2 rounded-lg bg-surface p-2 text-sm ${p.done ? 'opacity-60' : ''}`}>
                    <span className="min-w-0 flex-1"><b className={p.done ? 'line-through' : p.promise_on < td ? 'text-danger' : ''}>{p.promise_on}</b>{p.amount ? ` · ৳${p.amount}` : ''}{!p.done && p.promise_on < td ? ' · বকেয়া' : ''}{p.note ? <span className="block text-xs text-sub">{p.note}</span> : null}</span>
                    {p.done ? <button className="text-xs font-semibold text-accent" onClick={() => donePromise(p.id, false)}>↩ ফেরত</button> : <button className="rounded-lg bg-accent-soft px-2 py-1 text-xs font-semibold text-accent" onClick={() => donePromise(p.id)}><Icon name="check" /> হয়েছে</button>}
                    <button className="text-xs text-danger" onClick={() => del('promises', p.id)}>মুছুন</button>
                  </div>
                ))}
                {!mp.length && <p className="text-xs text-sub">কবে বাকি দেবে বলেছে, সেই তারিখ যোগ করুন। ওই দিন রিমাইন্ডার পাবেন।</p>}
              </div>
              {os.map((o) => (
                <div key={o.id} className={card}>
                  <div className="flex justify-between"><b>{o.invoice_no != null ? `${invNo(o.invoice_no)} · ` : ''}{o.ordered_on} · ৳{o.total}</b><span className="text-sub">{nm(o.user_id)}</span></div>
                  <p className="text-xs text-sub">{(o.items || []).map((i) => `${i.name}×${i.qty}`).join(', ')}</p>
                  {o.discount > 0 && <p className="text-xs">ছাড়: ৳{o.discount}</p>}
                  {(() => { const g = orderProfit(o, prods); return g.rev > 0 ? <p className={`text-xs font-semibold ${g.profit < 0 ? 'text-danger' : 'text-accent'}`}>{g.profit < 0 ? 'ক্ষতি' : 'লাভ'} ৳{Math.abs(r2(g.profit))}{g.miss ? ' (আংশিক)' : ''}</p> : null; })()}
                  {o.paid > 0 && <p className="text-xs">নগদ/অগ্রিম: ৳{o.paid}</p>}
                  <div className="mt-1 flex gap-4 text-xs"><button className="font-semibold text-accent" onClick={() => addOrder(row, o.items)}><Icon name="repeat" /> আবার অর্ডার</button><button className="font-semibold text-accent" onClick={() => printSlip(row, o, nm(o.user_id))}><Icon name="receipt" /> স্লিপ PDF</button><a className="font-semibold text-accent" target="_blank" rel="noreferrer" href={waUrl(row, o)}><Icon name="chat" /> WhatsApp</a></div>
                  {(o.user_id === me || admin) && <button className="text-xs text-danger" onClick={() => del('orders', o.id)}>মুছুন</button>}
                </div>
              ))}
              {ps.map((y) => (
                <div key={y.id} className={card}>
                  <div className="flex justify-between"><b><Icon name="money" /> আদায় ৳{y.amount} · {y.paid_on}</b><span className="text-sub">{nm(y.user_id)}</span></div>
                  {(y.user_id === me || admin) && <button className="text-xs text-danger" onClick={() => del('payments', y.id)}>মুছুন</button>}
                </div>
              ))}
              {!os.length && !ps.length && <p className="text-sm text-sub">এখনো কোনো অর্ডার বা আদায় নেই।</p>}
            </div>
          );
        })()}
        {k === 'shops' && dTab === 'comp' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between"><h2 className="font-bold text-accent">প্রতিযোগীর তথ্য</h2><button className="rounded-xl bg-accent-soft px-3 py-1.5 text-sm font-semibold text-accent" onClick={() => addComp(row)}>+ যোগ</button></div>
            {cs.map((c) => (
              <div key={c.id} className="rounded-xl border border-line bg-surface p-3 text-sm">
                <div className="flex justify-between"><b>{c.brand}{c.product ? ` · ${c.product}` : ''}</b><b>{c.price != null ? `৳${c.price}` : ''}</b></div>
                <p className="text-xs text-sub">{c.seen_on} · {nm(c.user_id)}{c.note ? ` · ${c.note}` : ''}</p>
                {(c.user_id === me || admin) && <button className="text-xs text-danger" onClick={() => del('competitors', c.id)}>মুছুন</button>}
              </div>
            ))}
            {!cs.length && <p className="text-sm text-sub">এখনো কোনো প্রতিযোগীর তথ্য নেই।</p>}
          </div>
        )}
        {k === 'areas' && shops.filter((x) => x.area_id === row.id).map((x) => <button key={x.id} onClick={() => open('shops', x)} className="block w-full rounded-xl border border-line bg-surface p-3 text-left text-sm">{x.name} <span className="text-sub">{x.owner}</span></button>)}
        {can && <div className="flex gap-4 pt-2"><button className="font-semibold text-accent" onClick={() => edit(k, row)}><Icon name="edit" /> এডিট</button><button className="text-danger" onClick={async () => { if (await del(k, row.id)) back(); }}>মুছুন</button></div>}
      </div>
    </div>
  );
}

