'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Copy,
  Check,
  Wrench,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Zap,
  Gauge,
  Calendar,
  ArrowLeft,
  Gamepad2,
  PieChart,
  Award,
} from 'lucide-react';
import {
  BuildSelections,
  CATEGORY_METADATA,
  COMPONENT_CATEGORIES,
  PCComponent,
  SavedBuild,
  TargetResolution,
} from '@/types/pc';
import { evaluateCompatibility } from '@/lib/compatibility';
import { calculateBottleneck } from '@/lib/bottleneck';
import {
  calculateBudgetBreakdown,
  calculateBuildRating,
  estimateGameFps,
} from '@/lib/fps-estimator';
import { formatIDR, getComponentSpecBadges } from '@/lib/format';
import { useBuilderStore } from '@/store/builder-store';
import { BuildCardExportModal } from '@/components/BuildCardExportModal';
import { exportBuildToPdf } from '@/lib/export-utils';

interface PublicBuildViewProps {
  build: SavedBuild;
  catalog: PCComponent[];
}

const FPS_RESOLUTIONS: TargetResolution[] = [
  '1080p Gaming',
  '1440p Gaming',
  '4K Gaming',
];

export function PublicBuildView({ build, catalog }: PublicBuildViewProps) {
  const router = useRouter();
  const loadFromSavedItems = useBuilderStore((s) => s.loadFromSavedItems);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const initialScenario: TargetResolution =
    build.use_case === '1080p Gaming' ||
    build.use_case === '1440p Gaming' ||
    build.use_case === '4K Gaming'
      ? (build.use_case as TargetResolution)
      : '1440p Gaming';

  const [fpsResolution, setFpsResolution] =
    useState<TargetResolution>(initialScenario);

  // Reconstruct BuildSelections from SavedBuild items
  const selections: BuildSelections = useMemo(() => {
    const next: BuildSelections = {
      CPU: null,
      Motherboard: null,
      RAM: null,
      GPU: null,
      Storage: [],
      PSU: null,
      Case: null,
      Cooler: null,
    };

    for (const item of build.items || []) {
      const comp =
        item.component || catalog.find((c) => c.id === item.component_id);
      if (!comp) continue;
      if (comp.category === 'Storage') {
        next.Storage.push({ component: comp, quantity: item.quantity || 1 });
      } else {
        next[comp.category] = { component: comp, quantity: item.quantity || 1 };
      }
    }
    return next;
  }, [build.items, catalog]);

  const compatibility = useMemo(
    () => evaluateCompatibility(selections),
    [selections]
  );

  const bottleneck = useMemo(() => {
    const scenario = (build.use_case as TargetResolution) || '1080p Gaming';
    return calculateBottleneck(
      selections.CPU?.component,
      selections.GPU?.component,
      scenario
    );
  }, [selections.CPU, selections.GPU, build.use_case]);

  const rating = useMemo(() => calculateBuildRating(selections), [selections]);
  const budgetBreakdown = useMemo(
    () => calculateBudgetBreakdown(selections),
    [selections]
  );
  const fpsEstimates = useMemo(
    () =>
      estimateGameFps(
        selections.CPU?.component,
        selections.GPU?.component,
        selections.RAM?.component,
        fpsResolution
      ),
    [selections.CPU, selections.GPU, selections.RAM, fpsResolution]
  );

  const handleCloneAndEdit = () => {
    loadFromSavedItems(
      build.items,
      catalog,
      `${build.title} (Clone)`,
      (build.use_case as TargetResolution) || '1080p Gaming'
    );
    router.push('/builder');
  };

  const handleCopyShareLink = () => {
    const url = `${window.location.origin}/build/${build.slug}`;
    navigator.clipboard?.writeText(url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/builder"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-sky-400 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Workspace Simulasi</span>
        </Link>
        <span className="rounded-lg border border-white/[0.08] bg-slate-950/70 px-2.5 py-1 font-mono text-xs text-slate-400">
          ID Rakitan: /build/{build.slug}
        </span>
      </div>

      {/* Header Banner */}
      <div className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-sky-500/15 border border-sky-400/20 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                Spesifikasi Rakitan Publik
              </span>
              {rating.overallScore > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/12 border border-emerald-400/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-300">
                  <Award className="h-3.5 w-3.5" />
                  Skor {rating.overallScore}/100 • {rating.tierLabel}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  {new Date(build.created_at).toLocaleDateString('id-ID', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
              </span>
            </div>

            <h1 className="font-display mt-2.5 text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
              {build.title}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Skenario Target: <strong className="text-slate-200">{build.use_case}</strong> •
              Tekan tombol <em>Clone &amp; Edit</em> untuk memodifikasi komponen sesuai preferensi Anda.
            </p>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              id="public-build-copy-link-btn"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.07] transition-colors cursor-pointer"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>Tautan Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-slate-400" />
                  <span>Salin Tautan</span>
                </>
              )}
            </button>

            <button
              type="button"
              id="public-build-export-png-btn"
              onClick={() => setExportModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.07] transition-colors cursor-pointer"
            >
              <ImageIcon className="h-4 w-4 text-sky-400" />
              <span>Download PNG</span>
            </button>

            <button
              type="button"
              id="public-build-export-pdf-btn"
              onClick={() =>
                exportBuildToPdf({
                  title: build.title,
                  selections,
                  compatibility,
                  bottleneck,
                  shareUrl: `${window.location.origin}/build/${build.slug}`,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/[0.07] transition-colors cursor-pointer"
            >
              <FileText className="h-4 w-4 text-sky-400" />
              <span>Download PDF</span>
            </button>

            <button
              type="button"
              id="public-build-clone-btn"
              onClick={handleCloneAndEdit}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-sky-500/15 hover:bg-sky-400 transition-colors cursor-pointer"
            >
              <Wrench className="h-4 w-4" />
              <span>Clone &amp; Edit Rakitan Ini</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="mt-6 grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-5 sm:grid-cols-4">
          <div className="rounded-xl border border-sky-400/20 bg-sky-500/[0.06] p-3.5">
            <div className="text-[11px] font-medium text-sky-300/80">
              Total Estimasi Harga
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-sky-300">
              {formatIDR(build.total_price)}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-slate-950/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-400">
              Status Kompatibilitas
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              {compatibility.status === 'Aman' ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span className="text-sm font-bold text-emerald-400">
                    Aman (Tervalidasi)
                  </span>
                </>
              ) : compatibility.status === 'Peringatan' ? (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <span className="text-sm font-bold text-amber-400">Peringatan</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-400" />
                  <span className="text-sm font-bold text-rose-400">
                    Tidak Kompatibel
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-slate-950/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-400">
              Konsumsi Daya &amp; Rekomendasi PSU
            </div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-slate-100">
              <Zap className="h-4 w-4 text-amber-400" />
              <span>
                {compatibility.estimatedWattage}W (Rec.{' '}
                {compatibility.recommendedPsuWattage}W)
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.07] bg-slate-950/70 p-3.5">
            <div className="text-[11px] font-medium text-slate-400">
              Skor Bottleneck ({bottleneck.scenario})
            </div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-sm font-bold text-slate-100">
              <Gauge className="h-4 w-4 text-sky-400" />
              <span>
                {bottleneck.limiter === 'Incomplete'
                  ? 'N/A'
                  : `${bottleneck.percentage}% (${bottleneck.severity})`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Component Specification Table & Diagnostic Notes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-5">
          <div className="surface-card overflow-hidden rounded-2xl">
            <div className="border-b border-white/[0.06] bg-slate-950/60 px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-slate-300">
              Rincian Komponen Rakitan
            </div>

            <div className="divide-y divide-white/[0.05]">
              {COMPONENT_CATEGORIES.map((cat) => {
                const meta = CATEGORY_METADATA[cat];
                if (cat === 'Storage') {
                  if (selections.Storage.length === 0) {
                    return (
                      <div
                        key={cat}
                        className="flex items-center justify-between px-5 py-3.5 text-xs text-slate-500"
                      >
                        <span className="font-mono font-bold uppercase">{meta.label}</span>
                        <span>Tidak dipilih</span>
                      </div>
                    );
                  }
                  return selections.Storage.map((st, idx) => (
                    <div
                      key={`${cat}-${idx}`}
                      className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-white/[0.015] transition-colors"
                    >
                      <div className="flex items-center gap-3.5">
                        <img
                          src={st.component.image_url || '/hardware/storage.svg'}
                          alt={st.component.name}
                          className="h-11 w-11 rounded-xl border border-white/[0.08] bg-slate-950 p-1.5"
                        />
                        <div>
                          <div className="text-[10px] font-mono font-bold uppercase text-sky-400">
                            {meta.label} #{idx + 1}
                          </div>
                          <div className="text-sm font-semibold text-slate-100">
                            {st.quantity > 1 ? `${st.quantity}x ` : ''}
                            {st.component.name}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {getComponentSpecBadges(st.component).map((b, i) => (
                              <span
                                key={i}
                                className="rounded bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-300 border border-white/[0.07]"
                              >
                                {b}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-100">
                        {formatIDR(st.component.price * st.quantity)}
                      </div>
                    </div>
                  ));
                }

                const slot = selections[cat];
                if (!slot) {
                  return (
                    <div
                      key={cat}
                      className="flex items-center justify-between px-5 py-3.5 text-xs text-slate-500"
                    >
                      <span className="font-mono font-bold uppercase">{meta.label}</span>
                      <span>Tidak dipilih</span>
                    </div>
                  );
                }

                return (
                  <div
                    key={cat}
                    className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between hover:bg-white/[0.015] transition-colors"
                  >
                    <div className="flex items-center gap-3.5">
                      <img
                        src={slot.component.image_url || '/hardware/motherboard.svg'}
                        alt={slot.component.name}
                        className="h-11 w-11 rounded-xl border border-white/[0.08] bg-slate-950 p-1.5"
                      />
                      <div>
                        <div className="text-[10px] font-mono font-bold uppercase text-sky-400">
                          {meta.label}
                        </div>
                        <div className="text-sm font-semibold text-slate-100">
                          {slot.quantity > 1 ? `${slot.quantity}x ` : ''}
                          {slot.component.name}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {getComponentSpecBadges(slot.component).map((b, i) => (
                            <span
                              key={i}
                              className="rounded bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-300 border border-white/[0.07]"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-slate-100">
                      {formatIDR(slot.component.price * slot.quantity)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Budget Allocation Breakdown */}
          {budgetBreakdown.length > 0 && (
            <div className="surface-card rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <PieChart className="h-4 w-4 text-sky-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Proporsi Alokasi Anggaran
                  </h2>
                </div>
                <span className="font-mono text-xs text-slate-400">
                  {formatIDR(build.total_price)}
                </span>
              </div>

              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-900 p-0.5 gap-0.5">
                {budgetBreakdown.map((slice) => (
                  <div
                    key={slice.category}
                    className={`h-full first:rounded-l-full last:rounded-r-full ${slice.colorClass}`}
                    style={{ width: `${slice.percent}%` }}
                    title={`${slice.label}: ${formatIDR(slice.amount)} (${slice.percent}%)`}
                  />
                ))}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px]">
                {budgetBreakdown.map((slice) => (
                  <div key={slice.category} className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${slice.colorClass}`} />
                    <span className="font-medium text-slate-300">{slice.label}</span>
                    <span className="font-mono font-bold text-slate-100">
                      {slice.percent}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Live FPS Estimator, Bottleneck & Compatibility Explanation */}
        <div className="lg:col-span-4 space-y-5">
          {/* Interactive Game FPS Estimator */}
          {fpsEstimates.length > 0 && (
            <div className="surface-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="h-4 w-4 text-emerald-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                    Estimasi FPS Game
                  </h2>
                </div>
                <div className="flex items-center gap-1">
                  {FPS_RESOLUTIONS.map((res) => {
                    const short = res.replace(' Gaming', '');
                    return (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setFpsResolution(res)}
                        className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                          fpsResolution === res
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3">
                {fpsEstimates.map((game) => {
                  const pct = Math.min(100, Math.round((game.fps / game.maxBarFps) * 100));
                  const barTone =
                    game.fps >= 120
                      ? 'bg-emerald-400'
                      : game.fps >= 60
                      ? 'bg-sky-400'
                      : 'bg-amber-400';

                  return (
                    <div key={game.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-200 truncate">
                          {game.title}
                        </span>
                        <span className="font-mono font-bold text-slate-100 shrink-0">
                          {game.fps} FPS
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barTone}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="surface-card rounded-2xl p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-sky-400">
              Ringkasan Analisis Bottleneck
            </h2>
            <div className="font-display text-sm font-bold text-slate-100">
              {bottleneck.headline}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {bottleneck.explanation}
            </p>
            <div className="rounded-xl border border-white/[0.06] bg-slate-950/70 p-3 text-xs text-slate-400">
              <strong className="text-sky-400">Saran Teknis:</strong>{' '}
              {bottleneck.recommendation}
            </div>
          </div>

          <div className="surface-card rounded-2xl p-5 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Laporan Kompatibilitas Fisik &amp; Daya
            </h2>
            {compatibility.issues.length === 0 ? (
              <p className="text-xs leading-relaxed text-slate-300">
                Seluruh komponen dalam tautan rakitan ini telah lolos pemeriksaan Socket CPU,
                generasi RAM DDR, dimensi milimeter GPU/Cooler terhadap Casing, dan kecukupan daya
                PSU.
              </p>
            ) : (
              <div className="space-y-2">
                {compatibility.issues.map((issue) => (
                  <div
                    key={issue.id}
                    className="rounded-xl border border-white/[0.07] bg-slate-950/70 p-3 text-xs text-slate-300"
                  >
                    <div className="font-bold text-amber-400">{issue.title}</div>
                    <p className="mt-1 text-[11px] text-slate-400">{issue.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <BuildCardExportModal
        isOpen={exportModalOpen}
        title={build.title}
        selections={selections}
        compatibility={compatibility}
        bottleneck={bottleneck}
        shareUrl={
          typeof window !== 'undefined'
            ? `${window.location.origin}/build/${build.slug}`
            : `/build/${build.slug}`
        }
        onClose={() => setExportModalOpen(false)}
      />
    </div>
  );
}
