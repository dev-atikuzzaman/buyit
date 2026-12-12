'use client';
import { Icon } from './ui/Icon';
import { bn, esc, r2 } from '../lib/format';
import { openPrint } from '../lib/print';
import { addr, orderProfit, overdue } from '../lib/shop';
import { btn } from '../lib/ui';
import { AgingCard } from './AgingCard';
import { AnalyticsCard } from './AnalyticsCard';
import { Bars } from './Bars';
import { CommissionCard } from './CommissionCard';
import { ExpenseLog } from './ExpenseLog';
import { MyTarget } from './MyTarget';
import { ProfitCard } from './ProfitCard';

export function Report({ shops, prods, areas, users, admin, vlog, orders, pays, comp, me, targets = [], expenses = [], onExpense }) {
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const compCount = Object.entries(comp.reduce((m, c) => { const b = String(c.brand || '').trim(); if (b) m[b] = (m[b] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const byDist = Object.entries(shops.reduce((m, x) => { if (x.district) m[x.district] = (m[x.district] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const dueOf = (id) => orders.filter((o) => o.shop_id === id).reduce((a, o) => a + Number(o.total) - Number(o.paid || 0), 0) - pays.filter((y) => y.shop_id === id).reduce((a, y) => a + Number(y.amount), 0);
  const monthSales = orders.filter((o) => o.ordered_on.startsWith(m)).reduce((a, o) => a + Number(o.total), 0);
  const monthProfit = orders.filter((o) => o.ordered_on.startsWith(m)).reduce((a, o) => a + orderProfit(o, prods).profit, 0);
  const dues = shops.map((x) => [x.name, dueOf(x.id)]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const totalDue = dues.reduce((a, x) => a + x[1], 0), topDue = dues.slice(0, 8);
  const pdf = () => {
    const tb = (t, rows) => `<h3>${t}</h3><table>${rows.length ? rows.map((r) => `<tr><td>${esc(r[0])}</td><td class="r">${bn(r[1])}</td></tr>`).join('') : '<tr><td>তথ্য নেই</td></tr>'}</table>`;
    const mv = vlog.filter((x) => x.visited_on.startsWith(m));
    openPrint(`<h2>মাসিক রিপোর্ট — ${bn(m)}</h2><p>এই মাসের বিক্রি: <b>৳${bn(monthSales)}</b> · এই মাসের আনুমানিক লাভ: <b>৳${bn(r2(monthProfit))}</b> · মোট বাকি: <b>৳${bn(totalDue)}</b><br>এই মাসের ভিজিট: <b>${bn(mv.length)}</b> (যাচাইকৃত ${bn(mv.filter((x) => x.verified).length)}) · মোট দোকান: ${bn(shops.length)}</p>` + tb('সবচেয়ে বেশি বাকি (৳)', topDue) + tb('এলাকা অনুযায়ী দোকান', byArea) + tb('জেলা অনুযায়ী দোকান', byDist) + tb('ভিজিট বকেয়া (গ্রেড অনুযায়ী)', stale.slice(0, 20).map((x) => [x.name, x.last_visit || '—'])));
  };
  const cnt = (list, key = 'created_by') => { const m = {}; list.forEach((x) => { const n = nm(x[key]); m[n] = (m[n] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const xlsxProducts = async () => {
    const XLSX = await import('xlsx');
    const rows = [['পণ্য', 'ব্র্যান্ড', 'ক্যাটাগরি', 'দাম', 'ক্রয়মূল্য', 'লাভ/একক', 'একক', 'মজুদ', 'নোট'],
      ...prods.map((x) => [x.name, x.brand || '', x.category || '', x.price ?? '', x.cost ?? '', x.price != null && x.cost != null ? r2(x.price - x.cost) : '', x.unit || '', x.stock ?? '', x.note || ''])];
    const ws = XLSX.utils.aoa_to_sheet(rows); ws['!cols'] = [18, 14, 14, 10, 12, 10, 10, 8, 24].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'পণ্য');
    XLSX.writeFile(wb, 'products.xlsx');
  };
  const byArea = areas.map((a) => [a.name, shops.filter((s) => s.area_id === a.id).length]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]);
  const cats = {}; prods.forEach((p) => { const c = p.category || 'অন্যান্য'; cats[c] = (cats[c] || 0) + 1; });
  const days = [...Array(7)].map((_, i) => new Date(Date.now() - (6 - i) * 864e5).toLocaleDateString('en-CA'));
  const visits = days.map((d) => [d.slice(5), vlog.filter((x) => x.visited_on === d).length]);
  const lim = new Date(Date.now() - 30 * 864e5).toLocaleDateString('en-CA');
  const stale = shops.filter(overdue);
  const xlsxReport = async () => {
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const sum = XLSX.utils.aoa_to_sheet([
      ['মাসিক রিপোর্ট', m], [], ['এই মাসের বিক্রি (৳)', monthSales], ['এই মাসের আনুমানিক লাভ (৳)', r2(monthProfit)],
      ['মোট বাকি (৳)', totalDue], ['মোট দোকান', shops.length], ['মোট পণ্য', prods.length],
    ]); sum['!cols'] = [{ wch: 26 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, sum, 'সারাংশ');
    const shRows = [['দোকান', 'মালিক', 'ফোন', 'ঠিকানা', 'এলাকা', 'গ্রেড', 'সর্বশেষ ভিজিট', 'বর্তমান বাকি', 'নোট'],
      ...shops.map((s) => [s.name, s.owner || '', s.phone || '', addr(s), s.areas?.name || '', s.grade || '', s.last_visit || '', dueOf(s.id), s.visit_note || ''])];
    const shWs = XLSX.utils.aoa_to_sheet(shRows); shWs['!cols'] = [20, 16, 14, 26, 14, 6, 12, 12, 24].map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, shWs, 'দোকান');
    if (dues.length) {
      const dWs = XLSX.utils.aoa_to_sheet([['দোকান', 'বাকি (৳)'], ...dues]); dWs['!cols'] = [{ wch: 24 }, { wch: 12 }];
      XLSX.utils.book_append_sheet(wb, dWs, 'বাকি তালিকা');
    }
    XLSX.writeFile(wb, `monthly-report-${m}.xlsx`);
  };
  return (
    <div className="space-y-3">
      <h2 className="font-bold text-accent">এই মাসের সারাংশ</h2>
      <MyTarget vlog={vlog} orders={orders} me={me} admin={admin} />
      <ExpenseLog expenses={expenses} me={me} onChange={onExpense} />
      <CommissionCard users={users} orders={orders} targets={targets} expenses={expenses} me={me} admin={admin} />
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl border border-line bg-accent-soft p-3"><p className="text-xl font-bold text-accent">৳{monthSales}</p><p className="text-xs">এই মাসের বিক্রি</p></div>
        <div className="rounded-2xl border border-line bg-danger-soft p-3"><p className="text-xl font-bold text-danger">৳{totalDue}</p><p className="text-xs">মোট বাকি</p></div>
      </div>
      <ProfitCard orders={orders} prods={prods} shops={shops} />
      <AgingCard shops={shops} orders={orders} pays={pays} />
      <h2 className="pt-2 font-bold text-accent">বিশ্লেষণ</h2>
      <AnalyticsCard orders={orders} prods={prods} shops={shops} />
      <Bars title="সবচেয়ে বেশি বাকি (৳)" data={topDue} />
      <Bars title="এলাকা অনুযায়ী দোকান" data={byArea} />
      <Bars title="জেলা অনুযায়ী দোকান" data={byDist} />
      <Bars title="প্রতিযোগী ব্র্যান্ড (কতবার দেখা গেছে)" data={compCount} />
      <Bars title="গত ৭ দিনের ভিজিট" data={visits} />
      <Bars title="ক্যাটাগরি অনুযায়ী পণ্য" data={Object.entries(cats).sort((a, b) => b[1] - a[1])} />
      {(prods.some((x) => x.stock != null && x.stock <= 10) || stale.length > 0) && <h2 className="pt-2 font-bold text-accent">সতর্কতা</h2>}
      {prods.some((x) => x.stock != null && x.stock <= 10) && <div className="rounded-2xl border border-line bg-danger-soft p-4"><h3 className="font-bold text-danger"><Icon name="package" /> স্টক কম ({prods.filter((x) => x.stock != null && x.stock <= 10).length}টি)</h3><ul className="mt-2 list-disc pl-5 text-sm">{prods.filter((x) => x.stock != null && x.stock <= 10).slice(0, 10).map((x) => <li key={x.id}>{x.name}: {x.stock}</li>)}</ul></div>}
      <div className="rounded-2xl border border-line bg-warn-soft p-4">
        <h3 className="font-bold text-warn">ভিজিট বকেয়া (গ্রেড অনুযায়ী): {stale.length}টি</h3>
        <ul className="mt-2 list-disc pl-5 text-sm">{stale.slice(0, 8).map((x) => <li key={x.id}>{x.name}</li>)}</ul>
      </div>
      <h2 className="pt-2 font-bold text-accent">রিপোর্ট ডাউনলোড</h2>
      <button className={btn + ' w-full'} onClick={pdf}><Icon name="printer" /> মাসিক রিপোর্ট PDF</button>
      <button className={btn + ' w-full'} onClick={xlsxReport}><Icon name="download" /> মাসিক রিপোর্ট Excel (.xlsx)</button>
      {admin && <button className={btn + ' w-full'} onClick={xlsxProducts}><Icon name="download" /> পণ্যের তালিকা Excel (.xlsx)</button>}
    </div>
  );
}

