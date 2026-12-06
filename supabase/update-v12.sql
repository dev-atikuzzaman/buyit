-- পণ্যের বারকোড/QR। update-v11.sql এর পরে চালান।
alter table products add column if not exists barcode text;
create index if not exists products_barcode on products(user_id, barcode);
