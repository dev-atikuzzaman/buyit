import './globals.css';
import 'leaflet/dist/leaflet.css';
import localFont from 'next/font/local';
import { FeedbackHost } from '../components/ui/Feedback';

// Kalpurush (SIL Open Font License) — নিজের সার্ভার থেকেই লোড হয়
const f = localFont({
  src: [
    { path: './fonts/Kalpurush-Regular.woff2', weight: '400', style: 'normal' },
    { path: './fonts/Kalpurush-SemiBold.woff2', weight: '600', style: 'normal' },
    { path: './fonts/Kalpurush-Bold.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
});
export const metadata = { title: 'ফিল্ড মার্কেটিং', manifest: '/manifest.json', icons: { icon: [{ url: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }], apple: '/apple-touch-icon.png' } };
export const viewport = { themeColor: '#0D1B2A', width: 'device-width', initialScale: 1 };
export default function Root({ children }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: "try{document.documentElement.dataset.theme=localStorage.getItem('field-theme')||'classic'}catch(e){}" }} /></head>
      <body className={f.className}>{children}
        <FeedbackHost />
        <script dangerouslySetInnerHTML={{ __html: "if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'))" }} />
      </body>
    </html>
  );
}
