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
