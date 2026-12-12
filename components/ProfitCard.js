'use client';
import { Icon } from './ui/Icon';
import { useState } from 'react';
import { r2 } from '../lib/format';
import { costOf, orderProfit } from '../lib/shop';
import { Bars } from './Bars';

export function ProfitCard({ orders, prods, shops }) {
  const [per, setPer] = useState('m');
  const cur = new Date().toLocaleDateString('en-CA').slice(0, 7), pd = new Date(); pd.setDate(1); pd.setMonth(pd.getMonth() - 1);
  const prev = pd.toLocaleDateString('en-CA').slice(0, 7);
  const list = orders.filter((o) => per === 'a' || o.ordered_on.startsWith(per === 'm' ? cur : prev));
  let sales = 0, rev = 0, cost = 0, disc = 0, miss = 0, neg = 0; const byP = {}, byS = {};
  list.forEach((o) => {
    sales += Number(o.total);
    const g = orderProfit(o, prods); rev += g.rev; cost += g.cost; disc += g.disc; if (g.miss) miss++; if (g.rev > 0 && g.profit < 0) neg++;
    (o.items || []).forEach((i) => { const c = costOf(i, prods); if (c == null) return; byP[i.name] = (byP[i.name] || 0) + Number(i.qty) * (Number(i.price) - c); });
    if (g.rev > 0) byS[o.shop_id] = (byS[o.shop_id] || 0) + g.profit;
  });
  const profit = rev - cost - disc, base = rev - disc, mg = base > 0 ? (profit / base) * 100 : 0;
  const pe = Object.entries(byP).map(([n, v]) => [n, r2(v)]), top = pe.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6), loss = pe.filter((x) => x[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 6);
  const shopP = Object.entries(byS).map(([id, v]) => [shops.find((x) => x.id === id)?.name || 'অজানা', r2(v)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between"><h3 className="font-bold text-accent"><Icon name="trend" /> লাভ-ক্ষতি</h3>
        <select className="rounded-lg border border-line bg-alt px-2 py-1 text-sm" value={per} onChange={(e) => setPer(e.target.value)}><option value="m">এই মাস</option><option value="p">গত মাস</option><option value="a">সব সময়</option></select></div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-accent-soft p-2"><p className="font-bold text-accent">৳{r2(sales)}</p><p className="text-xs">বিক্রি</p></div>
        <div className="rounded-xl bg-warn-soft p-2"><p className="font-bold text-warn">৳{r2(cost)}</p><p className="text-xs">ক্রয়মূল্য</p></div>
        <div className={`rounded-xl p-2 ${profit < 0 ? 'bg-danger-soft' : 'bg-accent-soft'}`}><p className={`font-bold ${profit < 0 ? 'text-danger' : 'text-accent'}`}>৳{Math.abs(r2(profit))}</p><p className="text-xs">{profit < 0 ? 'ক্ষতি' : 'লাভ'}{base > 0 ? ` · ${mg.toFixed(1)}%` : ''}</p></div>
      </div>
      {rev === 0 && <p className="text-xs text-sub">পণ্যে ক্রয়মূল্য দিলে এখানে লাভ-ক্ষতি দেখা যাবে। নতুন অর্ডারে ক্রয়মূল্য নিজে থেকে জমা হয়।</p>}
      {miss > 0 && <p className="rounded-lg bg-warn-soft p-2 text-xs text-warn"><Icon name="warn" /> {miss}টি অর্ডারের কিছু পণ্যে ক্রয়মূল্য নেই, সেগুলো লাভের হিসাবে ধরা হয়নি।</p>}
      {neg > 0 && <p className="rounded-lg bg-danger-soft p-2 text-xs text-danger"><Icon name="warn" /> {neg}টি অর্ডারে ক্ষতি হয়েছে।</p>}
      {top.length > 0 && <Bars title="সবচেয়ে লাভজনক পণ্য (৳, ছাড়ের আগে)" data={top} />}
      {loss.length > 0 && <div className="rounded-xl border border-line bg-danger-soft p-3"><h4 className="text-sm font-bold text-danger">ক্ষতিতে বিক্রি হওয়া পণ্য</h4><ul className="mt-1 list-disc pl-5 text-sm">{loss.map(([n, v]) => <li key={n}>{n}: ক্ষতি ৳{Math.abs(v)}</li>)}</ul></div>}
      {shopP.length > 0 && <Bars title="দোকান অনুযায়ী লাভ (৳)" data={shopP} />}
    </div>
  );
}

