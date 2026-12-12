'use client';
import { AppSkeleton } from '../components/ui/Skeleton';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useBengaliNumerals } from '../lib/hooks';
import { Gate } from '../components/Gate';
import { Login } from '../components/Login';
import { ResetPassword } from '../components/ResetPassword';

export default function App() {
  useBengaliNumerals();
  const [user, setUser] = useState(null), [ready, setReady] = useState(false), [recovery, setRecovery] = useState(false), [notice, setNotice] = useState('');
  useEffect(() => {
    // রিসেট লিংকের মেয়াদ শেষ হলে Supabase URL-এর hash-এ error_code দেয়
    if (/error_code=/.test(location.hash)) setNotice('পাসওয়ার্ড রিসেট লিংকের মেয়াদ শেষ বা অবৈধ। আবার "পাসওয়ার্ড ভুলে গেছেন?" থেকে নতুন লিংক নিন।');
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setReady(true); });
    navigator.storage?.persist?.();
    const { data: l } = supabase.auth.onAuthStateChange((e, s) => {
      if (e === 'PASSWORD_RECOVERY') setRecovery(true);
      if (s) setUser(s.user); else if (e === 'SIGNED_OUT') setUser(null);
    });
    return () => l.subscription.unsubscribe();
  }, []);
  if (!ready) return <AppSkeleton />;
  if (recovery && user) return <ResetPassword onDone={() => setRecovery(false)} onCancel={async () => { await supabase.auth.signOut(); setRecovery(false); }} />;
  return user ? <Gate user={user} /> : <Login notice={notice} />;
}
