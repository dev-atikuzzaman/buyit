-- বিভাগ/জেলা/উপজেলা/গ্রাম ঠিকানা। update-v8.sql এর পরে চালান।
alter table shops add column if not exists division text, add column if not exists district text,
  add column if not exists upazila text, add column if not exists village text;

-- দোকান মার্জে নতুন কলামও যুক্ত
create or replace function merge_shops(p_keep uuid, p_drop uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'শুধু অ্যাডমিন দোকান এক করতে পারবে'; end if;
  if p_keep = p_drop then raise exception 'একই দোকান'; end if;
  update visits   set shop_id = p_keep where shop_id = p_drop;
  update orders   set shop_id = p_keep where shop_id = p_drop;
  update payments set shop_id = p_keep where shop_id = p_drop;
  update shops k set
    owner = coalesce(k.owner, d.owner), phone = coalesce(k.phone, d.phone), address = coalesce(k.address, d.address),
    division = coalesce(k.division, d.division), district = coalesce(k.district, d.district),
    upazila = coalesce(k.upazila, d.upazila), village = coalesce(k.village, d.village),
    area_id = coalesce(k.area_id, d.area_id), lat = coalesce(k.lat, d.lat), lng = coalesce(k.lng, d.lng),
    last_visit = greatest(k.last_visit, d.last_visit), visit_note = coalesce(k.visit_note, d.visit_note)
  from shops d where k.id = p_keep and d.id = p_drop;
  delete from shops where id = p_drop;
end $$;
