import './globals.css';
import { Hind_Siliguri } from 'next/font/google';
const f = Hind_Siliguri({ subsets: ['bengali', 'latin'], weight: ['400', '500', '700'] });
export const metadata = { title: 'ফিল্ড মার্কেটিং', manifest: '/manifest.json', icons: { icon: '/icon.svg', apple: '/icon.svg' } };
export const viewport = { themeColor: '#FFFFFF', width: 'device-width', initialScale: 1 };
export default function Root({ children }) {
  return (
    <html lang="bn"><body className={f.className}>{children}
      <script dangerouslySetInnerHTML={{ __html: "if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'))" }} />
    </body></html>
  );
}
