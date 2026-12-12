'use client';
import { Icon } from './ui/Icon';
import { useMemo } from 'react';
import { r2 } from '../lib/format';
import { Bars } from './Bars';
import { TrendChart } from './TrendChart';

export function AnalyticsCard({ orders, prods, shops }) {
  const trend = useMemo(() => {
    const ms = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (5 - i)); return d.toLocaleDateString('en-CA').slice(0, 7); });
    return ms.map((mo) => [mo.slice(5), r2(orders.filter((o) => o.ordered_on.startsWith(mo)).reduce((a, o) => a + Number(o.total), 0))]);
  }, [orders]);
  const { topProdRev, topProdQty, topShopRev } = useMemo(() => {
    const m = new Date().toLocaleDateString('en-CA').slice(0, 7);
    const mOrders = orders.filter((o) => o.ordered_on.startsWith(m));
    const byProdRev = {}, byProdQty = {}, byShopRev = {};
    mOrders.forEach((o) => {
      byShopRev[o.shop_id] = (byShopRev[o.shop_id] || 0) + Number(o.total);
      (o.items || []).forEach((i) => { byProdRev[i.name] = (byProdRev[i.name] || 0) + Number(i.qty) * Number(i.price); byProdQty[i.name] = (byProdQty[i.name] || 0) + Number(i.qty); });
    });
    return {
      topProdRev: Object.entries(byProdRev).map(([n, v]) => [n, r2(v)]).sort((a, b) => b[1] - a[1]).slice(0, 6),
      topProdQty: Object.entries(byProdQty).sort((a, b) => b[1] - a[1]).slice(0, 6),
      topShopRev: Object.entries(byShopRev).map(([id, v]) => [shops.find((x) => x.id === id)?.name || 'অজানা', r2(v)]).sort((a, b) => b[1] - a[1]).slice(0, 6),
    };
  }, [orders, shops]);
  return (
    <>
      <TrendChart title={<><Icon name="trend" /> গত ৬ মাসের বিক্রির ট্রেন্ড (৳)</>} data={trend} />
      {topProdRev.length > 0 && <Bars title="এই মাসের টপ পণ্য (বিক্রি ৳)" data={topProdRev} />}
      {topProdQty.length > 0 && <Bars title="এই মাসের টপ পণ্য (পরিমাণ)" data={topProdQty} />}
      {topShopRev.length > 0 && <Bars title="এই মাসের টপ দোকান (বিক্রি ৳)" data={topShopRev} />}
    </>
  );
}

