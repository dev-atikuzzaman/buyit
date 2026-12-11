-- কমিশন/ইনসেন্টিভ ক্যালকুলেশন। update-v14.sql এর পরে চালান।
-- targets টেবিলে কমিশনের হার (%) ও টার্গেট পূরণে বোনাস (৳) যোগ করা হলো।
-- এগুলো targets টেবিলের বাকি কলামের মতোই RLS পলিসি মেনে চলবে
-- (সবাই পড়তে পারবে, শুধু is_admin() লিখতে/বদলাতে পারবে — update-v7.sql দ্রষ্টব্য)।

alter table targets add column if not exists commission_rate numeric;
alter table targets add column if not exists bonus numeric;
