-- ছবি, রোল (admin/staff) ও Google লগইনের প্রোফাইল। schema.sql এর পরে চালান।
alter table products add column if not exists image_url text;

create table if not exists profiles(
  id uuid primary key references auth.users on delete cascade,
  email text, name text,
  role text not null default 'staff' check (role in ('admin','staff')),
  created_at timestamptz default now());
alter table profiles enable row level security;

create or replace function is_admin() returns boolean language sql security definer set search_path = public stable as
$$ select exists(select 1 from profiles where id = auth.uid() and role = 'admin') $$;

-- নতুন ইউজার (ইমেইল বা Google) হলেই প্রোফাইল তৈরি; প্রথম ইউজার অ্যাডমিন
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, email, name, role)
  values(new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email),
         case when (select count(*) from profiles) = 0 then 'admin' else 'staff' end)
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- আগের ইউজারদের প্রোফাইল; সবচেয়ে পুরনো ইউজার অ্যাডমিন
insert into profiles(id, email, name, role)
  select id, email, coalesce(raw_user_meta_data->>'full_name', email), 'staff' from auth.users on conflict do nothing;
update profiles set role = 'admin' where id = (select id from auth.users order by created_at limit 1);

drop policy if exists "areas add" on areas;     drop policy if exists "areas edit" on areas;
drop policy if exists "products add" on products; drop policy if exists "products del" on products; drop policy if exists "products edit" on products;
drop policy if exists "shops edit" on shops;    drop policy if exists "shops del" on shops;
create policy "profiles read" on profiles for select to authenticated using (true);
create policy "profiles admin edit" on profiles for update to authenticated using (is_admin());
create policy "areas admin" on areas for all to authenticated using (is_admin()) with check (is_admin());
create policy "products admin" on products for all to authenticated using (is_admin()) with check (is_admin());
create policy "shops edit" on shops for update to authenticated using (created_by = auth.uid() or is_admin());
create policy "shops del" on shops for delete to authenticated using (created_by = auth.uid() or is_admin());

insert into storage.buckets(id, name, public) values ('product-images', 'product-images', true) on conflict do nothing;
create policy "img read" on storage.objects for select using (bucket_id = 'product-images');
create policy "img admin upload" on storage.objects for insert to authenticated with check (bucket_id = 'product-images' and is_admin());
