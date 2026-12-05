import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';
export const dynamic = 'force-dynamic';

export async function GET(req) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return new Response('unauthorized', { status: 401 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT, process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
  const today = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10); // বাংলাদেশের তারিখ (UTC+6)
  const [{ data: vs }, { data: subs }, { data: prof }] = await Promise.all([
    db.from('visits').select('shop_id,user_id,next_visit').order('visited_on', { ascending: false }).limit(5000),
    db.from('push_subs').select('*'),
    db.from('profiles').select('id,role'),
  ]);
  const seen = new Set(), count = {}; let total = 0;
  (vs || []).forEach((v) => {
    if (seen.has(v.shop_id)) return; seen.add(v.shop_id);
    if (v.next_visit && v.next_visit <= today) { count[v.user_id] = (count[v.user_id] || 0) + 1; total++; }
  });
  const admins = new Set((prof || []).filter((x) => x.role === 'admin').map((x) => x.id));
  let sent = 0;
  for (const sb of subs || []) {
    const n = admins.has(sb.user_id) ? total : count[sb.user_id];
    if (!n) continue;
    try { await webpush.sendNotification(sb.sub, JSON.stringify({ title: 'ভিজিটের রিমাইন্ডার', body: `${n}টি দোকানে আজ বা বকেয়া ভিজিট আছে` })); sent++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subs').delete().eq('id', sb.id); }
  }
  return Response.json({ sent });
}
