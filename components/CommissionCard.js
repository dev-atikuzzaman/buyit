'use client';
import { Icon } from './ui/Icon';
import { r2 } from '../lib/format';

export function CommissionCard({ users, orders, targets, expenses = [], me, admin }) {
  const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
  const nm = (id) => { const u = users.find((x) => x.id === id); return u ? (u.name || u.email) : 'অজানা'; };
  const rows = (admin ? users : users.filter((u) => u.id === me)).map((u) => {
    const sales = orders.filter((o) => o.user_id === u.id && o.ordered_on.startsWith(m)).reduce((a, o) => a + Number(o.total), 0);
    const t = targets.find((x) => x.user_id === u.id) || {};
    const hit = t.sales && sales >= Number(t.sales);
    const commission = r2(sales * (Number(t.commission_rate) || 0) / 100 + (hit ? Number(t.bonus) || 0 : 0));
    const expense = r2(expenses.filter((x) => x.user_id === u.id && x.spent_on.startsWith(m)).reduce((a, x) => a + Number(x.amount), 0));
    return { id: u.id, name: nm(u.id), sales, rate: Number(t.commission_rate) || 0, bonus: hit ? Number(t.bonus) || 0 : 0, commission, expense, net: r2(commission - expense), hasRate: t.commission_rate != null };
  }).filter((r) => r.hasRate || r.sales > 0 || r.expense > 0).sort((a, b) => b.net - a.net);
  const totalPayable = r2(rows.reduce((a, r) => a + r.commission, 0)), totalExpense = r2(rows.reduce((a, r) => a + r.expense, 0));
  if (!rows.length) return null;
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <div className="flex items-center justify-between"><h3 className="font-bold text-accent"><Icon name="money" /> কমিশন ও খরচ — {m}</h3>{admin && <span className="text-right text-xs text-sub">কমিশন ৳{totalPayable}<br />খরচ ৳{totalExpense}</span>}</div>
      <div className="mt-2 space-y-2">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-xl bg-alt p-3 text-sm">
            <span className="min-w-0 truncate pr-2">{r.name}<span className="block text-xs text-sub">বিক্রি ৳{r.sales} · কমিশন ৳{r.commission}{r.expense ? ` · খরচ ৳${r.expense}` : ''}</span></span>
            <b className={`shrink-0 ${r.net < 0 ? 'text-danger' : 'text-accent'}`}>নিট ৳{r.net}</b>
          </div>
        ))}
      </div>
      {!admin && <p className="mt-2 text-xs text-sub">কমিশনের হার ও বোনাস মালিক/অ্যাডমিন সেট করেন ("আমি" ট্যাবে — এখনো সেট না থাকলে ০ দেখাবে)। নিট = কমিশন − খরচ।</p>}
    </div>
  );
}

