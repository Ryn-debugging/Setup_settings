'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  Sparkles,
  Wrench,
  Cpu,
  Ruler,
  Zap,
  ShieldCheck,
  Layers,
  Gauge,
  CheckCircle2,
  MousePointerClick,
} from 'lucide-react';
import { PCComponent, TargetResolution } from '@/types/pc';
import {
  PRESET_BUILD_TEMPLATES,
  PresetBuildTemplate,
  buildSelectionsFromPreset,
} from '@/data/preset-builds';
import { calculateEstimatedWattage, calculateTotalPrice } from '@/lib/compatibility';
import { calculateBottleneck } from '@/lib/bottleneck';
import { estimateGameFps } from '@/lib/fps-estimator';
import { formatIDR, formatCompactIDR } from '@/lib/format';
import { useBuilderStore } from '@/store/builder-store';
import { AutoBuildModal } from '@/components/AutoBuildModal';
import { CinematicCursor } from '@/components/CinematicCursor';
import { InteractiveTiltCard } from '@/components/InteractiveTiltCard';
import { LiveSimulatorSandbox } from '@/components/LiveSimulatorSandbox';

const ThreeExplodedScene = dynamic(
  () => import('@/components/ThreeExplodedScene').then((m) => m.ThreeExplodedScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#06070A]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-full border-2 border-[#2D81FF]/30 border-t-[#2D81FF] animate-spin" />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#74AAFF]">
            Initializing 3D WebGL Rig Engine...
          </span>
        </div>
      </div>
    ),
  }
);

interface LandingHeroClientProps {
  catalog: PCComponent[];
}

const SECTION_LINKS = [
  { id: 'hero', label: '3D RIG' },
  { id: 'simulate', label: 'SIMULATOR' },
  { id: 'builds', label: 'PRESETS' },
  { id: 'validation', label: 'SPECS' },
  { id: 'start', label: 'BUILD' },
];

const MARQUEE_ITEMS = [
  'THREE.JS WEBGL 3D RIG',
  'SOCKET AM5 / AM4 / LGA1700 / LGA1851',
  'DDR5-6000 & DDR4 DUAL CHANNEL',
  'CLEARANCE FISIK MILIMETER',
  'ESTIMASI FPS 6 GAME POPULER',
  'KALKULATOR BOTTLENECK 1080P–4K',
  'MARGIN DAYA PSU +25% SAFETY',
  'EKSPOR BUILD CARD PNG & PDF',
];

const VALIDATION_LAYERS = [
  {
    code: 'L1',
    title: 'CPU ↔ Motherboard Socket',
    metric: 'AM5 / LGA1700 / LGA1851',
    desc: 'Deteksi ketidakcocokan socket fisik dan catatan kompatibilitas chipset BIOS secara instan.',
    icon: Cpu,
  },
  {
    code: 'L2',
    title: 'Generasi RAM & Slot DIMM',
    metric: 'DDR4 vs DDR5',
    desc: 'Cek tipe memori, batas keping modul terhadap slot DIMM motherboard, serta kapasitas maksimal GB.',
    icon: Layers,
  },
  {
    code: 'L3',
    title: 'Dimensi Panjang GPU',
    metric: 'gpu_mm ≤ case_max_mm',
    desc: 'Validasi panjang fisik VGA triple-fan terhadap batas ruang internal casing dalam satuan milimeter.',
    icon: Ruler,
  },
  {
    code: 'L4',
    title: 'Tinggi Cooler & Radiator',
    metric: 'Air Tower / AIO 240–360',
    desc: 'Pastikan dual-tower air cooler tidak menyentuh kaca samping dan ukuran radiator AIO didukung casing.',
    icon: ShieldCheck,
  },
  {
    code: 'L5',
    title: 'Form Factor Sasis',
    metric: 'ATX / mATX / Mini-ITX',
    desc: 'Menghindari motherboard full-ATX yang dipasangkan pada casing Micro-ATX atau SFF Mini-ITX.',
    icon: Wrench,
  },
  {
    code: 'L6',
    title: 'Beban TDP & Headroom PSU',
    metric: '+25–30% Safety Margin',
    desc: 'Hitung total wattage seluruh sistem ditambah cadangan lonjakan daya GPU untuk stabilitas jangka panjang.',
    icon: Zap,
  },
  {
    code: 'L7',
    title: 'Rasio Bottleneck & FPS',
    metric: '1080p / 1440p / 4K',
    desc: 'Evaluasi keseimbangan indeks CPU vs GPU sekaligus proyeksi rata-rata FPS pada game kompetitif & AAA.',
    icon: Gauge,
  },
];

export function LandingHeroClient({ catalog }: LandingHeroClientProps) {
  const router = useRouter();
  const loadSelections = useBuilderStore((s) => s.loadSelections);
  const heroTrackRef = useRef<HTMLDivElement>(null);

  const [autoBuildOpen, setAutoBuildOpen] = useState(false);
  const [presetFilter, setPresetFilter] = useState<'ALL' | TargetResolution>('ALL');
  const [heroScrollProg, setHeroScrollProg] = useState(0); // 0 -> 1 inside pinned 3D hero track
  const [pageScrollPct, setPageScrollPct] = useState(0);
  const [activeSection, setActiveSection] = useState('hero');

  useEffect(() => {
    let rafId = 0;

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const y = window.scrollY;
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        setPageScrollPct(Math.min(100, Math.max(0, Math.round((y / maxScroll) * 100))));

        // Compute normalized 0->1 progress across the sticky 3D hero track
        const track = heroTrackRef.current;
        if (track) {
          const rect = track.getBoundingClientRect();
          const scrollable = Math.max(1, track.offsetHeight - window.innerHeight);
          const p = Math.min(1, Math.max(0, -rect.top / scrollable));
          setHeroScrollProg(p);
        }

        for (let i = SECTION_LINKS.length - 1; i >= 0; i--) {
          const el = document.getElementById(SECTION_LINKS[i].id);
          if (el) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= window.innerHeight * 0.45) {
              setActiveSection(SECTION_LINKS[i].id);
              break;
            }
          }
        }
      });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const handleLoadPreset = (preset: PresetBuildTemplate) => {
    const selections = buildSelectionsFromPreset(preset);
    loadSelections(selections, preset.title, preset.useCase);
    router.push('/builder');
  };

  const enrichedPresets = useMemo(() => {
    return PRESET_BUILD_TEMPLATES.map((preset) => {
      const selections = buildSelectionsFromPreset(preset);
      const totalPrice = calculateTotalPrice(selections);
      const totalWatt = calculateEstimatedWattage(selections);
      const bottleneck = calculateBottleneck(
        selections.CPU?.component,
        selections.GPU?.component,
        preset.useCase
      );
      const fpsList = estimateGameFps(
        selections.CPU?.component,
        selections.GPU?.component,
        selections.RAM?.component,
        preset.useCase
      );
      return { preset, selections, totalPrice, totalWatt, bottleneck, fpsList };
    });
  }, []);

  const visiblePresets = useMemo(() => {
    if (presetFilter === 'ALL') return enrichedPresets;
    return enrichedPresets.filter((item) => item.preset.useCase === presetFilter);
  }, [enrichedPresets, presetFilter]);

  const assemblePct = Math.round(heroScrollProg * 100);
  const heroCopyOpacity = Math.max(0.18, 1 - heroScrollProg * 0.9);
  const heroCopyShift = heroScrollProg * -28;

  return (
    <div className="relative overflow-x-clip bg-[#06070A] text-[#F2F1EE]">
      {/* Lucerra-inspired Magnetic Crosshair Cursor */}
      <CinematicCursor />

      {/* ArtCraft-inspired Fixed Vertical Drafting Scroll Ruler */}
      <aside
        aria-label="Navigasi Scroll"
        className="pointer-events-none fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 xl:flex text-[#F2F1EE]"
      >
        <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#F2F1EE]/85">
          {String(pageScrollPct).padStart(3, '0')}%
        </div>

        <div className="relative flex h-44 w-5 flex-col items-end justify-between py-1">
          {Array.from({ length: 13 }).map((_, idx) => (
            <span
              key={idx}
              className={`block h-px bg-[#F2F1EE] transition-opacity ${
                idx % 4 === 0 ? 'w-4 opacity-70' : 'w-2 opacity-25'
              }`}
            />
          ))}
          <span
            className="absolute right-0 h-0.5 w-5 bg-[#2D81FF] transition-all duration-150"
            style={{ top: `${Math.min(98, Math.max(0, pageScrollPct))}%` }}
          />
        </div>

        <nav className="pointer-events-auto flex flex-col items-end gap-1.5">
          {SECTION_LINKS.map((s) => {
            const isActive = activeSection === s.id;
            return (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`font-mono text-[10px] tracking-[0.16em] transition-all ${
                  isActive
                    ? 'font-bold text-[#2D81FF] opacity-100 -translate-x-1'
                    : 'text-[#F2F1EE]/40 hover:text-[#F2F1EE]/85'
                }`}
              >
                {s.label}
              </a>
            );
          })}
        </nav>
      </aside>

      {/* =================================================================
          BAND 1 — PINNED FULL-VIEWPORT THREE.JS 3D EXPLODED PC STAGE
          Scroll down the 220vh track to physically assemble the 3D PC!
          ================================================================= */}
      <section
        id="hero"
        ref={heroTrackRef}
        className="relative h-[220vh] bg-[#06070A] border-b border-white/[0.08]"
      >
        <div className="sticky top-14 h-[calc(100svh-3.5rem)] w-full overflow-hidden">
          {/* Background atmospheric radial spotlight */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 65% 58% at 54% 48%, rgba(45,129,255,0.16), rgba(6,7,10,0) 70%)',
            }}
          />

          {/* FULL-VIEWPORT THREE.JS WEBGL 3D ENGINE */}
          <div className="absolute inset-0">
            <ThreeExplodedScene scrollProgress={heroScrollProg} />
          </div>

          {/* Left Editorial Overlay (gently fades/lifts as you scroll to inspect assembly) */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-20 mx-auto max-w-7xl px-4 pt-7 sm:px-6 sm:pt-10 lg:px-8"
            style={{
              opacity: heroCopyOpacity,
              transform: `translate3d(0, ${heroCopyShift}px, 0)`,
              transition: 'opacity 120ms linear',
            }}
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 border border-[#2D81FF]/35 bg-[#081020]/80 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#74AAFF] backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2D81FF] animate-pulse" />
                  <span>Interactive 3D WebGL Blueprint</span>
                </div>

                <h1 className="font-archivo mt-3 text-4xl font-bold leading-[1.0] tracking-tight text-[#F2F1EE] sm:text-5xl lg:text-[62px]">
                  Rakit PC{' '}
                  <span className="font-editorial italic font-normal text-[#2D81FF] tracking-normal">
                    tanpa salah
                  </span>{' '}
                  beli.
                </h1>

                <p className="mt-3 max-w-md text-xs leading-relaxed text-[#F2F1EE]/65 sm:text-sm">
                  Putar rakitan 3D, klik pin komponen untuk inspeksi, atau{' '}
                  <strong className="text-[#F2F1EE]">scroll ke bawah</strong> untuk menyatukan
                  seluruh komponen secara otomatis ke dalam sasis.
                </p>

                <div className="pointer-events-auto mt-5 flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/builder"
                    id="hero-cta-start-builder"
                    data-cursor="BUILD"
                    className="inline-flex items-center gap-2 bg-[#F2F1EE] px-5 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#08090C] transition-all hover:bg-[#2D81FF] hover:text-white active:scale-[0.98]"
                  >
                    <Wrench className="h-3.5 w-3.5" />
                    <span>Mulai Rakit</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    id="hero-cta-auto-build"
                    data-cursor="AUTO"
                    onClick={() => setAutoBuildOpen(true)}
                    className="inline-flex items-center gap-2 border border-white/25 bg-[#06070A]/75 px-5 py-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F2F1EE] backdrop-blur-md transition-all hover:border-[#2D81FF] hover:text-[#74AAFF] cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#2D81FF]" />
                    <span>Auto-Build</span>
                  </button>
                </div>
              </div>

              {/* Right Top Live Assembly Telemetry HUD */}
              <div className="hidden md:flex flex-col items-end gap-2 border border-white/[0.12] bg-[#06080D]/80 p-3.5 backdrop-blur-xl min-w-[215px]">
                <div className="flex w-full items-center justify-between font-mono text-[10px] tracking-[0.16em]">
                  <span className="text-[#F2F1EE]/50">ASSEMBLY STATE</span>
                  <span
                    className={`font-bold ${
                      assemblePct >= 90 ? 'text-emerald-400' : 'text-[#74AAFF]'
                    }`}
                  >
                    {String(assemblePct).padStart(3, '0')}%
                  </span>
                </div>
                <div className="h-1 w-full bg-white/[0.1] overflow-hidden">
                  <div
                    className="h-full bg-[#2D81FF] transition-all duration-100"
                    style={{
                      width: `${assemblePct}%`,
                      backgroundColor: assemblePct >= 90 ? '#34d399' : '#2D81FF',
                    }}
                  />
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#F2F1EE]/45 pt-0.5">
                  <MousePointerClick className="h-3 w-3 text-[#74AAFF]" />
                  <span>Drag to Orbit • Click Pins</span>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile subtle interaction badge */}
          <div className="pointer-events-none absolute right-4 bottom-20 z-20 sm:hidden border border-white/15 bg-[#06070A]/80 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-[#74AAFF] backdrop-blur-md">
            {assemblePct}% ASSEMBLED
          </div>
        </div>
      </section>

      {/* =================================================================
          BAND 2 — KINETIC HARDWARE MARQUEE TICKER
          ================================================================= */}
      <div className="overflow-hidden border-b border-white/[0.08] bg-[#0B0F17] py-3.5">
        <div className="animate-marquee flex items-center gap-10 whitespace-nowrap font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F2F1EE]/60">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-10">
              <span>{item}</span>
              <span className="h-1 w-1 rounded-full bg-[#2D81FF]" />
            </span>
          ))}
        </div>
      </div>

      {/* =================================================================
          BAND 3 — INTERACTIVE LIVE SIMULATOR SANDBOX (#simulate)
          Real CPU / GPU sliders + Animated Bottleneck Ring + Live FPS
          ================================================================= */}
      <section
        id="simulate"
        className="blueprint-surface relative border-b border-white/[0.08] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between mb-10"
          >
            <div>
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#74AAFF]">
                01 / Live Performance Engine
              </div>
              <h2 className="font-archivo mt-2 text-3xl font-bold leading-[1.06] tracking-tight text-[#F2F1EE] sm:text-5xl">
                Uji keseimbangan{' '}
                <span className="font-editorial italic font-normal text-[#2D81FF]">
                  real-time
                </span>
                .
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#F2F1EE]/60">
              Geser kombinasi CPU, GPU, dan target resolusi langsung di bawah ini untuk melihat
              reaksi rasio bottleneck, rekomendasi PSU, dan proyeksi FPS game secara instan.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <LiveSimulatorSandbox catalog={catalog} />
          </motion.div>
        </div>
      </section>

      {/* =================================================================
          BAND 4 — 3D TILT ZERO-GRAVITY PRESET BUILDS (#builds)
          ================================================================= */}
      <section
        id="builds"
        className="relative bg-[#07090F] border-b border-white/[0.08] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 border-b border-white/[0.09] pb-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#74AAFF]">
                02 / Quick Start Builds
              </div>
              <h2 className="font-archivo mt-2 text-3xl font-bold leading-[1.06] tracking-tight text-[#F2F1EE] sm:text-5xl">
                Konfigurasi{' '}
                <span className="font-editorial italic font-normal text-[#2D81FF]">
                  terkurasi
                </span>
                , siap clone.
              </h2>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <p className="text-sm leading-relaxed text-[#F2F1EE]/60">
                Setiap preset tervalidasi 100% kompatibel fisik &amp; daya. Arahkan kursor untuk
                efek kemiringan 3D, atau langsung clone ke Workspace Simulasi.
              </p>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'ALL',
                    '1080p Gaming',
                    '1440p Gaming',
                    '4K Gaming',
                    'Produktivitas / Workstation',
                  ] as const
                ).map((filterVal) => {
                  const active = presetFilter === filterVal;
                  return (
                    <button
                      key={filterVal}
                      type="button"
                      onClick={() => setPresetFilter(filterVal)}
                      className={`border px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] transition-all cursor-pointer ${
                        active
                          ? 'border-[#2D81FF] bg-[#2D81FF] text-white'
                          : 'border-white/[0.14] bg-white/[0.02] text-[#F2F1EE]/65 hover:border-white/40 hover:text-white'
                      }`}
                    >
                      {filterVal === 'ALL'
                        ? 'Semua'
                        : filterVal === 'Produktivitas / Workstation'
                        ? 'Workstation'
                        : filterVal.replace(' Gaming', '')}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {visiblePresets.map(
              (
                { preset, selections, totalPrice, totalWatt, bottleneck, fpsList },
                index
              ) => {
                const valFps = fpsList.find((g) => g.id === 'valorant');
                const cpFps = fpsList.find((g) => g.id === 'cyberpunk');
                const csFps = fpsList.find((g) => g.id === 'cs2');

                return (
                  <motion.div
                    key={preset.slug}
                    initial={{ opacity: 0, y: 26 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{
                      duration: 0.55,
                      delay: index * 0.08,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <InteractiveTiltCard
                      cursorLabel="CLONE"
                      className="flex h-full flex-col justify-between border border-white/[0.11] bg-[#0B0E15] p-6 sm:p-7 hover:border-[#2D81FF]/55"
                    >
                      <div className="relative z-10">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#74AAFF]">
                            {String(index + 1).padStart(2, '0')} / {preset.badge}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{totalWatt}W • Aman</span>
                          </span>
                        </div>

                        <h3 className="font-archivo mt-4 text-2xl font-bold tracking-tight text-[#F2F1EE]">
                          {preset.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#F2F1EE]/55">
                          {preset.subtitle}
                        </p>

                        {/* Inline Visual FPS Bar Strip */}
                        <div className="mt-5 grid grid-cols-3 gap-3 border border-white/[0.08] bg-[#06080E] p-3">
                          {[
                            { name: 'Valorant', fps: valFps?.fps || 0, max: 450, color: '#34d399' },
                            { name: 'CS2', fps: csFps?.fps || 0, max: 350, color: '#74aaff' },
                            { name: 'Cyberpunk', fps: cpFps?.fps || 0, max: 160, color: '#2d81ff' },
                          ].map((g) => (
                            <div key={g.name}>
                              <div className="flex items-baseline justify-between gap-1 font-mono text-[10px]">
                                <span className="text-[#F2F1EE]/45 truncate">{g.name}</span>
                                <span className="font-bold text-[#F2F1EE]">{g.fps}</span>
                              </div>
                              <div className="mt-1.5 h-1 w-full bg-white/[0.08]">
                                <div
                                  className="h-full"
                                  style={{
                                    width: `${Math.min(100, Math.round((g.fps / g.max) * 100))}%`,
                                    backgroundColor: g.color,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>

                        <dl className="mt-5 space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-4 border-b border-white/[0.06] pb-2">
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#F2F1EE]/45">
                              CPU
                            </dt>
                            <dd className="truncate font-semibold text-[#F2F1EE]/90">
                              {selections.CPU?.component.name}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-4 border-b border-white/[0.06] pb-2">
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#F2F1EE]/45">
                              GPU
                            </dt>
                            <dd className="truncate font-semibold text-[#F2F1EE]/90">
                              {selections.GPU?.component.name}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <dt className="font-mono text-[10px] uppercase tracking-wider text-[#F2F1EE]/45">
                              Bottleneck
                            </dt>
                            <dd className="font-mono text-[11px] font-bold text-emerald-400">
                              {bottleneck.percentage}% ({bottleneck.severity}) • {preset.useCase}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] pt-4">
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#F2F1EE]/45">
                            Estimasi Harga
                          </div>
                          <div className="font-mono text-lg font-bold text-[#F2F1EE]">
                            {formatIDR(totalPrice)}
                            <span className="ml-1.5 text-xs font-normal text-[#F2F1EE]/45">
                              ({formatCompactIDR(totalPrice)})
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0">
                          <Link
                            href={`/build/${preset.slug}`}
                            prefetch={false}
                            className="sweep-link whitespace-nowrap shrink-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F2F1EE]/70 hover:text-[#74AAFF]"
                          >
                            <span>Detail</span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleLoadPreset(preset)}
                            className="whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 bg-[#F2F1EE] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#08090C] transition-colors hover:bg-[#2D81FF] hover:text-white cursor-pointer"
                          >
                            <span>Clone &amp; Edit</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                          </button>
                        </div>
                      </div>
                    </InteractiveTiltCard>
                  </motion.div>
                );
              }
            )}
          </div>

          <div className="mt-10 flex justify-center">
            <Link
              href="/catalog"
              prefetch={false}
              className="sweep-link font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#F2F1EE]/80 hover:text-[#74AAFF]"
            >
              <span>Jelajahi Seluruh {catalog.length}+ Komponen di Katalog</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* =================================================================
          BAND 5 — 7-LAYER ARCHITECTURAL VALIDATION MATRIX (#validation)
          ================================================================= */}
      <section
        id="validation"
        className="blueprint-surface relative border-b border-white/[0.08] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#74AAFF]">
              03 / Validation Architecture
            </div>
            <h2 className="font-archivo mt-2 text-3xl font-bold leading-[1.06] tracking-tight text-[#F2F1EE] sm:text-5xl">
              Tujuh lapis{' '}
              <span className="font-editorial italic font-normal text-[#2D81FF]">
                proteksi
              </span>{' '}
              otomatis.
            </h2>
          </div>

          <div className="grid grid-cols-1 border-t border-l border-white/[0.1] sm:grid-cols-2 lg:grid-cols-4">
            {VALIDATION_LAYERS.map((layer, idx) => {
              const Icon = layer.icon;
              return (
                <motion.div
                  key={layer.code}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: idx * 0.05 }}
                  className="group border-r border-b border-white/[0.1] bg-[#080B11]/85 p-6 transition-colors hover:bg-[#0D1320]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center border border-[#2D81FF]/35 bg-[#2D81FF]/10 text-[#74AAFF] transition-colors group-hover:bg-[#2D81FF] group-hover:text-white">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#F2F1EE]/40">
                      {layer.code}
                    </span>
                  </div>
                  <h3 className="font-archivo mt-5 text-base font-bold text-[#F2F1EE]">
                    {layer.title}
                  </h3>
                  <div className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#74AAFF]">
                    {layer.metric}
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#F2F1EE]/55">
                    {layer.desc}
                  </p>
                </motion.div>
              );
            })}

            {/* Final 8th Cell: Direct CTA tile */}
            <Link
              href="/builder"
              data-cursor="OPEN"
              className="group flex flex-col justify-between border-r border-b border-white/[0.1] bg-[#2D81FF] p-6 text-white transition-colors hover:bg-[#1E6FEB]"
            >
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-white/80">
                READY TO BUILD
              </div>
              <div className="mt-8">
                <div className="font-archivo text-2xl font-bold leading-tight">
                  Uji rakitanmu sekarang.
                </div>
                <div className="mt-4 inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
                  <span>Buka Workspace</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* =================================================================
          BAND 6 — DRAMATIC CLOSING CTA (#start)
          ================================================================= */}
      <section
        id="start"
        className="relative overflow-hidden bg-[#06070A] py-28 sm:py-36"
      >
        {/* Ambient concentric rings behind closing CTA */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
          <div className="absolute left-1/2 top-1/2 h-[720px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-[#2D81FF]/20 animate-orbit-slow" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 48% 55% at 50% 50%, rgba(45,129,255,0.18), transparent 72%)',
            }}
          />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8"
        >
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[#74AAFF]">
            04 / Launch Configurator
          </div>
          <h2 className="font-archivo mt-4 text-4xl font-bold leading-[1.04] tracking-tight text-[#F2F1EE] sm:text-6xl lg:text-7xl">
            Mulai rakitan{' '}
            <span className="font-editorial italic font-normal text-[#2D81FF]">
              impianmu
            </span>
            .
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-[#F2F1EE]/60 sm:text-base">
            Pilih 8 kategori komponen dengan Smart Filter otomatis, pantau visualisasi sasis
            interaktif, lalu ekspor Build Card PNG, PDF, atau tautan berbagi.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/builder"
              data-cursor="LAUNCH"
              className="inline-flex items-center gap-2.5 bg-[#F2F1EE] px-7 py-4 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#08090C] transition-all hover:bg-[#2D81FF] hover:text-white"
            >
              <Wrench className="h-4 w-4" />
              <span>Buka Workspace Simulasi</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              data-cursor="AUTO"
              onClick={() => setAutoBuildOpen(true)}
              className="inline-flex items-center gap-2.5 border border-white/[0.2] bg-[#06070A]/60 px-7 py-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F2F1EE] backdrop-blur-sm transition-all hover:border-[#2D81FF] hover:text-[#74AAFF] cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#2D81FF]" />
              <span>Auto-Build Sesuai Budget</span>
            </button>
          </div>
        </motion.div>
      </section>

      {/* AutoBuild Modal */}
      <AutoBuildModal
        isOpen={autoBuildOpen}
        catalog={catalog}
        onApplyBuild={(selections, title, resolution: TargetResolution) => {
          loadSelections(selections, title, resolution);
          router.push('/builder');
        }}
        onClose={() => setAutoBuildOpen(false)}
      />
    </div>
  );
}
