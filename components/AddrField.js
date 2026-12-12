'use client';
import { DIV, DIS, UPA } from '../lib/bd';
import { inp } from '../lib/ui';

export function AddrField({ v, setV, shops }) {
  const dv = DIV.find((x) => x[1] === v.division), ds = DIS.find((x) => x[2] === v.district && x[1] === dv?.[0]);
  const sug = [...new Set(shops.filter((x) => x.village && x.upazila === v.upazila && x.district === v.district).map((x) => x.village))];
  const set = (o) => setV({ ...v, ...o });
  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <p className="text-xs text-sub">ঠিকানা: বিভাগ → জেলা → উপজেলা → গ্রাম</p>
      <select className={inp} value={v.division || ''} onChange={(e) => set({ division: e.target.value, district: '', upazila: '', village: '' })}>
        <option value="">বিভাগ বেছে নিন</option>{DIV.map((x) => <option key={x[0]} value={x[1]}>{x[1]}</option>)}
      </select>
      <select className={inp} disabled={!dv} value={v.district || ''} onChange={(e) => set({ district: e.target.value, upazila: '', village: '' })}>
        <option value="">জেলা বেছে নিন</option>{DIS.filter((x) => x[1] === dv?.[0]).map((x) => <option key={x[0]} value={x[2]}>{x[2]}</option>)}
      </select>
      <select className={inp} disabled={!ds} value={v.upazila || ''} onChange={(e) => set({ upazila: e.target.value, village: '' })}>
        <option value="">উপজেলা বেছে নিন</option>{UPA.filter((x) => x[1] === ds?.[0]).map((x) => <option key={x[0]} value={x[2]}>{x[2]}</option>)}
      </select>
      <input className={inp} list="vil" placeholder="গ্রাম / মহল্লা / বাজার" value={v.village || ''} onChange={(e) => set({ village: e.target.value })} />
      <datalist id="vil">{sug.map((x) => <option key={x} value={x} />)}</datalist>
    </div>
  );
}

