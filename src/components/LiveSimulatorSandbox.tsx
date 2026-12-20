'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { PCComponent, TargetResolution } from '@/types/pc';
import { calculateBottleneck } from '@/lib/bottleneck';
import { estimateGameFps } from '@/lib/fps-estimator';
import { formatCompactIDR } from '@/lib/format';
import { ArrowRight, Gauge, Gamepad2, Zap } from 'lucide-react';

interface LiveSimulatorSandboxProps {
  catalog: PCComponent[];
}

const RESOLUTIONS: TargetResolution[] = [
  '1080p Gaming',
  '1440p Gaming',
  '4K Gaming',
];

export function LiveSimulatorSandbox({ catalog }: LiveSimulatorSandboxProps) {
  const sampleSpan = (items: PCComponent[], maxCount: number) => {
    if (items.length <= maxCount) return items;
    const out: PCComponent[] = [];
    for (let i = 0; i < maxCount; i++) {
      const idx = Math.round((i / (maxCount - 1)) * (items.length - 1));
      out.push(items[idx]);
    }
    return out;
  };

  const cpus = useMemo(() => {
    const sorted = catalog
      .filter((c) => c.category === 'CPU')
      .sort((a, b) => a.performance_score - b.performance_score);
    return sampleSpan(sorted, 8);
  }, [catalog]);

  const gpus = useMemo(() => {
    const sorted = catalog
      .filter((c) => c.category === 'GPU')
      .sort((a, b) => a.performance_score - b.performance_score);
    return sampleSpan(sorted, 8);
  }, [catalog]);

  const [cpuIdx, setCpuIdx] = useState(Math.min(4, Math.max(0, cpus.length - 1)));
  const [gpuIdx, setGpuIdx] = useState(Math.min(4, Math.max(0, gpus.length - 1)));
  const [res, setRes] = useState<TargetResolution>('1440p Gaming');

  const activeCpu = cpus[cpuIdx];
  const activeGpu = gpus[gpuIdx];

  const bottleneck = useMemo(
    () => calculateBottleneck(activeCpu, activeGpu, res),
    [activeCpu, activeGpu, res]
  );

  const fpsList = useMemo(
    () => estimateGameFps(activeCpu, activeGpu, null, res),
    [activeCpu, activeGpu, res]
  );

  const estWatt = (activeCpu?.wattage || 0) + (activeGpu?.wattage || 0) + 125;
  const recPsu = Math.ceil((estWatt * 1.3) / 50) * 50;

  if (cpus.length === 0 || gpus.length === 0) return null;

  const pctAngle = Math.min(100, Math.max(2, bottleneck.percentage));
  const ringColor =
    bottleneck.severity === 'Optimal'
      ? '#34d399'
      : bottleneck.severity === 'Ringan'
      ? '#60a5fa'
      : bottleneck.severity === 'Sedang'
      ? '#fbbf24'
      : '#fb7185';

  const circumference = 2 * Math.PI * 58;
  const strokeDashoffset = circumference - (pctAngle / 100) * circumference;

  return (
    <div className="border border-white/[0.12] bg-[#070A10]/90 backdrop-blur-xl">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-3.5">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#74AAFF]">
          <Gauge className="h-3.5 w-3.5" />
          <span>Interactive Telemetry Simulator</span>
        </div>

        <div className="flex items-center gap-1">
          {RESOLUTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRes(r)}
              className={`px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                res === r
                  ? 'bg-[#2D81FF] text-white'
                  : 'border border-white/[0.12] text-[#F2F1EE]/60 hover:text-white'
              }`}
            >
              {r.replace(' Gaming', '')}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 divide-y divide-white/[0.08] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Left: Hardware Controls */}
        <div className="lg:col-span-5 p-5 sm:p-6 space-y-6">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2F1EE]/50">
                Processor (CPU)
              </span>
              <span className="font-mono text-[11px] font-bold text-[#34d399]">
                Skor {activeCpu?.performance_score} • {formatCompactIDR(activeCpu?.price || 0)}
              </span>
            </div>
            <div className="font-archivo mt-1 text-base font-bold text-[#F2F1EE] truncate">
              {activeCpu?.name}
            </div>
            <input
              type="range"
              aria-label="Pilih tier CPU"
              min={0}
              max={cpus.length - 1}
              value={cpuIdx}
              onChange={(e) => setCpuIdx(Number(e.target.value))}
              className="mt-3 h-1.5 w-full cursor-pointer appearance-none bg-white/[0.12] accent-[#2D81FF]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2F1EE]/50">
                Graphics Card (GPU)
              </span>
              <span className="font-mono text-[11px] font-bold text-[#74AAFF]">
                Skor {activeGpu?.performance_score} • {formatCompactIDR(activeGpu?.price || 0)}
              </span>
            </div>
            <div className="font-archivo mt-1 text-base font-bold text-[#F2F1EE] truncate">
              {activeGpu?.name}
            </div>
            <input
              type="range"
              aria-label="Pilih tier GPU"
              min={0}
              max={gpus.length - 1}
              value={gpuIdx}
              onChange={(e) => setGpuIdx(Number(e.target.value))}
              className="mt-3 h-1.5 w-full cursor-pointer appearance-none bg-white/[0.12] accent-[#2D81FF]"
            />
          </div>

          <div className="flex items-center justify-between border-t border-white/[0.08] pt-4">
            <div>
              <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#F2F1EE]/50">
                <Zap className="h-3 w-3 text-amber-400" />
                <span>Est. Daya / Rec. PSU</span>
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#F2F1EE]">
                {estWatt}W <span className="text-[#F2F1EE]/40">→ {recPsu}W PSU</span>
              </div>
            </div>

            <Link
              href="/builder"
              className="inline-flex items-center gap-1.5 bg-[#F2F1EE] px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#08090C] transition-colors hover:bg-[#2D81FF] hover:text-white"
            >
              <span>Buka Full Builder</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>

        {/* Center: Live Radial Bottleneck Gauge */}
        <div className="lg:col-span-3 flex flex-col items-center justify-center p-6 text-center bg-[#06080D]/60">
          <div className="relative flex h-36 w-36 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r="58"
                stroke="rgba(242,241,238,0.08)"
                strokeWidth="7"
                fill="none"
              />
              <motion.circle
                cx="70"
                cy="70"
                r="58"
                stroke={ringColor}
                strokeWidth="7"
                strokeLinecap="butt"
                fill="none"
                strokeDasharray={circumference}
                animate={{ strokeDashoffset }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-3xl font-bold text-[#F2F1EE]">
                {bottleneck.percentage}%
              </span>
              <span
                className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]"
                style={{ color: ringColor }}
              >
                {bottleneck.severity}
              </span>
            </div>
          </div>

          <div className="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2F1EE]/50">
            Limiter: <strong className="text-[#F2F1EE]">{bottleneck.limiter}</strong>
          </div>
        </div>

        {/* Right: Animated Live FPS Bars */}
        <div className="lg:col-span-4 p-5 sm:p-6 space-y-3">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-400">
            <Gamepad2 className="h-3.5 w-3.5" />
            <span>Live FPS Projection ({res.replace(' Gaming', '')})</span>
          </div>

          <div className="space-y-2.5 pt-1">
            {fpsList.slice(0, 5).map((game) => {
              const widthPct = Math.min(100, Math.round((game.fps / game.maxBarFps) * 100));
              return (
                <div key={game.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#F2F1EE]/80 font-medium truncate">{game.title}</span>
                    <span className="font-mono text-xs font-bold text-[#F2F1EE]">
                      ~{game.fps} FPS
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-white/[0.08] overflow-hidden">
                    <motion.div
                      animate={{ width: `${widthPct}%` }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      className="h-full"
                      style={{
                        backgroundColor:
                          game.fps >= 120
                            ? '#34d399'
                            : game.fps >= 60
                            ? '#2d81ff'
                            : '#fbbf24',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
