'use client';

export function Bars({ title, data }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="mb-3 font-bold text-accent">{title}</h3>
      {data.length ? data.map(([l, n]) => (
        <div key={l} className="mb-2">
          <div className="flex justify-between text-sm"><span>{l}</span><b>{n}</b></div>
          <div className="h-3 rounded-full bg-accent-soft"><div className="h-3 rounded-full bg-accent" style={{ width: `${(n / max) * 100}%` }} /></div>
        </div>
      )) : <p className="text-sm text-sub">এখনো তথ্য নেই।</p>}
    </div>
  );
}

