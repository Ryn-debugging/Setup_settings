import type { Metadata } from 'next';
import {
  Geist,
  Geist_Mono,
  Space_Grotesk,
  Archivo,
  Instrument_Serif,
} from 'next/font/google';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import Link from 'next/link';
import { Cpu } from 'lucide-react';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

const archivo = Archivo({
  variable: '--font-archivo',
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
});

const instrumentSerif = Instrument_Serif({
  variable: '--font-instrument-serif',
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
});

export const metadata: Metadata = {
  title: {
    default: 'RakitPC.id — Platform Simulasi, Validasi Kompatibilitas & Perencanaan Rakit PC',
    template: '%s | RakitPC.id',
  },
  description:
    'Simulasikan rakitan PC kustom sesuai anggaran dengan validasi kompatibilitas otomatis (Socket CPU, DDR RAM, Dimensi GPU/Casing, Daya PSU), estimasi FPS game, kalkulator bottleneck 1080p/1440p/4K, rekomendasi otomatis, dan ekspor spesifikasi ke PNG/PDF.',
  keywords: [
    'rakit pc',
    'simulasi rakit pc',
    'pc builder indonesia',
    'kalkulator bottleneck',
    'estimasi fps pc',
    'cek kompatibilitas pc',
    'estimasi psu watt',
    'rakitpc.id',
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} ${spaceGrotesk.variable} ${archivo.variable} ${instrumentSerif.variable} h-full antialiased dark`}
    >
      <body className="min-h-screen flex flex-col bg-[#08090C] text-[#F2F1EE] selection:bg-[#2D81FF] selection:text-white">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-white/[0.09] bg-[#06070A] py-10 text-xs text-[#F2F1EE]/55">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center border border-white/[0.14] bg-white/[0.03] text-[#F2F1EE]">
                  <Cpu className="h-4 w-4" />
                </div>
                <div>
                  <span className="font-archivo text-sm font-bold tracking-tight text-[#F2F1EE]">
                    RAKITPC<span className="text-[#2D81FF]">.ID</span>
                  </span>
                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F2F1EE]/40 mt-0.5">
                    Hardware Simulation &amp; Validation Engine
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 font-mono text-[11px] uppercase tracking-[0.12em] text-[#F2F1EE]/55">
                <Link href="/" prefetch={false} className="hover:text-[#F2F1EE] transition-colors">
                  Beranda
                </Link>
                <Link href="/builder" prefetch={false} className="hover:text-[#F2F1EE] transition-colors">
                  Simulasi
                </Link>
                <Link href="/catalog" prefetch={false} className="hover:text-[#F2F1EE] transition-colors">
                  Katalog
                </Link>
                <Link
                  href="/build/qhd-1440p-am5-pro"
                  prefetch={false}
                  className="hover:text-[#F2F1EE] transition-colors"
                >
                  Contoh Build
                </Link>
                <Link href="/admin/dashboard" prefetch={false} className="hover:text-[#F2F1EE] transition-colors">
                  Admin
                </Link>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
