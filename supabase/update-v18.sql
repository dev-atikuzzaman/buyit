-- এক্সপেন্স ট্র্যাকিং (যাতায়াত/জ্বালানি খরচ)। update-v17.sql এর পরে চালান।

create table if not exists expenses(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  spent_on date not null default current_date,
  category text not null default 'অন্যান্য',
  amount numeric not null,
  note text,
  created_at timestamptz default now());
create index if not exists expenses_user_idx on expenses(user_id);
create index if not exists expenses_day_idx on expenses(spent_on);
alter table expenses enable row level security;
create policy "expenses read" on expenses for select to authenticated using (true);
create policy "expenses add" on expenses for insert to authenticated with check (user_id = auth.uid());
create policy "expenses del" on expenses for delete to authenticated using (user_id = auth.uid() or is_admin());
