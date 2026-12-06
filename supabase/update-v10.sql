-- গ্রেড, স্টক, ডিসকাউন্ট, প্রতিযোগীর তথ্য, অ্যাক্টিভিটি লগ। update-v9.sql এর পরে চালান।
alter table shops add column if not exists grade text check (grade in ('A','B','C'));
alter table products add column if not exists stock integer;
alter table orders add column if not exists discount numeric not null default 0;

create table if not exists competitors(
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id),
  brand text not null, product text, price numeric, note text,
  seen_on date not null default current_date, created_at timestamptz default now());
alter table competitors enable row level security;
create policy "comp read" on competitors for select to authenticated using (exists (select 1 from shops s where s.id = competitors.shop_id));
create policy "comp add" on competitors for insert to authenticated with check (user_id = auth.uid());
create policy "comp del" on competitors for delete to authenticated using (user_id = auth.uid() or is_admin());

-- অর্ডার দিলে স্টক কমে, অর্ডার মুছলে ফেরত আসে
create or replace function orders_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  if TG_OP = 'INSERT' then
    for it in select jsonb_array_elements(new.items) loop
      if it ? 'pid' then update products set stock = stock - (it->>'qty')::int where id = (it->>'pid')::uuid and stock is not null; end if;
    end loop;
  else
    for it in select jsonb_array_elements(old.items) loop
      if it ? 'pid' then update products set stock = stock + (it->>'qty')::int where id = (it->>'pid')::uuid and stock is not null; end if;
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists orders_stock_t on orders;
create trigger orders_stock_t after insert or delete on orders for each row execute function orders_stock();

-- অ্যাক্টিভিটি লগ (শুধু অ্যাডমিন দেখবে)
create table if not exists activity_log(
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid(), action text, entity text, entity_id uuid, label text,
  created_at timestamptz default now());
alter table activity_log enable row level security;
create policy "log admin read" on activity_log for select to authenticated using (is_admin());

create or replace function log_change() returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb; lbl text;
begin
  if TG_OP = 'DELETE' then j := to_jsonb(old); else j := to_jsonb(new); end if;
  if TG_OP = 'UPDATE' then
    if TG_TABLE_NAME = 'products' and (to_jsonb(new) - 'stock') = (to_jsonb(old) - 'stock') then return null; end if;
    if TG_TABLE_NAME = 'shops' and (to_jsonb(new) - 'last_visit') = (to_jsonb(old) - 'last_visit') then return null; end if;
  end if;
  lbl := case TG_TABLE_NAME when 'orders' then '৳' || (j->>'total') when 'payments' then '৳' || (j->>'amount')
         when 'visits' then j->>'visited_on' when 'competitors' then j->>'brand' else j->>'name' end;
  insert into activity_log(user_id, action, entity, entity_id, label) values (auth.uid(), TG_OP, TG_TABLE_NAME, (j->>'id')::uuid, lbl);
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['shops','products','areas','orders','payments','visits','competitors'] loop
    execute format('drop trigger if exists log_%1$s on %1$s', t);
    execute format('create trigger log_%1$s after insert or update or delete on %1$s for each row execute function log_change()', t);
  end loop;
end $$;

-- দোকান মার্জে গ্রেডও যুক্ত
create or replace function merge_shops(p_keep uuid, p_drop uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'শুধু অ্যাডমিন দোকান এক করতে পারবে'; end if;
  if p_keep = p_drop then raise exception 'একই দোকান'; end if;
  update visits set shop_id = p_keep where shop_id = p_drop;
  update orders set shop_id = p_keep where shop_id = p_drop;
  update payments set shop_id = p_keep where shop_id = p_drop;
  update competitors set shop_id = p_keep where shop_id = p_drop;
  update shops k set
    owner = coalesce(k.owner, d.owner), phone = coalesce(k.phone, d.phone), address = coalesce(k.address, d.address),
    division = coalesce(k.division, d.division), district = coalesce(k.district, d.district),
    upazila = coalesce(k.upazila, d.upazila), village = coalesce(k.village, d.village), grade = coalesce(k.grade, d.grade),
    area_id = coalesce(k.area_id, d.area_id), lat = coalesce(k.lat, d.lat), lng = coalesce(k.lng, d.lng),
    last_visit = greatest(k.last_visit, d.last_visit), visit_note = coalesce(k.visit_note, d.visit_note)
  from shops d where k.id = p_keep and d.id = p_drop;
  delete from shops where id = p_drop;
end $$;
