-- ক্রেডিট লিমিট। update-v15.sql এর পরে চালান।
-- দোকানের বাকির সর্বোচ্চ সীমা (৳, ঐচ্ছিক) — এটা পার হলে নতুন অর্ডার নেওয়ার সময় সতর্ক করা হবে।

alter table shops add column if not exists credit_limit numeric;
