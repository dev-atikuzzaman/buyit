export const nKey = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
export const pKey = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : ''; };
export const dupOf = (r, list) => list.find((x) => (pKey(r.phone) && pKey(x.phone) === pKey(r.phone)) || (nKey(r.name) && nKey(x.name) === nKey(r.name) && (x.area_id || '') === (r.area_id || '')));
export function dupGroups(list) {
  const par = list.map((_, i) => i), f = (i) => (par[i] === i ? i : (par[i] = f(par[i]))), seen = {}, g = {};
  list.forEach((x, i) => {
    const ph = pKey(x.phone), nm = nKey(x.name), keys = [];
    if (ph) keys.push('p' + ph);
    if (nm) keys.push('n' + nm + '|' + (x.area_id || ''));
    keys.forEach((k) => { if (k in seen) par[f(i)] = f(seen[k]); else seen[k] = i; });
  });
  list.forEach((x, i) => { (g[f(i)] = g[f(i)] || []).push(x); });
  return Object.values(g).filter((a) => a.length > 1);
}
