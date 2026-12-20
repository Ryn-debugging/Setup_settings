'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Gamepad2,
  Zap,
  Gauge,
  Ruler,
  PieChart,
  Share2,
  Sparkles,
  Wrench,
  CheckCircle2,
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

interface LandingHeroClientProps {
  catalog: PCComponent[];
}

interface ExplodedPartSpec {
  id: string;
  code: string;
  label: string;
  sublabel: string;
  image: string;
  floatClass: string;
  parallaxFactor: number;
  positionClass: string;
  convergeX: number;
  convergeY: number;
  imgClass: string;
  align: 'left' | 'right';
}

const EXPLODED_PARTS: ExplodedPartSpec[] = [
  {
    id: 'gpu',
    code: '01 / GPU',
    label: 'Graphics Card',
    sublabel: 'Clearance mm • PCIe x16',
    image: '/images/part-gpu.jpg',
    floatClass: 'animate-float-a',
    parallaxFactor: 22,
    positionClass: 'left-[-4%] sm:left-[0%] lg:left-[1%] top-[2%] w-[155px] sm:w-[210px] lg:w-[250px]',
    convergeX: 120,
    convergeY: 55,
    imgClass: 'aspect-[4/3] object-cover',
    align: 'left',
  },
  {
    id: 'cpu',
    code: '02 / CPU',
    label: 'Processor',
    sublabel: 'Socket AM5 • LGA1700',
    image: '/images/part-cpu.jpg',
    floatClass: 'animate-float-b',
    parallaxFactor: 28,
    positionClass: 'right-[-2%] sm:right-[2%] lg:right-[4%] top-[2%] w-[120px] sm:w-[155px] lg:w-[175px]',
    convergeX: -100,
    convergeY: 65,
    imgClass: 'aspect-square object-cover',
    align: 'right',
  },
  {
    id: 'ram',
    code: '03 / RAM',
    label: 'DDR5 Memory',
    sublabel: 'Dual Channel • DIMM',
    image: '/images/part-ram.jpg',
    floatClass: 'animate-float-b',
    parallaxFactor: 18,
    positionClass: 'left-[-2%] sm:left-[2%] lg:left-[5%] bottom-[2%] w-[145px] sm:w-[185px] lg:w-[215px]',
    convergeX: 95,
    convergeY: -55,
    imgClass: 'aspect-[4/3] object-cover',
    align: 'left',
  },
  {
    id: 'cooler',
    code: '04 / COOLER',
    label: 'Air Cooler',
    sublabel: 'Height mm • TDP Rating',
    image: '/images/part-cooler.jpg',
    floatClass: 'animate-float-a',
    parallaxFactor: 24,
    positionClass: 'right-[-3%] sm:right-[1%] lg:right-[2%] bottom-[2%] w-[130px] sm:w-[165px] lg:w-[195px]',
    convergeX: -105,
    convergeY: -50,
    imgClass: 'aspect-square object-cover',
    align: 'right',
  },
];

interface OrbitalFeature {
  id: string;
  code: string;
  title: string;
  metric: string;
  desc: string;
  icon: React.ElementType;
  positionClass: string;
}

const ORBITAL_FEATURES: OrbitalFeature[] = [
  {
    id: 'fps',
    code: '01',
    title: 'FPS Estimator',
    metric: '6 Game Populer',
    desc: 'Prediksi rata-rata FPS real-time untuk Valorant, CS2, Apex, GTA V, Cyberpunk 2077, dan Black Myth: Wukong di 1080p, 1440p, hingga 4K.',
    icon: Gamepad2,
    positionClass: 'lg:top-[6%] lg:left-[50%] lg:-translate-x-1/2',
  },
  {
    id: 'clearance',
    code: '02',
    title: 'Clearance Check',
    metric: 'Presisi mm',
    desc: 'Validasi fisik panjang GPU terhadap ruang Casing, tinggi CPU Cooler, serta ukuran radiator AIO agar tidak mentok saat dirakit.',
    icon: Ruler,
    positionClass: 'lg:top-[28%] lg:left-[6%]',
  },
  {
    id: 'wattage',
    code: '03',
    title: 'TDP & PSU Margin',
    metric: '+25% Safety',
    desc: 'Menghitung total konsumsi daya sistem secara otomatis ditambah margin keamanan 20–30% untuk lonjakan daya GPU modern.',
    icon: Zap,
    positionClass: 'lg:top-[28%] lg:right-[6%]',
  },
  {
    id: 'bottleneck',
    code: '04',
    title: 'Bottleneck Score',
    metric: 'Multi-Resolusi',
    desc: 'Ukur keseimbangan performa CPU vs GPU berdasarkan skenario kerja Anda (1080p, 1440p, 4K Gaming, atau Workstation).',
    icon: Gauge,
    positionClass: 'lg:bottom-[18%] lg:left-[9%]',
  },
  {
    id: 'budget',
    code: '05',
    title: 'Budget Split',
    metric: 'Stacked Ratio',
    desc: 'Pantau proporsi alokasi dana tiap komponen agar anggaran tetap proporsional antara performa GPU, CPU, dan kualitas PSU.',
    icon: PieChart,
    positionClass: 'lg:bottom-[18%] lg:right-[9%]',
  },
  {
    id: 'export',
    code: '06',
    title: 'Build Card & PDF',
    metric: 'Share Link',
    desc: 'Ekspor spesifikasi menjadi kartu gambar siap posting (PNG), dokumen formal (PDF), atau tautan publik yang bisa langsung di-clone.',
    icon: Share2,
    positionClass: 'lg:bottom-[0%] lg:left-[50%] lg:-translate-x-1/2',
  },
];

const SECTION_LINKS = [
  { id: 'hero', label: 'EXPLODE' },
  { id: 'builds', label: 'PRESETS' },
  { id: 'orbit', label: 'ORBIT' },
  { id: 'start', label: 'BUILD' },
];

export function LandingHeroClient({ catalog }: LandingHeroClientProps) {
  const router = useRouter();
  const loadSelections = useBuilderStore((s) => s.loadSelections);
  const heroRef = useRef<HTMLElement>(null);

  const [autoBuildOpen, setAutoBuildOpen] = useState(false);
  const [presetFilter, setPresetFilter] = useState<'ALL' | TargetResolution>('ALL');
  const [activeOrbitId, setActiveOrbitId] = useState<string>('fps');

  // Lightweight GPU-accelerated motion states
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [heroProgress, setHeroProgress] = useState(0);
  const [scrollPct, setScrollPct] = useState(0);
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
        setScrollPct(Math.min(100, Math.max(0, Math.round((y / maxScroll) * 100))));

        const heroHeight = heroRef.current?.offsetHeight || 720;
        const p = Math.min(1, Math.max(0, y / (heroHeight * 0.8)));
        setHeroProgress(p);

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

    const onMouseMove = (e: MouseEvent) => {
      if (window.innerWidth < 768) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      setMouse({ x: nx, y: ny });
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('mousemove', onMouseMove);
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

  const activeOrbit =
    ORBITAL_FEATURES.find((f) => f.id === activeOrbitId) || ORBITAL_FEATURES[0];

  const assembleFactor = 1 - heroProgress;

  return (
    <div className="relative overflow-x-clip bg-[#08090C] text-[#F2F1EE]">
      {/* Fixed Vertical Drafting Scroll Ruler */}
      <aside
        aria-label="Navigasi Scroll"
        className="pointer-events-none fixed right-4 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end gap-3 xl:flex text-[#F2F1EE]"
      >
        <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#F2F1EE]/80">
          {String(scrollPct).padStart(3, '0')}%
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
            style={{ top: `${Math.min(98, Math.max(0, scrollPct))}%` }}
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
          BAND 1 — SEAMLESS EXPLODED VIEW HERO (#08090C)
          Radial-masked hardware floating freely in orbital drafting space
          ================================================================= */}
      <section
        id="hero"
        ref={heroRef}
        className="relative min-h-[calc(100svh-3.5rem)] bg-[#08090C] border-b border-white/[0.08] flex flex-col justify-between"
      >
        {/* Subtle concentric orbital rings & studio radial light */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-1/2 top-[56%] h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.055]" />
          <div className="absolute left-1/2 top-[56%] h-[880px] w-[880px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/[0.045] animate-orbit-slow" />
          <div className="absolute left-1/2 top-[56%] h-[1180px] w-[1180px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.025]" />
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 52% 48% at 50% 58%, rgba(45, 129, 255, 0.13), transparent 70%)',
            }}
          />
        </div>

        {/* Hero Main Content */}
        <div className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pt-12 pb-8 sm:px-6 lg:px-8 flex flex-col items-center justify-center text-center">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.26em] text-[#74AAFF]">
            00 / Hardware Blueprint Engine
          </div>

          <h1 className="font-archivo mt-4 max-w-4xl text-4xl font-bold leading-[1.03] tracking-tight text-[#F2F1EE] sm:text-6xl lg:text-[68px]">
            Rakit PC{' '}
            <span className="font-editorial italic font-normal text-[#2D81FF] tracking-normal">
              tanpa salah
            </span>{' '}
            beli.
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#F2F1EE]/60 sm:text-base">
            Simulasi perakitan PC presisi dengan validasi kompatibilitas otomatis,
            dimensi fisik milimeter, kalkulator bottleneck, dan estimasi FPS real-time.
          </p>

          {/* Cohesive Architectural CTAs */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/builder"
              id="hero-cta-start-builder"
              className="inline-flex items-center gap-2.5 bg-[#F2F1EE] px-6 py-3.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#08090C] transition-all hover:bg-[#2D81FF] hover:text-white active:scale-[0.98]"
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Mulai Rakit</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              id="hero-cta-auto-build"
              onClick={() => setAutoBuildOpen(true)}
              className="inline-flex items-center gap-2.5 border border-white/[0.18] bg-white/[0.02] px-6 py-3.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F2F1EE] transition-all hover:border-[#2D81FF] hover:text-[#74AAFF] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#2D81FF]" />
              <span>Auto-Build Budget</span>
            </button>
          </div>

          {/* Seamless Floating Exploded View Stage */}
          <div className="relative mt-8 w-full max-w-6xl min-h-[380px] sm:min-h-[450px] lg:min-h-[500px] flex items-center justify-center">
            {/* Hairline blueprint leader lines connecting floating parts to core */}
            <svg
              className="pointer-events-none hidden lg:block absolute inset-0 h-full w-full"
              viewBox="0 0 1152 500"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M250 110 L380 185 L430 185"
                stroke="rgba(116,170,255,0.28)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <circle cx="430" cy="185" r="2.5" fill="#2D81FF" />

              <path
                d="M920 110 L785 185 L725 185"
                stroke="rgba(116,170,255,0.28)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <circle cx="725" cy="185" r="2.5" fill="#2D81FF" />

              <path
                d="M265 385 L395 310 L435 310"
                stroke="rgba(116,170,255,0.28)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <circle cx="435" cy="310" r="2.5" fill="#2D81FF" />

              <path
                d="M915 385 L780 310 L720 310"
                stroke="rgba(116,170,255,0.28)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <circle cx="720" cy="310" r="2.5" fill="#2D81FF" />
            </svg>

            {/* Central PC Tower Core (seamlessly blended with radial edge fade) */}
            <div
              className="relative z-10 w-[250px] sm:w-[340px] lg:w-[440px] transition-transform duration-200 ease-out"
              style={{
                transform: `translate3d(${mouse.x * -10}px, ${mouse.y * -8}px, 0) scale(${
                  1 + heroProgress * 0.06
                })`,
              }}
            >
              <img
                src="/images/hero-pc-rig.jpg"
                alt="RakitPC.id Custom Rig Core"
                className="hardware-cutout-core aspect-[4/3] w-full object-cover mix-blend-lighten opacity-95"
              />
              <div className="mt-1 flex items-center justify-center gap-3 font-mono text-[10px] uppercase tracking-[0.18em]">
                <span className="text-[#F2F1EE]/50">CORE CHASSIS</span>
                <span className="text-white/20">•</span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  100% FIT
                </span>
              </div>
            </div>

            {/* 4 Seamless Floating Studio Hardware Parts (ZERO boxy frames!) */}
            {EXPLODED_PARTS.map((part) => {
              const tx =
                mouse.x * part.parallaxFactor * assembleFactor +
                part.convergeX * heroProgress;
              const ty =
                mouse.y * (part.parallaxFactor * 0.65) * assembleFactor +
                part.convergeY * heroProgress;

              return (
                <div
                  key={part.id}
                  className={`absolute z-20 ${part.positionClass} transition-transform duration-300 ease-out pointer-events-auto group`}
                  style={{
                    transform: `translate3d(${tx}px, ${ty}px, 0)`,
                    opacity: Math.max(0.28, 1 - heroProgress * 0.55),
                  }}
                >
                  <div className={`${part.floatClass} group-hover:[animation-play-state:paused]`}>
                    <div className="relative transition-transform duration-500 group-hover:scale-105">
                      <img
                        src={part.image}
                        alt={part.label}
                        className={`w-full ${part.imgClass} hardware-cutout mix-blend-lighten`}
                      />
                    </div>
                    {/* Floating blueprint coordinate annotation */}
                    <div
                      className={`mt-1 flex items-center gap-2 px-1 ${
                        part.align === 'right' ? 'justify-end text-right' : 'justify-start text-left'
                      }`}
                    >
                      <span className="whitespace-nowrap shrink-0 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#74AAFF]">
                        {part.code}
                      </span>
                      <span className="hidden sm:inline font-mono text-[10px] text-[#F2F1EE]/45 truncate">
                        {part.label}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Concentric Pulsing Scroll Cue */}
          <a
            href="#builds"
            className="group relative mt-4 inline-flex flex-col items-center gap-2 focus:outline-none"
            aria-label="Scroll ke Preset Rakitan"
          >
            <div className="relative flex h-10 w-10 items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-[#2D81FF]/60 animate-pulse-ring" />
              <span className="relative flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-[#08090C] text-[#F2F1EE] transition-colors group-hover:border-[#2D81FF] group-hover:text-[#74AAFF]">
                <ArrowRight className="h-3.5 w-3.5 rotate-90" />
              </span>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#F2F1EE]/45 group-hover:text-[#F2F1EE]">
              Scroll untuk menyatukan
            </span>
          </a>
        </div>

        {/* Bottom Architectural Mono Trust Strip */}
        <div className="relative z-10 border-t border-white/[0.08] bg-[#08090C]/90">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#F2F1EE]/50 sm:px-6 lg:px-8">
            <span>{catalog.length}+ KOMPONEN TERKURASI</span>
            <span className="hidden sm:inline text-white/20">•</span>
            <span>7 LAPIS VALIDASI TEKNIS &amp; MM</span>
            <span className="hidden md:inline text-white/20">•</span>
            <span>ESTIMASI FPS 6 GAME</span>
            <span className="hidden lg:inline text-white/20">•</span>
            <span>EKSPOR PNG, PDF &amp; SHARE LINK</span>
          </div>
        </div>
      </section>

      {/* =================================================================
          BAND 2 — COHESIVE BLUEPRINT DRAFTING GRID (#0E1219)
          No jarring white flash — seamless architectural continuation
          ================================================================= */}
      <section
        id="builds"
        className="blueprint-surface relative border-b border-white/[0.08] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Editorial Section Header */}
          <div className="grid grid-cols-1 gap-8 border-b border-white/[0.1] pb-12 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#74AAFF]">
                01 / Quick Start Builds
              </div>
              <h2 className="font-archivo mt-3 text-3xl font-bold leading-[1.06] tracking-tight text-[#F2F1EE] sm:text-5xl">
                Konfigurasi{' '}
                <span className="font-editorial italic font-normal text-[#2D81FF]">
                  terkurasi
                </span>
                , siap clone.
              </h2>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <p className="text-sm leading-relaxed text-[#F2F1EE]/60">
                Setiap preset sudah melewati validasi socket, DDR, dimensi casing (mm), serta
                margin daya PSU. Pilih sebagai titik awal lalu ubah komponennya di Workspace
                Simulasi.
              </p>

              {/* Hairline Filter Tabs */}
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
                          : 'border-white/[0.14] bg-white/[0.02] text-[#F2F1EE]/65 hover:border-white/40 hover:text-[#F2F1EE]'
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

          {/* 3-Step Hairline Blueprint Strip */}
          <div className="grid grid-cols-1 divide-y divide-white/[0.08] border-b border-white/[0.08] md:grid-cols-3 md:divide-x md:divide-y-0">
            {[
              {
                num: '01',
                title: 'Pilih Part atau Auto-Build',
                desc: 'Smart Filter otomatis menyaring komponen yang cocok, atau gunakan generator budget.',
              },
              {
                num: '02',
                title: 'Cek Ruang mm & FPS Game',
                desc: 'Pantau panjang GPU vs casing, headroom PSU, dan estimasi FPS sebelum beli.',
              },
              {
                num: '03',
                title: 'Ekspor PNG, PDF & Link',
                desc: 'Simpan kartu spesifikasi siap posting atau bagikan tautan unik untuk di-clone.',
              },
            ].map((step) => (
              <div key={step.num} className="py-7 md:px-7 first:md:pl-0 last:md:pr-0">
                <div className="font-mono text-[11px] font-bold tracking-[0.16em] text-[#74AAFF]">
                  STEP {step.num}
                </div>
                <h3 className="font-archivo mt-2 text-base font-bold text-[#F2F1EE]">
                  {step.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#F2F1EE]/55">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Zero-Gravity Preset Grid */}
          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
            {visiblePresets.map(
              (
                { preset, selections, totalPrice, totalWatt, bottleneck, fpsList },
                index
              ) => {
                const valFps = fpsList.find((g) => g.id === 'valorant');
                const cpFps = fpsList.find((g) => g.id === 'cyberpunk');

                return (
                  <article
                    key={preset.slug}
                    className="zero-gravity-card flex flex-col justify-between border border-white/[0.11] bg-[#0B0E14]/95 p-6 sm:p-7 backdrop-blur-sm"
                    style={{ animationDelay: `${index * 0.9}s` }}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#74AAFF]">
                          {String(index + 1).padStart(2, '0')} / {preset.badge}
                        </span>
                        <span className="font-mono text-[11px] text-[#F2F1EE]/45">
                          {preset.useCase} • {totalWatt}W
                        </span>
                      </div>

                      <h3 className="font-archivo mt-4 text-2xl font-bold tracking-tight text-[#F2F1EE]">
                        {preset.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#F2F1EE]/55">
                        {preset.subtitle}
                      </p>

                      {/* Minimal FPS & Bottleneck Telemetry Row */}
                      <div className="mt-5 grid grid-cols-3 divide-x divide-white/[0.08] border border-white/[0.08] bg-[#080A0F] text-left">
                        <div className="p-2.5">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#F2F1EE]/45">
                            Valorant
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-[#F2F1EE]">
                            ~{valFps?.fps || '—'} FPS
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#F2F1EE]/45">
                            Cyberpunk
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-[#74AAFF]">
                            ~{cpFps?.fps || '—'} FPS
                          </div>
                        </div>
                        <div className="p-2.5">
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#F2F1EE]/45">
                            Bottleneck
                          </div>
                          <div className="mt-0.5 font-mono text-xs font-bold text-emerald-400">
                            {bottleneck.percentage}%
                          </div>
                        </div>
                      </div>

                      {/* Core Spec Lines */}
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
                            Platform
                          </dt>
                          <dd className="truncate font-mono text-[11px] text-[#F2F1EE]/65">
                            {selections.Motherboard?.component.specs.chipset} •{' '}
                            {selections.RAM?.component.specs.capacity_gb}GB{' '}
                            {selections.RAM?.component.specs.ddr_type} •{' '}
                            {selections.PSU?.component.specs.wattage_capacity}W
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {/* Card Footer */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.09] pt-4">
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
                  </article>
                );
              }
            )}
          </div>

          <div className="mt-10 flex justify-center">
            <Link
              href="/catalog"
              className="sweep-link font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#F2F1EE]/80 hover:text-[#74AAFF]"
            >
              <span>Jelajahi Seluruh {catalog.length}+ Komponen</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* =================================================================
          BAND 3 — ORBITAL ANALYTICS (#08090C)
          ================================================================= */}
      <section
        id="orbit"
        className="relative bg-[#08090C] py-24 sm:py-32 border-b border-white/[0.08]"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#74AAFF]">
              02 / Orbital Analytics
            </div>
            <h2 className="font-archivo mt-3 text-3xl font-bold leading-[1.08] tracking-tight text-[#F2F1EE] sm:text-5xl">
              Enam mesin{' '}
              <span className="font-editorial italic font-normal text-[#2D81FF]">
                presisi
              </span>{' '}
              dalam satu pusat.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#F2F1EE]/55">
              Arahkan kursor atau klik salah satu node telemetri di orbit untuk melihat cara
              RakitPC.id memvalidasi setiap perakitan.
            </p>
          </div>

          <div className="relative mx-auto mt-14 max-w-5xl">
            <div className="relative flex flex-col items-center justify-center lg:min-h-[500px]">
              {/* Concentric dashed orbit rings */}
              <div className="pointer-events-none hidden lg:block absolute left-1/2 top-1/2 h-[330px] w-[330px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.07]" />
              <div className="pointer-events-none hidden lg:block absolute left-1/2 top-1/2 h-[470px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-dashed border-white/[0.1]" />

              {/* Seamless Radial-Masked Gravity Core */}
              <div className="relative z-10 w-[250px] sm:w-[300px] text-center">
                <img
                  src="/images/hero-pc-rig.jpg"
                  alt="RakitPC.id Orbital Gravity Core"
                  className="hardware-cutout-core aspect-[4/3] w-full object-cover mix-blend-lighten opacity-95"
                />
                <div className="mt-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#74AAFF]">
                  CORE • {activeOrbit.title.toUpperCase()}
                </div>
              </div>

              {/* 6 Orbiting Interactive Telemetry Nodes */}
              <div className="mt-8 grid w-full grid-cols-2 gap-3 sm:grid-cols-3 lg:mt-0 lg:contents">
                {ORBITAL_FEATURES.map((feat, idx) => {
                  const Icon = feat.icon;
                  const active = feat.id === activeOrbitId;
                  return (
                    <button
                      key={feat.id}
                      type="button"
                      onClick={() => setActiveOrbitId(feat.id)}
                      onMouseEnter={() => setActiveOrbitId(feat.id)}
                      style={{ animationDelay: `${idx * 0.7}s` }}
                      className={`lg:absolute lg:z-20 ${feat.positionClass} flex items-center gap-3 border px-3.5 py-2.5 text-left transition-all duration-200 cursor-pointer ${
                        active
                          ? 'border-[#2D81FF] bg-[#0D1628] text-white shadow-[0_0_24px_rgba(45,129,255,0.28)]'
                          : 'border-white/[0.11] bg-[#0B0D12]/90 text-[#F2F1EE]/75 hover:border-white/35 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#2D81FF]' : 'text-[#F2F1EE]/50'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-mono text-[9px] tracking-[0.16em] text-[#74AAFF]">
                          {feat.code} / {feat.metric.toUpperCase()}
                        </div>
                        <div className="font-archivo text-xs font-bold truncate">
                          {feat.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Node Detail Readout */}
            <div className="mt-10 mx-auto max-w-2xl border border-white/[0.1] bg-[#0C0F16] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#74AAFF]">
                  {activeOrbit.code} / {activeOrbit.metric}
                </div>
                <h3 className="font-archivo mt-1 text-lg font-bold text-[#F2F1EE]">
                  {activeOrbit.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#F2F1EE]/60">
                  {activeOrbit.desc}
                </p>
              </div>
              <Link
                href="/builder"
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-2 border border-white/[0.18] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#F2F1EE] transition-colors hover:border-[#2D81FF] hover:bg-[#2D81FF] hover:text-white"
              >
                <span>Coba Sekarang</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          BAND 4 — ARCHITECTURAL CLOSING CTA (#08090C)
          ================================================================= */}
      <section id="start" className="relative bg-[#08090C] py-24 sm:py-32">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#74AAFF]">
            03 / Start Assembling
          </div>
          <h2 className="font-archivo mt-4 text-4xl font-bold leading-[1.06] tracking-tight text-[#F2F1EE] sm:text-6xl">
            Mulai rakitan{' '}
            <span className="font-editorial italic font-normal text-[#2D81FF]">
              impianmu
            </span>
            .
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#F2F1EE]/55 sm:text-base">
            Buka Workspace Simulasi untuk memilih 8 kategori komponen dengan Smart Filter otomatis,
            visualisasi sasis interaktif, serta ekspor PNG &amp; PDF instan.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/builder"
              className="inline-flex items-center gap-2.5 bg-[#F2F1EE] px-7 py-4 font-mono text-xs font-bold uppercase tracking-[0.14em] text-[#08090C] transition-all hover:bg-[#2D81FF] hover:text-white"
            >
              <Wrench className="h-4 w-4" />
              <span>Buka Workspace Simulasi</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setAutoBuildOpen(true)}
              className="inline-flex items-center gap-2.5 border border-white/[0.18] px-7 py-4 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F2F1EE] transition-all hover:border-[#2D81FF] hover:text-[#74AAFF] cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#2D81FF]" />
              <span>Auto-Build Sesuai Budget</span>
            </button>
          </div>
        </div>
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
