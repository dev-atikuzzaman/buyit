# ফিল্ড মার্কেটিং PWA (Next.js + Tailwind + Supabase)

## ১. Supabase
1. supabase.com এ নতুন প্রজেক্ট খুলুন।
2. SQL Editor এ `supabase/schema.sql` পেস্ট করে Run করুন।
3. Project Settings → API থেকে **Project URL** ও **anon public key** কপি করুন।
4. Authentication → Providers → Email এ "Confirm email" বন্ধ রাখলে সাইন-আপের পরপরই লগইন করা যাবে।

## ২. GitHub
এই ফোল্ডার GitHub এ push করুন (`.env` push হবে না)।

## ৩. Vercel
1. Vercel এ **Add New → Project** → GitHub রিপো Import করুন।
2. **Environment Variables** এ দিন: `NEXT_PUBLIC_SUPABASE_URL` ও `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Deploy চাপুন। মোবাইলে ব্রাউজার মেনু থেকে "Add to Home screen"।

## লোকাল টেস্ট
`cp .env.example .env.local` → মান বসান → `npm install && npm run dev`

## আপডেট (এডিট, অফলাইন, রিপোর্ট)
যদি আগেই `schema.sql` চালিয়ে থাকেন, Supabase SQL Editor-এ শুধু `supabase/update-v2.sql` চালান।

## রোল, ছবি ও Google লগইন
1. Supabase SQL Editor-এ `supabase/update-v3.sql` চালান (প্রথম/সবচেয়ে পুরনো ইউজার অ্যাডমিন হবে)।
2. Google Cloud Console → OAuth client (Web) তৈরি করে Authorized redirect URI দিন: `https://<PROJECT-REF>.supabase.co/auth/v1/callback`
3. Supabase → Authentication → Providers → Google চালু করে Client ID ও Secret বসান।
4. Supabase → Authentication → URL Configuration: Site URL = আপনার Vercel লিংক; Redirect URLs-এ `https://আপনার-অ্যাপ.vercel.app/**` যোগ করুন।

## ভিজিট লগ
Supabase SQL Editor-এ `supabase/update-v4.sql` চালান (শেষের backfill অংশ শুধু একবার)।

## পরবর্তী ভিজিট ও এলাকা ভাগ
Supabase SQL Editor-এ `supabase/update-v5.sql` চালান।

## পুশ নোটিফিকেশন ও GPS
1. Supabase SQL Editor-এ `supabase/update-v6.sql` চালান।
2. কম্পিউটারে `npx web-push generate-vapid-keys` চালিয়ে Public ও Private key নিন।
3. Vercel → Environment Variables:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = Public key
   - `VAPID_PRIVATE_KEY` = Private key
   - `VAPID_SUBJECT` = `mailto:আপনার-ইমেইল`
   - `SUPABASE_SERVICE_ROLE_KEY` = Supabase → Settings → API → service_role (গোপন, কাউকে দেবেন না)
   - `CRON_SECRET` = যেকোনো লম্বা র‍্যান্ডম লেখা
4. Redeploy করুন। প্রতিদিন সকাল ৮:৩০ (বাংলাদেশ) এ Vercel Cron রিমাইন্ডার পাঠাবে (`vercel.json`)।
5. অ্যাপের হোমে "🔔 রিমাইন্ডার চালু করুন" চাপুন (প্রতিটি ফোনে একবার)।

## অর্ডার, চেক-ইন, টার্গেট
Supabase SQL Editor-এ `supabase/update-v7.sql` চালান।

## ডুপ্লিকেট ও মার্জ
Supabase SQL Editor-এ `supabase/update-v8.sql` চালান।

## থিম, Kalpurush ফন্ট, ঠিকানা ও ম্যাপ সার্চ
Supabase SQL Editor-এ `supabase/update-v9.sql` চালান। থিম বদলাতে হেডারের ইমোজি বাটন চাপুন।

## গ্রেড, স্টক, প্রতিযোগী, লগ
Supabase SQL Editor-এ `supabase/update-v10.sql` চালান।

## স্বাধীন অ্যাকাউন্ট
Supabase SQL Editor-এ `supabase/update-v11.sql` চালান (আগে ব্যাকআপ নিন)।

## বারকোড
Supabase SQL Editor-এ `supabase/update-v12.sql` চালান।

## লেজার PDF, বাকি আদায়ের তারিখ, বিকাশ/নগদ নম্বর, লাভ-ক্ষতি
Supabase SQL Editor-এ `supabase/update-v13.sql` চালান।
- **ক্রয়মূল্য:** পণ্য এডিটে "ক্রয়মূল্য" দিন। নতুন অর্ডারে ক্রয়মূল্য অর্ডারের সঙ্গে জমা হয়, তাই পরে দাম বদলালেও পুরনো অর্ডারের লাভ ঠিক থাকে। আগের অর্ডারে ক্রয়মূল্য জমা নেই, সেগুলোতে পণ্যের বর্তমান ক্রয়মূল্য ধরা হয়।
- **আদায়ের তারিখ:** দোকানের পাতায় "+ তারিখ" চাপুন। ওই দিন (এবং পার হলে) হোমে দেখাবে ও পুশ নোটিফিকেশন যাবে, যদি দোকানের বাকি থাকে। নতুন কোনো Environment Variable লাগবে না।
- **বিকাশ/নগদ:** "আমি" ট্যাবে নম্বর সেভ করুন। দোকানের পাতায় "বাকির অনুরোধ" (WhatsApp/SMS) ও লেজারে নম্বর যাবে।
- **লেজার PDF:** দোকানের পাতায় "📄 লেজার PDF" চাপলে প্রিন্ট ডায়ালগ খুলবে, "Save as PDF" বেছে নিন।

## route.js বাগ ফিক্স
আগে "admin" ইউজারের ভিজিট রিমাইন্ডারে ভুলবশত সব ইউজারের মোট বকেয়া ভিজিট যোগ হয়ে যাচ্ছিল (update-v11-এর পর যেহেতু প্রত্যেকের ডেটা আলাদা, এটা ছিল একটা পুরনো বাগ)। এখন প্রত্যেকে শুধু নিজের বকেয়া ভিজিট ও আদায়ের রিমাইন্ডার পাবে।

## অ্যাপ লক, ব্যাকআপ রিস্টোর, Excel রিপোর্ট, দোকানের ছবি, অফলাইন ছবি, ক্যালেন্ডার, বাংলা সংখ্যা
Supabase SQL Editor-এ `supabase/update-v14.sql` চালান (এটিই শুধু SQL লাগে — বাকিগুলো শুধু অ্যাপ আপডেট করলেই চলবে)।

- **অ্যাপ লক:** "আমি" ট্যাবে PIN সেট করুন। ফোনে ফিঙ্গারপ্রিন্ট/ফেস আনলক থাকলে "ফিঙ্গারপ্রিন্ট/ফেস যোগ করুন" বাটন আসবে। অ্যাপ খোলার সময় বা একবার সরিয়ে রেখে ফিরলে লক স্ক্রিন আসবে। এটি শুধু এই ফোনে, স্থানীয়ভাবে কাজ করে (ফোন পরিবর্তন করলে আবার সেট করতে হবে) — অ্যাকাউন্টের পাসওয়ার্ডের বিকল্প নয়, বাড়তি সুরক্ষা।
- **ব্যাকআপ থেকে ফেরত আনা:** "আমি" ট্যাবে "📤 ব্যাকআপ থেকে ফেরত আনুন" চাপুন, আগে নামানো .json ফাইল দিন। এটি ডেটা যোগ করে, মুছে না; একই ফাইল দুইবার চালালেও ডুপ্লিকেট হবে না।
- **Excel (.xlsx) রিপোর্ট:** রিপোর্ট ট্যাবে এখন CSV-র বদলে "⬇️ মাসিক রিপোর্ট Excel (.xlsx)" (সারাংশ, দোকান, বাকি তালিকা — তিনটি শিট) ও "⬇️ পণ্যের তালিকা Excel (.xlsx)" (ক্রয়মূল্য ও লাভ/একক সহ) বাটন আছে।
- **দোকানের সাইনবোর্ডের ছবি:** দোকান এডিটে ছবি দিন। দোকানের তালিকায় ছোট ছবি ও বিস্তারিত পাতায় বড় ছবি দেখাবে, চেনার সুবিধার জন্য।
- **অফলাইন ছবি ও ভিজিট:** ইন্টারনেট না থাকলেও ছবিসহ ভিজিট (বা দোকান/পণ্যের ছবি) জমা দেওয়া যাবে — ছবি ফোনেই (IndexedDB) জমা থাকে, সংযোগ ফিরলে নিজে থেকেই আপলোড ও সেভ হয়ে যায়। শুধু নতুন যোগ করা যাবে; অফলাইনে এডিট করতে ইন্টারনেট লাগবে (আগের মতোই)।
- **ক্যালেন্ডার ভিউ:** হোম স্ক্রিনে "📅 ক্যালেন্ডার" বাটন — মাসের ভিজিট (🟢), আদায় (🟡) ও আদায়ের তারিখ (🔴) একসাথে দেখা যাবে, তারিখে চাপলে বিস্তারিত ও দোকানে যাওয়ার শর্টকাট।
- **বাংলা সংখ্যা:** অ্যাপের ভেতরের সব জায়গায় (টাকার অঙ্ক, তারিখ, গণনা ইত্যাদি) এখন বাংলা সংখ্যা (১২৩) দেখাবে। ইনপুট বক্সে টাইপ করার সময় এখনো সাধারণ সংখ্যা (123) ব্যবহার হবে — এতে ফোনের সংখ্যার কিবোর্ড ঠিকমতো কাজ করে। অর্ডার স্লিপ, লেজার PDF ও WhatsApp/SMS বার্তাতেও এখন বাংলা সংখ্যা যাবে। Excel/CSV ফাইলে সংখ্যা সাধারণ (123) থাকবে, যাতে Excel-এ যোগ-বিয়োগ/সর্ট ঠিকমতো কাজ করে।
