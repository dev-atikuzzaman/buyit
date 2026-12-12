import { addr } from './shop';

export const order = (pts, from) => { const left = [...pts], out = []; let cur = from; while (left.length) { let bi = 0; if (cur) left.forEach((x, i) => { if (km(cur, x) < km(cur, left[bi])) bi = i; }); const n = left.splice(bi, 1)[0]; out.push(n); cur = n; } return out; };
export const mapUrl = (x) => x.lat != null && x.lng != null ? `https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}` : `https://www.google.com/maps/search/${encodeURIComponent(`${x.name} ${addr(x)}`)}`;
export const km = (a, b) => { const r = (x) => (x * Math.PI) / 180, dA = r(b.lat - a.lat), dO = r(b.lng - a.lng); const h = Math.sin(dA / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dO / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
