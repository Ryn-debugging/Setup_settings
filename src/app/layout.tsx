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
      <body className="min-h-screen flex flex-col bg-[#07090F] text-slate-100 selection:bg-sky-500 selection:text-slate-950">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-white/[0.06] bg-[#05070C] py-12 text-xs text-slate-400">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/12 border border-sky-400/25 text-sky-400 shadow-inner">
                  <Cpu className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="font-display text-sm font-bold tracking-tight text-slate-100">
                    RakitPC<span className="text-sky-400">.id</span>
                  </span>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Platform Simulasi & Perencanaan Kustomisasi PC Indonesia — Validasi Teknis & Estimasi Performa Real-Time
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-400">
                <Link href="/" className="hover:text-sky-400 transition-colors">
                  Beranda
                </Link>
                <Link href="/builder" className="hover:text-sky-400 transition-colors">
                  Workspace Simulasi
                </Link>
                <Link href="/catalog" className="hover:text-sky-400 transition-colors">
                  Katalog Komponen
                </Link>
                <Link
                  href="/build/qhd-1440p-am5-pro"
                  prefetch={false}
                  className="hover:text-sky-400 transition-colors"
                >
                  Contoh Rakitan Publik
                </Link>
                <Link href="/admin/dashboard" className="hover:text-sky-400 transition-colors">
                  Admin Kurator
                </Link>
              </div>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
