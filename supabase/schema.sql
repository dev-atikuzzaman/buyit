create table areas(id uuid primary key default gen_random_uuid(), name text unique not null);
create table products(id uuid primary key default gen_random_uuid(), name text not null, brand text, category text,
  price numeric, unit text, note text, created_at timestamptz default now());
create table shops(id uuid primary key default gen_random_uuid(), name text not null, owner text, phone text, address text,
  area_id uuid references areas(id) on delete set null, visit_note text, last_visit date,
  created_by uuid default auth.uid(), created_at timestamptz default now());
alter table areas enable row level security;
alter table products enable row level security;
alter table shops enable row level security;
create policy "areas read" on areas for select to authenticated using (true);
create policy "areas add" on areas for insert to authenticated with check (true);
create policy "products read" on products for select to authenticated using (true);
create policy "products add" on products for insert to authenticated with check (true);
create policy "products del" on products for delete to authenticated using (true);
create policy "shops read" on shops for select to authenticated using (true);
create policy "shops add" on shops for insert to authenticated with check (created_by = auth.uid());
create policy "shops del" on shops for delete to authenticated using (created_by = auth.uid());
create policy "areas edit" on areas for update to authenticated using (true);
create policy "products edit" on products for update to authenticated using (true);
create policy "shops edit" on shops for update to authenticated using (created_by = auth.uid());
