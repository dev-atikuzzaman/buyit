-- পরবর্তী ভিজিট + স্টাফের এলাকা ভাগ। update-v4.sql এর পরে চালান।
alter table visits add column if not exists next_visit date;

create table if not exists staff_areas(
  user_id uuid references auth.users(id) on delete cascade,
  area_id uuid references areas(id) on delete cascade,
  primary key (user_id, area_id));
alter table staff_areas enable row level security;
create policy "sa read" on staff_areas for select to authenticated using (user_id = auth.uid() or is_admin());
create policy "sa admin" on staff_areas for all to authenticated using (is_admin()) with check (is_admin());

-- স্টাফ: নিজের যোগ করা দোকান + বরাদ্দ এলাকার দোকান (কোনো এলাকা বরাদ্দ না থাকলে সব)
drop policy if exists "shops read" on shops;
create policy "shops read" on shops for select to authenticated using (
  is_admin() or created_by = auth.uid()
  or not exists (select 1 from staff_areas where user_id = auth.uid())
  or area_id in (select area_id from staff_areas where user_id = auth.uid()));

drop policy if exists "visits read" on visits;
create policy "visits read" on visits for select to authenticated using (exists (select 1 from shops s where s.id = visits.shop_id));
