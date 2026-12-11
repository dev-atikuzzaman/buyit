-- হোয়াইট-লেবেল ব্র্যান্ডিং (নিজস্ব নাম/লোগো)। update-v18.sql এর পরে চালান।
-- একটামাত্র সেটিংস-সারি (id=1), সবাই পড়তে পারবে, শুধু is_admin() বদলাতে পারবে।

create table if not exists settings(
  id int primary key default 1 check (id = 1),
  brand_name text,
  brand_logo_url text,
  updated_at timestamptz default now());
insert into settings(id) values (1) on conflict (id) do nothing;
alter table settings enable row level security;
create policy "settings read" on settings for select to authenticated using (true);
create policy "settings admin" on settings for all to authenticated using (is_admin()) with check (is_admin());
