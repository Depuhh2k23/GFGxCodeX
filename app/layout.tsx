import type { Metadata } from 'next';
import Link from 'next/link';
import './style.css';

export const metadata: Metadata = { title: 'ViralForge AI', description: 'One idea. Every platform. Endless creative possibilities.', icons: '/forge.svg' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header><Link href="/" className="brand"><span aria-hidden="true">✦</span> ViralForge AI</Link></header>
        <main>{children}</main>
      </body>
    </html>
  );
}
