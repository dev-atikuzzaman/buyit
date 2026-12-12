'use client';
// লোডিং স্কেলিটন — "লোড হচ্ছে…" টেক্সটের বদলে আসল কার্ডের আকারে প্লেসহোল্ডার।
// আকার আসল কম্পোনেন্ট (Shop, পণ্য কার্ড, হোমের গণনা) থেকে মেলানো, যাতে ডেটা এলে লেআউট না লাফায়।
export const Skeleton = ({ className = '', style }) => <div className={`sk ${className}`} style={style} aria-hidden="true" />;

// স্ক্রিন-রিডারের জন্য "লোড হচ্ছে" ঘোষণা; দেখা যায় শুধু স্কেলিটন
// bare = অন্য Region-এর ভেতরে থাকলে আলাদা ঘোষণা দেয় না
function Region({ children, className = '', bare }) {
  if (bare) return <div className={className}>{children}</div>;
  return <div role="status" aria-busy="true" className={className}><span className="sr-only">লোড হচ্ছে…</span>{children}</div>;
}

export function ShopCardSkeleton() {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm" aria-hidden="true">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-4 w-2/5" /><Skeleton className="h-3 w-1/4" /><Skeleton className="h-3 w-3/5" /></div>
        <Skeleton className="h-6 w-16 !rounded-full" />
      </div>
      <div className="mt-3 flex gap-2"><Skeleton className="h-8 w-16" /><Skeleton className="h-8 w-20" /><Skeleton className="h-8 w-16" /></div>
    </div>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="space-y-2 rounded-2xl border-l-4 border-line bg-surface p-4 shadow-sm" aria-hidden="true">
      <div className="flex items-start justify-between gap-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-12" /></div>
      <Skeleton className="h-3 w-2/3" /><Skeleton className="h-3 w-1/3" />
    </div>
  );
}

export function StatTilesSkeleton({ bare }) {
  return (
    <Region bare={bare} className="grid grid-cols-3 gap-3">
      {[0, 1, 2].map((i) => <div key={i} className="rounded-2xl border border-line bg-surface p-4" aria-hidden="true"><Skeleton className="mx-auto h-8 w-10" /><Skeleton className="mx-auto mt-2 h-3 w-12" /></div>)}
    </Region>
  );
}

export function ChipsSkeleton({ bare }) {
  return <Region bare={bare} className="flex gap-2">{[16, 20, 14].map((w, i) => <Skeleton key={i} className="h-7 !rounded-full" style={{ width: w * 4 }} />)}</Region>;
}

export function ListSkeleton({ count = 3, Card = ShopCardSkeleton, className = 'space-y-3', bare }) {
  return <Region bare={bare} className={className}>{Array.from({ length: count }, (_, i) => <Card key={i} />)}</Region>;
}

// অ্যাক্টিভিটি লগের মতো সারি-ভিত্তিক তালিকা
export function RowsSkeleton({ count = 4 }) {
  return (
    <Region className="space-y-2">
      {Array.from({ length: count }, (_, i) => <div key={i} className="space-y-2 rounded-xl border border-line bg-alt p-3" aria-hidden="true"><Skeleton className="h-3.5 w-4/5" /><Skeleton className="h-3 w-1/3" /></div>)}
    </Region>
  );
}

// অ্যাপ খোলার সময় (সেশন যাচাই) পুরো পেজের কাঠামো: হেডার + কনটেন্ট + নিচের নেভ
export function AppSkeleton() {
  return (
    <Region className="mx-auto min-h-screen max-w-3xl pb-24">
      <header className="rounded-b-3xl bg-navy-grad p-4" aria-hidden="true">
        <div className="flex items-center gap-3"><div className="sk-dark h-12 w-12 rounded-xl" /><div className="space-y-2"><div className="sk-dark h-4 w-36 rounded-md" /><div className="sk-dark h-3 w-48 rounded-md" /></div></div>
      </header>
      <main className="space-y-3 p-4">
        <StatTilesSkeleton bare /><ChipsSkeleton bare /><ListSkeleton bare count={3} />
      </main>
      <nav className="fixed inset-x-0 bottom-0 mx-auto flex max-w-3xl justify-around gap-1 rounded-t-3xl border-t border-line bg-surface p-2" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className="flex flex-1 flex-col items-center gap-1.5 py-2.5"><Skeleton className="h-6 w-6 !rounded-md" /><Skeleton className="h-2.5 w-10" /></div>)}
      </nav>
    </Region>
  );
}
