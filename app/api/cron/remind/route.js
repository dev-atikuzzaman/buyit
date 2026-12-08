import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return new Response('unauthorized', { status: 401 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  const today = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10); // বাংলাদেশের তারিখ (UTC+6)
  const [{ data: vs }, { data: subs }, { data: prm }] = await Promise.all([
    db.from('visits').select('shop_id,user_id,next_visit').order('visited_on', { ascending: false }).limit(5000),
    db.from('push_subs').select('*'),
    db.from('promises').select('shop_id,user_id,promise_on').eq('done', false).lte('promise_on', today),
  ]);
  // update-v11 থেকে প্রত্যেক ইউজারের ডেটা সম্পূর্ণ আলাদা, তাই প্রত্যেকের নিজের বকেয়া ভিজিট/আদায় আলাদাভাবে গোনা হয়
  // (আগে এখানে "admin" হলে সবার মোট দেখানো হতো, যা অন্যদের ডেটার হিসাব ফাঁস করত — এই সংস্করণে বাদ)
  const seen = new Set(), count = {};
  (vs || []).forEach((v) => {
    if (seen.has(v.shop_id)) return; seen.add(v.shop_id);
    if (v.next_visit && v.next_visit <= today) count[v.user_id] = (count[v.user_id] || 0) + 1;
  });
  const pcount = {};
  if ((prm || []).length) {
    const ids = [...new Set(prm.map((x) => x.shop_id))];
    const [{ data: os }, { data: ys }] = await Promise.all([
      db.from('orders').select('shop_id,total,paid').in('shop_id', ids),
      db.from('payments').select('shop_id,amount').in('shop_id', ids),
    ]);
    const due = {};
    (os || []).forEach((o) => { due[o.shop_id] = (due[o.shop_id] || 0) + Number(o.total) - Number(o.paid || 0); });
    (ys || []).forEach((y) => { due[y.shop_id] = (due[y.shop_id] || 0) - Number(y.amount); });
    prm.forEach((x) => { if ((due[x.shop_id] || 0) > 0) pcount[x.user_id] = (pcount[x.user_id] || 0) + 1; });
  }
  let sent = 0;
  const push = async (sb, title, body) => {
    try { await webpush.sendNotification(sb.sub, JSON.stringify({ title, body })); sent++; return true; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subs').delete().eq('id', sb.id); return false; }
  };
  for (const sb of subs || []) {
    const n = count[sb.user_id], p = pcount[sb.user_id];
    if (n) await push(sb, 'ভিজিটের রিমাইন্ডার', `${n}টি দোকানে আজ বা বকেয়া ভিজিট আছে`);
    if (p) await push(sb, 'বাকি আদায়ের রিমাইন্ডার', `${p}টি দোকানের আদায়ের তারিখ আজ বা পার হয়ে গেছে`);
  }
  return Response.json({ sent });
}
