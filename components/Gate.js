'use client';
import { useEffect, useState } from 'react';
import { LockScreen } from './LockScreen';
import { Main } from './Main';

export function Gate({ user }) {
  const key = `flk_${user.id}`;
  const [locked, setLocked] = useState(() => { try { return !!localStorage.getItem(key); } catch { return false; } });
  useEffect(() => {
    const onVis = () => { if (!document.hidden) { try { if (localStorage.getItem(key)) setLocked(true); } catch {} } };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [key]);
  if (locked) return <LockScreen lockKey={key} onUnlock={() => setLocked(false)} />;
  return <Main user={user} />;
}

