-- সিকোয়েন্সিয়াল ইনভয়েস নম্বর। update-v16.sql এর পরে চালান।
-- orders টেবিলে প্রতিটা অর্ডারের জন্য একটা ক্রমিক নম্বর (invoice_no) যোগ করা হলো।
-- পুরনো সব অর্ডারকেও একটা করে নম্বর দেওয়া হবে (তৈরি হওয়ার ক্রম অনুযায়ী),
-- আর এরপর থেকে নতুন প্রতিটা অর্ডার insert হওয়ার সাথে সাথে পরের নম্বরটা নিজে থেকেই বসে যাবে —
-- app/page.js থেকে আলাদা করে কিছু পাঠাতে হবে না।

create sequence if not exists orders_invoice_seq;
alter table orders add column if not exists invoice_no bigint default nextval('orders_invoice_seq') not null;
