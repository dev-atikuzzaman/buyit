export const addr = (x) => [x.address, x.village, x.upazila, x.district, x.division].filter(Boolean).join(', ');
export const NOTE_KEYS = ['note', 'visit_note'];
export const ivl = (g) => ({ A: 7, B: 15, C: 30 }[g] || 30);
export const ago = (n) => new Date(Date.now() - n * 864e5).toLocaleDateString('en-CA');
export const overdue = (x) => !x.last_visit || x.last_visit < ago(ivl(x.grade));
export const dueOfShop = (id, orders, pays) => orders.filter((o) => o.shop_id === id).reduce((a, o) => a + Number(o.total) - Number(o.paid || 0), 0) - pays.filter((y) => y.shop_id === id).reduce((a, y) => a + Number(y.amount), 0);
// FIFO এজিং: প্রতিটা দোকানের মোট আদায় আগের অর্ডারগুলোর বাকিতে প্রথমে বসিয়ে, বাকি থাকা অংশ অর্ডারের তারিখ অনুযায়ী বয়স হিসাব করে বাকেটে ভাগ করা হয়
export function agingOf(shops, orders, pays) {
  const today = new Date(), byShop = {}, tot = { d7: 0, d15: 0, d30: 0, d30p: 0 };
  const dayAge = (d) => Math.floor((today - new Date(d)) / 864e5);
  shops.forEach((s) => {
    const os = orders.filter((o) => o.shop_id === s.id).slice().sort((a, b) => a.ordered_on.localeCompare(b.ordered_on));
    let payLeft = pays.filter((y) => y.shop_id === s.id).reduce((a, y) => a + Number(y.amount), 0);
    const b = { d7: 0, d15: 0, d30: 0, d30p: 0 };
    os.forEach((o) => {
      let bal = Number(o.total) - Number(o.paid || 0);
      if (bal <= 0) return;
      if (payLeft >= bal) { payLeft -= bal; return; }
      bal -= payLeft; payLeft = 0;
      if (bal <= 0) return;
      const age = dayAge(o.ordered_on), k = age <= 7 ? 'd7' : age <= 15 ? 'd15' : age <= 30 ? 'd30' : 'd30p';
      b[k] += bal; tot[k] += bal;
    });
    if (b.d7 + b.d15 + b.d30 + b.d30p > 0) byShop[s.id] = b;
  });
  return { tot, byShop };
}
export const costOf = (i, prods) => { if (i.cost != null && i.cost !== '') return Number(i.cost); const p = prods.find((x) => x.id === i.pid); return p && p.cost != null ? Number(p.cost) : null; };
export function orderProfit(o, prods) {
  let sub = 0, rev = 0, cost = 0, miss = 0;
  (o.items || []).forEach((i) => { const r = Number(i.qty) * Number(i.price), c = costOf(i, prods); sub += r; if (c == null) { miss++; return; } rev += r; cost += Number(i.qty) * c; });
  const disc = sub > 0 ? Number(o.discount || 0) * (rev / sub) : 0;
  return { rev, cost, disc, miss, profit: rev - cost - disc };
}
