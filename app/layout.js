import './globals.css';
import 'leaflet/dist/leaflet.css';
import { Hind_Siliguri } from 'next/font/google';
const f = Hind_Siliguri({ subsets: ['bengali', 'latin'], weight: ['400', '500', '700'] });
export const metadata = { title: 'ফিল্ড মার্কেটিং', manifest: '/manifest.json', icons: { icon: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }], apple: '/apple-touch-icon.png' } };
export const viewport = { themeColor: '#FFFFFF', width: 'device-width', initialScale: 1 };
export default function Root({ children }) {
  return (
    <html lang="bn"><body className={f.className}>{children}
      <script dangerouslySetInnerHTML={{ __html: "if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'))" }} />
    </body></html>
  );
}
