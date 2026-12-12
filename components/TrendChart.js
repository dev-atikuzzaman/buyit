'use client';

export function TrendChart({ title, data }) {
  const w = 320, h = 140, padL = 8, padR = 8, padT = 20, padB = 20;
  const max = Math.max(1, ...data.map((d) => d[1]));
  const innerW = w - padL - padR, innerH = h - padT - padB;
  const step = data.length > 1 ? innerW / (data.length - 1) : 0;
  const pts = data.map((d, i) => [padL + i * step, padT + innerH - (d[1] / max) * innerH]);
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = pts.length ? `${path} L${pts[pts.length - 1][0].toFixed(1)},${padT + innerH} L${pts[0][0].toFixed(1)},${padT + innerH} Z` : '';
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-sm">
      <h3 className="mb-1 font-bold text-accent">{title}</h3>
      {data.some((d) => d[1] > 0) ? (
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height: 150 }}>
          <path d={area} fill="var(--accent-soft)" />
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2.5" />
          {pts.map((p, i) => (
            <g key={i}>
              <circle cx={p[0]} cy={p[1]} r="3.5" fill="var(--accent)" />
              <text x={p[0]} y={Math.max(10, p[1] - 8)} fontSize="9" textAnchor="middle" fill="var(--text-primary)">{data[i][1]}</text>
              <text x={p[0]} y={h - 4} fontSize="9" textAnchor="middle" fill="var(--text-secondary)">{data[i][0]}</text>
            </g>
          ))}
        </svg>
      ) : <p className="text-sm text-sub">এখনো পর্যাপ্ত বিক্রি নেই।</p>}
    </div>
  );
}

