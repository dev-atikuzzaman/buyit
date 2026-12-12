'use client';
import { Icon } from './ui/Icon';
import { ThemeSwitcher } from './ThemeSwitcher';

export function AuthShell({ sub, children }) {
  return (
    <main className="relative grid min-h-screen place-items-center bg-navy-grad p-4">
      <div className="fixed right-4 top-4 z-10"><ThemeSwitcher /></div>
      <div className="w-full max-w-[420px] overflow-hidden rounded-[22px] bg-surface shadow-[0_24px_80px_rgba(0,0,0,.4)]">
        <div className="bg-navy-grad px-6 pb-6 pt-7 text-center text-white">
          <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-2xl bg-gold-grad text-3xl shadow-[0_4px_16px_rgba(244,163,0,.4)]"><Icon name="store" className="text-navy" /></div>
          <h2 className="text-xl font-bold">ফিল্ড মার্কেটিং</h2>
          <p className="mt-1 text-xs text-white/60">{sub}</p>
        </div>
        {children}
      </div>
    </main>
  );
}

