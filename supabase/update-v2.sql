-- আগে schema.sql চালিয়ে থাকলে শুধু এটি চালান (এডিটের অনুমতি)
create policy "areas edit" on areas for update to authenticated using (true);
create policy "products edit" on products for update to authenticated using (true);
create policy "shops edit" on shops for update to authenticated using (created_by = auth.uid());
