'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Plus,
  Trash2,
  RefreshCw,
  Sparkles,
  Share2,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  Zap,
  Gauge,
  Filter,
  Copy,
  Check,
  ExternalLink,
  Ruler,
  Gamepad2,
  PieChart,
  Layers,
} from 'lucide-react';
import {
  CATEGORY_METADATA,
  COMPONENT_CATEGORIES,
  ComponentCategory,
  PCComponent,
  TargetResolution,
} from '@/types/pc';
import {
  deserializeSelectionsFromParam,
  serializeSelectionsToParam,
  useBuilderStore,
} from '@/store/builder-store';
import {
  calculateTotalPrice,
  evaluateCompatibility,
} from '@/lib/compatibility';
import { calculateBottleneck } from '@/lib/bottleneck';
import {
  calculateBudgetBreakdown,
  estimateGameFps,
} from '@/lib/fps-estimator';
import { formatIDR, getComponentSpecBadges } from '@/lib/format';
import { ComponentPickerModal } from '@/components/ComponentPickerModal';
import { AutoBuildModal } from '@/components/AutoBuildModal';
import { BuildCardExportModal } from '@/components/BuildCardExportModal';
import { RigBlueprintVisualizer } from '@/components/RigBlueprintVisualizer';
import { exportBuildToPdf } from '@/lib/export-utils';
import {
  PRESET_BUILD_TEMPLATES,
  buildSelectionsFromPreset,
} from '@/data/preset-builds';

interface BuilderWorkspaceProps {
  initialCatalog: PCComponent[];
}

const RESOLUTIONS: TargetResolution[] = [
  '1080p Gaming',
  '1440p Gaming',
  '4K Gaming',
  'Produktivitas / Workstation',
];

type InspectorTab = 'skema' | 'cek' | 'performa';

export function BuilderWorkspace({ initialCatalog }: BuilderWorkspaceProps) {
  const searchParams = useSearchParams();
  const [catalog] = useState<PCComponent[]>(initialCatalog);
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<InspectorTab>('skema');

  const {
    buildTitle,
    targetResolution,
    smartFilterEnabled,
    selections,
    setBuildTitle,
    setTargetResolution,
    setSmartFilterEnabled,
    selectComponent,
    removeComponent,
    updateQuantity,
    loadSelections,
    clearBuild,
  } = useBuilderStore();

  // Modal states
  const [activeCategoryModal, setActiveCategoryModal] =
    useState<ComponentCategory | null>(null);
  const [storageEditSlotIndex, setStorageEditSlotIndex] = useState<
    number | undefined
  >(undefined);
  const [autoBuildOpen, setAutoBuildOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Shareable link state
  const [savingShareLink, setSavingShareLink] = useState(false);
  const [sharedSlug, setSharedSlug] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  useEffect(() => {
    setHydrated(true);
    const bParam = searchParams.get('b');
    const titleParam = searchParams.get('title');
    if (bParam && catalog.length > 0) {
      const parsed = deserializeSelectionsFromParam(bParam, catalog);
      if (parsed) {
        loadSelections(parsed, titleParam || undefined);
      }
    }
  }, [searchParams, catalog, loadSelections]);

  useEffect(() => {
    if (!hydrated) return;
    const serialized = serializeSelectionsToParam(selections);
    const url = new URL(window.location.href);
    if (serialized) {
      url.searchParams.set('b', serialized);
    } else {
      url.searchParams.delete('b');
    }
    window.history.replaceState({}, '', url.toString());
  }, [selections, hydrated]);

  const totalPrice = useMemo(
    () => calculateTotalPrice(selections),
    [selections]
  );

  const compatibility = useMemo(
    () => evaluateCompatibility(selections),
    [selections]
  );

  const bottleneck = useMemo(
    () =>
      calculateBottleneck(
        selections.CPU?.component,
        selections.GPU?.component,
        targetResolution
      ),
    [selections.CPU, selections.GPU, targetResolution]
  );

  const fpsEstimates = useMemo(
    () =>
      estimateGameFps(
        selections.CPU?.component,
        selections.GPU?.component,
        selections.RAM?.component,
        targetResolution
      ),
    [selections.CPU, selections.GPU, selections.RAM, targetResolution]
  );

  const budgetBreakdown = useMemo(
    () => calculateBudgetBreakdown(selections),
    [selections]
  );

  const filledCount = useMemo(() => {
    return (
      [
        selections.CPU,
        selections.Motherboard,
        selections.RAM,
        selections.GPU,
        selections.PSU,
        selections.Case,
        selections.Cooler,
      ].filter(Boolean).length + (selections.Storage.length > 0 ? 1 : 0)
    );
  }, [selections]);

  const hasAnyComponent = filledCount > 0;

  const handleSaveShareableLink = async () => {
    if (!hasAnyComponent) {
      showToast('Pilih minimal 1 komponen terlebih dahulu.');
      return;
    }

    setSavingShareLink(true);
    try {
      const items: Array<{ component_id: string; quantity: number }> = [];
      if (selections.CPU)
        items.push({ component_id: selections.CPU.component.id, quantity: selections.CPU.quantity });
      if (selections.Motherboard)
        items.push({ component_id: selections.Motherboard.component.id, quantity: selections.Motherboard.quantity });
      if (selections.RAM)
        items.push({ component_id: selections.RAM.component.id, quantity: selections.RAM.quantity });
      if (selections.GPU)
        items.push({ component_id: selections.GPU.component.id, quantity: selections.GPU.quantity });
      for (const st of selections.Storage) {
        items.push({ component_id: st.component.id, quantity: st.quantity });
      }
      if (selections.PSU)
        items.push({ component_id: selections.PSU.component.id, quantity: selections.PSU.quantity });
      if (selections.Case)
        items.push({ component_id: selections.Case.component.id, quantity: selections.Case.quantity });
      if (selections.Cooler)
        items.push({ component_id: selections.Cooler.component.id, quantity: selections.Cooler.quantity });

      const res = await fetch('/api/builds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: buildTitle,
          use_case: targetResolution,
          total_price: totalPrice,
          total_wattage: compatibility.estimatedWattage,
          bottleneck_info: bottleneck,
          items,
        }),
      });

      const data = await res.json();
      if (res.ok && data.build?.slug) {
        setSharedSlug(data.build.slug);
        const fullUrl = `${window.location.origin}/build/${data.build.slug}`;
        await navigator.clipboard?.writeText(fullUrl).catch(() => {});
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 3000);
        showToast(`Link /build/${data.build.slug} dibuat & disalin!`);
      } else {
        showToast(data.error || 'Gagal menyimpan tautan rakitan.');
      }
    } catch {
      showToast('Terjadi kesalahan jaringan.');
    } finally {
      setSavingShareLink(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse border border-white/[0.08] bg-white/[0.02]" />
      </div>
    );
  }

  const gpuLen = Number(selections.GPU?.component.specs.length_mm || 0);
  const maxGpuLen = Number(selections.Case?.component.specs.max_gpu_mm || 0);
  const coolerHeight = Number(selections.Cooler?.component.specs.height_mm || 0);
  const maxCoolerHeight = Number(selections.Case?.component.specs.max_cooler_mm || 0);

  const issueCount = compatibility.issues.length;
  const hasErrors = compatibility.status === 'Tidak Kompatibel';
  const hasWarnings = compatibility.status === 'Peringatan';

  const ringColor =
    bottleneck.limiter === 'Incomplete'
      ? '#475569'
      : bottleneck.severity === 'Optimal'
      ? '#34d399'
      : bottleneck.severity === 'Ringan'
      ? '#60a5fa'
      : bottleneck.severity === 'Sedang'
      ? '#fbbf24'
      : '#fb7185';
  const circumference = 2 * Math.PI * 42;
  const strokeDashoffset =
    circumference - (Math.min(100, bottleneck.percentage) / 100) * circumference;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-7 pb-28 sm:px-6 lg:px-8 lg:pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 right-4 z-50 flex items-center gap-2.5 border border-[#2D81FF]/50 bg-[#0A0E17]/95 px-4 py-3 font-mono text-xs text-[#F2F1EE] shadow-2xl backdrop-blur-md lg:bottom-6">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* =================================================================
          CLEAN COMMAND HEADER (Calm, Scannable, Zero Clutter)
          ================================================================= */}
      <header className="border-b border-white/[0.1] pb-6 space-y-5">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em]">
              <span className="text-[#74AAFF]">Simulasi Rakit PC</span>
              <span className="text-white/20">•</span>
              <span className="text-[#F2F1EE]/50">{filledCount}/8 Komponen Terpilih</span>
            </div>
            <input
              type="text"
              id="builder-title-input"
              value={buildTitle}
              onChange={(e) => setBuildTitle(e.target.value)}
              aria-label="Judul Rakitan PC"
              className="font-archivo w-full max-w-xl bg-transparent border-b border-transparent focus:border-[#2D81FF] pb-0.5 text-2xl sm:text-3xl font-bold tracking-tight text-[#F2F1EE] focus:outline-none placeholder-[#F2F1EE]/30"
              placeholder="Beri nama rakitan Anda..."
            />
          </div>

          {/* Minimal Live Summary Strip */}
          <div className="flex flex-wrap items-center gap-6 shrink-0 lg:text-right">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2F1EE]/45">
                Status
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 lg:justify-end">
                {compatibility.status === 'Aman' ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="font-mono text-xs font-bold text-emerald-400">AMAN</span>
                  </>
                ) : hasWarnings ? (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    <span className="font-mono text-xs font-bold text-amber-400">PERINGATAN</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-3.5 w-3.5 text-rose-400" />
                    <span className="font-mono text-xs font-bold text-rose-400">KONFLIK</span>
                  </>
                )}
              </div>
            </div>

            <div className="h-8 w-px bg-white/[0.1] hidden sm:block" />

            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F2F1EE]/45">
                Est. Daya
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-[#F2F1EE]">
                {compatibility.estimatedWattage}W
                {compatibility.psuCapacityWattage > 0 ? (
                  <span className="text-[#F2F1EE]/40 font-normal text-xs">
                    {' '}/ {compatibility.psuCapacityWattage}W
                  </span>
                ) : compatibility.recommendedPsuWattage > 0 ? (
                  <span className="text-[#F2F1EE]/40 font-normal text-xs">
                    {' '}(Rec. {compatibility.recommendedPsuWattage}W)
                  </span>
                ) : null}
              </div>
            </div>

            <div className="h-8 w-px bg-white/[0.1] hidden sm:block" />

            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#74AAFF]">
                Total Estimasi
              </div>
              <div className="mt-0.5 font-mono text-xl sm:text-2xl font-bold text-[#F2F1EE]">
                {formatIDR(totalPrice)}
              </div>
            </div>
          </div>
        </div>

        {/* Single Clean Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="builder-open-autobuild-btn"
              onClick={() => setAutoBuildOpen(true)}
              className="inline-flex items-center gap-1.5 bg-[#F2F1EE] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#08090C] transition-colors hover:bg-[#2D81FF] hover:text-white cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Auto-Build</span>
            </button>

            <select
              id="builder-preset-select"
              aria-label="Muat Preset Rakitan"
              defaultValue=""
              onChange={(e) => {
                const slug = e.target.value;
                const preset = PRESET_BUILD_TEMPLATES.find((p) => p.slug === slug);
                if (preset) {
                  loadSelections(
                    buildSelectionsFromPreset(preset),
                    preset.title,
                    preset.useCase
                  );
                  setSharedSlug(null);
                  showToast(`Preset "${preset.title}" dimuat.`);
                }
                e.target.value = '';
              }}
              className="max-w-[230px] truncate border border-white/[0.14] bg-[#0B0E14] px-3 py-2 font-mono text-[11px] text-[#F2F1EE] focus:border-[#2D81FF] focus:outline-none cursor-pointer"
            >
              <option value="" disabled>
                Muat Preset...
              </option>
              {PRESET_BUILD_TEMPLATES.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.badge}: {p.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              id="builder-smart-filter-btn"
              onClick={() => setSmartFilterEnabled(!smartFilterEnabled)}
              className={`inline-flex items-center gap-1.5 border px-3 py-2 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                smartFilterEnabled
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-white/[0.14] bg-transparent text-[#F2F1EE]/55 hover:text-white'
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span>Smart Filter: {smartFilterEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/catalog"
              prefetch={false}
              className="border border-white/[0.12] px-3 py-2 font-mono text-[11px] text-[#F2F1EE]/70 hover:border-white/35 hover:text-white transition-colors"
            >
              Buka Katalog ↗
            </Link>
            {hasAnyComponent && (
              <button
                type="button"
                id="builder-reset-btn"
                onClick={() => {
                  clearBuild();
                  setSharedSlug(null);
                  showToast('Workspace dikosongkan.');
                }}
                className="inline-flex items-center gap-1.5 border border-white/[0.1] px-3 py-2 font-mono text-[11px] text-[#F2F1EE]/50 hover:border-rose-500/50 hover:text-rose-400 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* =================================================================
          MAIN 2-ZONE LAYOUT:
          LEFT (7/8): Clean Numbered Checklist 01-08
          RIGHT (5/4): Compact Tabbed Live Inspector (NO 1600px vertical stack!)
          ================================================================= */}
      <div className="mt-7 grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          <div className="border border-white/[0.1] bg-[#0B0E14]">
            {/* Table Column Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#07090F] px-5 py-3 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2F1EE]/45">
              <span>Daftar Komponen (01–08)</span>
              <span>Harga &amp; Aksi</span>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {COMPONENT_CATEGORIES.map((cat, idx) => {
                const stepNum = String(idx + 1).padStart(2, '0');
                const meta = CATEGORY_METADATA[cat];
                const categoryHasIssue = compatibility.issues.some((iss) =>
                  iss.affectedCategories.includes(cat)
                );

                // STORAGE (Multi-Slot)
                if (cat === 'Storage') {
                  const storageItems = selections.Storage;
                  return (
                    <div
                      key={cat}
                      className={`px-5 py-4 transition-colors ${
                        categoryHasIssue ? 'bg-rose-500/[0.04]' : 'hover:bg-white/[0.015]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              storageItems.length > 0 ? 'text-emerald-400' : 'text-[#F2F1EE]/30'
                            }`}
                          >
                            {stepNum}
                          </span>
                          <span className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#F2F1EE]/85">
                            {meta.label}
                          </span>
                          {storageItems.length > 0 && (
                            <span className="font-mono text-[10px] text-[#74AAFF]">
                              ({storageItems.length} slot)
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          id="builder-add-storage-btn"
                          onClick={() => {
                            setStorageEditSlotIndex(undefined);
                            setActiveCategoryModal('Storage');
                          }}
                          className="inline-flex items-center gap-1.5 border border-white/[0.16] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#F2F1EE] hover:border-[#2D81FF] hover:text-[#74AAFF] transition-colors cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>{storageItems.length > 0 ? 'Tambah Drive' : 'Pilih Storage'}</span>
                        </button>
                      </div>

                      {storageItems.length === 0 ? (
                        <p className="mt-1.5 pl-7 text-xs text-[#F2F1EE]/40">
                          {meta.description}
                        </p>
                      ) : (
                        <div className="mt-3 pl-7 space-y-2.5">
                          {storageItems.map((slot, sIdx) => {
                            const specs = getComponentSpecBadges(slot.component).slice(0, 3);
                            return (
                              <div
                                key={`${slot.component.id}-${sIdx}`}
                                className="flex flex-col gap-3 border-l border-[#2D81FF]/40 pl-3.5 py-1 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <img
                                    src={slot.component.image_url || '/hardware/storage.svg'}
                                    alt={slot.component.name}
                                    className="h-9 w-9 shrink-0 border border-white/[0.08] bg-[#06080D] p-1 object-contain"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-[#F2F1EE] truncate">
                                      {slot.component.name}
                                    </div>
                                    <div className="font-mono text-[11px] text-[#F2F1EE]/45 truncate">
                                      Slot #{sIdx + 1} • {specs.join(' • ')}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                                  <div className="flex items-center border border-white/[0.12] bg-[#06080D]">
                                    <button
                                      type="button"
                                      onClick={() => updateQuantity('Storage', slot.quantity - 1, sIdx)}
                                      className="px-2 py-1 text-xs text-[#F2F1EE]/60 hover:text-white cursor-pointer"
                                      aria-label="Kurangi drive"
                                    >
                                      -
                                    </button>
                                    <span className="px-1.5 font-mono text-xs font-semibold text-[#F2F1EE]">
                                      {slot.quantity}x
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => updateQuantity('Storage', slot.quantity + 1, sIdx)}
                                      className="px-2 py-1 text-xs text-[#F2F1EE]/60 hover:text-white cursor-pointer"
                                      aria-label="Tambah drive"
                                    >
                                      +
                                    </button>
                                  </div>

                                  <div className="text-right min-w-[104px]">
                                    <div className="font-mono text-sm font-bold text-[#F2F1EE]">
                                      {formatIDR(slot.component.price * slot.quantity)}
                                    </div>
                                    <div className="font-mono text-[10px] text-[#F2F1EE]/40">
                                      {slot.component.wattage * slot.quantity}W TDP
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setStorageEditSlotIndex(sIdx);
                                        setActiveCategoryModal('Storage');
                                      }}
                                      className="border border-white/[0.14] px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F2F1EE]/80 hover:border-[#2D81FF] hover:text-white cursor-pointer"
                                    >
                                      Ganti
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => removeComponent('Storage', sIdx)}
                                      className="p-1.5 text-[#F2F1EE]/40 hover:text-rose-400 cursor-pointer"
                                      aria-label="Hapus storage"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                // STANDARD COMPONENT ROWS
                const slot = selections[cat];
                const specs = slot ? getComponentSpecBadges(slot.component).slice(0, 3) : [];

                return (
                  <div
                    key={cat}
                    className={`flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between transition-colors ${
                      categoryHasIssue ? 'bg-rose-500/[0.04]' : 'hover:bg-white/[0.015]'
                    }`}
                  >
                    {/* Left: Number + Icon + Clean Info */}
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <span
                        className={`font-mono text-[11px] font-bold shrink-0 w-5 ${
                          categoryHasIssue
                            ? 'text-rose-400'
                            : slot
                            ? 'text-emerald-400'
                            : 'text-[#F2F1EE]/30'
                        }`}
                      >
                        {stepNum}
                      </span>

                      {slot ? (
                        <img
                          src={slot.component.image_url || '/hardware/motherboard.svg'}
                          alt={slot.component.name}
                          className="h-10 w-10 shrink-0 border border-white/[0.09] bg-[#06080D] p-1.5 object-contain"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-dashed border-white/[0.16] font-mono text-[9px] font-bold uppercase text-[#F2F1EE]/35">
                          {meta.shortLabel}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74AAFF]">
                            {meta.shortLabel}
                          </span>
                          {categoryHasIssue && (
                            <span className="font-mono text-[10px] font-bold text-rose-400">
                              • CEK
                            </span>
                          )}
                        </div>

                        {slot ? (
                          <>
                            <h3 className="text-sm font-semibold text-[#F2F1EE] truncate">
                              {slot.component.name}
                            </h3>
                            <p className="font-mono text-[11px] text-[#F2F1EE]/45 truncate">
                              {specs.join(' • ')}
                              {slot.component.performance_score > 0
                                ? ` • Skor ${slot.component.performance_score}`
                                : ''}
                            </p>
                          </>
                        ) : (
                          <p className="text-xs text-[#F2F1EE]/40 truncate">
                            {meta.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: Price & Actions */}
                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-8 sm:pl-0">
                      {slot ? (
                        <>
                          {meta.supportsMultiQuantity && (
                            <div className="flex items-center border border-white/[0.12] bg-[#06080D]">
                              <button
                                type="button"
                                onClick={() => updateQuantity(cat, slot.quantity - 1)}
                                className="px-2 py-1 text-xs text-[#F2F1EE]/60 hover:text-white cursor-pointer"
                                aria-label="Kurangi kit RAM"
                              >
                                -
                              </button>
                              <span className="px-1.5 font-mono text-xs font-semibold text-[#F2F1EE]">
                                {slot.quantity}x
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(cat, slot.quantity + 1)}
                                className="px-2 py-1 text-xs text-[#F2F1EE]/60 hover:text-white cursor-pointer"
                                aria-label="Tambah kit RAM"
                              >
                                +
                              </button>
                            </div>
                          )}

                          <div className="text-right min-w-[104px]">
                            <div className="font-mono text-sm font-bold text-[#F2F1EE]">
                              {formatIDR(slot.component.price * slot.quantity)}
                            </div>
                            <div className="font-mono text-[10px] text-[#F2F1EE]/40">
                              {cat === 'PSU'
                                ? `Maks ${slot.component.specs.wattage_capacity || 0}W`
                                : slot.component.wattage > 0
                                ? `${slot.component.wattage * slot.quantity}W TDP`
                                : '0W'}
                            </div>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              id={`builder-change-${cat.toLowerCase()}`}
                              onClick={() => setActiveCategoryModal(cat)}
                              className="border border-white/[0.14] px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#F2F1EE]/80 hover:border-[#2D81FF] hover:text-white cursor-pointer"
                            >
                              Ganti
                            </button>
                            <button
                              type="button"
                              id={`builder-remove-${cat.toLowerCase()}`}
                              onClick={() => removeComponent(cat)}
                              className="p-1.5 text-[#F2F1EE]/40 hover:text-rose-400 cursor-pointer"
                              aria-label={`Hapus ${meta.shortLabel}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          id={`builder-pick-${cat.toLowerCase()}`}
                          onClick={() => setActiveCategoryModal(cat)}
                          className="inline-flex items-center gap-1.5 border border-[#2D81FF]/45 bg-[#2D81FF]/10 px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#74AAFF] hover:bg-[#2D81FF] hover:text-white transition-colors cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Pilih</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Slim Budget Breakdown Strip */}
          {budgetBreakdown.length > 0 && (
            <div className="border border-white/[0.09] bg-[#0B0E14] p-4 space-y-3">
              <div className="flex items-center justify-between font-mono text-[10px] font-semibold uppercase tracking-[0.14em]">
                <span className="inline-flex items-center gap-1.5 text-[#F2F1EE]/75">
                  <PieChart className="h-3.5 w-3.5 text-[#74AAFF]" />
                  Proporsi Anggaran
                </span>
                <span className="text-[#F2F1EE]/45">{formatIDR(totalPrice)}</span>
              </div>

              <div className="flex h-2 w-full overflow-hidden bg-white/[0.06] gap-0.5">
                {budgetBreakdown.map((slice) => (
                  <div
                    key={slice.category}
                    className={`h-full transition-all duration-500 ${slice.colorClass}`}
                    style={{ width: `${slice.percent}%` }}
                    title={`${slice.label}: ${formatIDR(slice.amount)} (${slice.percent}%)`}
                  />
                ))}
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-1.5 font-mono text-[11px]">
                {budgetBreakdown.map((slice) => (
                  <div key={slice.category} className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 ${slice.colorClass}`} />
                    <span className="text-[#F2F1EE]/60">{slice.label}</span>
                    <span className="font-bold text-[#F2F1EE]">{slice.percent}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* =================================================================
            RIGHT COLUMN: COMPACT PINNED TABBED INSPECTOR (Fits in 1 Screen!)
            ================================================================= */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-4 lg:sticky lg:top-20">
          {/* Sleek Export & Share Action Strip */}
          <div className="border border-white/[0.1] bg-[#0B0E14] p-3 space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                id="builder-export-png-btn"
                onClick={() => setExportModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 bg-[#F2F1EE] py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#08090C] hover:bg-[#2D81FF] hover:text-white transition-colors cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>PNG</span>
              </button>

              <button
                type="button"
                id="builder-export-pdf-btn"
                onClick={() =>
                  exportBuildToPdf({
                    title: buildTitle,
                    selections,
                    compatibility,
                    bottleneck,
                    shareUrl: sharedSlug
                      ? `${window.location.origin}/build/${sharedSlug}`
                      : undefined,
                  })
                }
                className="inline-flex items-center justify-center gap-1.5 border border-white/[0.14] bg-white/[0.02] py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#F2F1EE] hover:border-[#2D81FF] transition-colors cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-[#74AAFF]" />
                <span>PDF</span>
              </button>

              <button
                type="button"
                id="builder-save-share-link-btn"
                disabled={savingShareLink}
                onClick={handleSaveShareableLink}
                className="inline-flex items-center justify-center gap-1.5 border border-white/[0.14] bg-white/[0.02] py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#F2F1EE] hover:border-[#2D81FF] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5 text-[#74AAFF]" />
                <span>{savingShareLink ? '...' : 'Share'}</span>
              </button>
            </div>

            {sharedSlug && (
              <div className="flex items-center justify-between gap-2 border border-emerald-500/30 bg-emerald-500/[0.08] px-2.5 py-1.5 font-mono text-[11px]">
                <span className="truncate text-emerald-300">/build/{sharedSlug}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/build/${sharedSlug}`;
                      navigator.clipboard?.writeText(url);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2500);
                    }}
                    className="px-1.5 py-0.5 border border-white/15 text-[10px] text-white hover:border-white/40 cursor-pointer"
                  >
                    {copiedLink ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  </button>
                  <Link
                    href={`/build/${sharedSlug}`}
                    prefetch={false}
                    className="inline-flex items-center gap-1 text-[10px] font-bold text-[#74AAFF] hover:text-white"
                  >
                    <span>Buka</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Tabbed Inspector Panel */}
          <div className="border border-white/[0.1] bg-[#0B0E14]">
            {/* Tab Bar */}
            <div className="grid grid-cols-3 border-b border-white/[0.09] bg-[#07090F]">
              <button
                type="button"
                onClick={() => setActiveTab('skema')}
                className={`flex items-center justify-center gap-1.5 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'skema'
                    ? 'border-[#2D81FF] text-[#F2F1EE] bg-[#0B0E14]'
                    : 'border-transparent text-[#F2F1EE]/45 hover:text-white'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Skema</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('cek')}
                className={`flex items-center justify-center gap-1.5 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'cek'
                    ? 'border-[#2D81FF] text-[#F2F1EE] bg-[#0B0E14]'
                    : 'border-transparent text-[#F2F1EE]/45 hover:text-white'
                }`}
              >
                <Ruler className="h-3.5 w-3.5" />
                <span>Cek</span>
                {issueCount > 0 && (
                  <span
                    className={`px-1 text-[9px] font-bold ${
                      hasErrors
                        ? 'bg-rose-500/25 text-rose-300'
                        : 'bg-amber-500/25 text-amber-300'
                    }`}
                  >
                    {issueCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('performa')}
                className={`flex items-center justify-center gap-1.5 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] border-b-2 transition-colors cursor-pointer ${
                  activeTab === 'performa'
                    ? 'border-[#2D81FF] text-[#F2F1EE] bg-[#0B0E14]'
                    : 'border-transparent text-[#F2F1EE]/45 hover:text-white'
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                <span>FPS &amp; Skor</span>
              </button>
            </div>

            {/* Active Tab Content */}
            <div className="p-4 sm:p-5">
              {/* TAB 1: INTERACTIVE SCHEMATIC */}
              {activeTab === 'skema' && (
                <RigBlueprintVisualizer
                  selections={selections}
                  compatibility={compatibility}
                  onSelectCategory={(cat) => {
                    if (cat === 'Storage') setStorageEditSlotIndex(undefined);
                    setActiveCategoryModal(cat);
                  }}
                />
              )}

              {/* TAB 2: COMPATIBILITY & CLEARANCE */}
              {activeTab === 'cek' && (
                <div className="space-y-4">
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                      <span className="text-[#F2F1EE]/55">Socket CPU ↔ Mobo</span>
                      <span className="font-mono font-semibold">
                        {selections.CPU && selections.Motherboard ? (
                          compatibility.physicalChecks.socketMatch ? (
                            <span className="text-emerald-400">
                              {selections.CPU.component.specs.socket} ✓
                            </span>
                          ) : (
                            <span className="text-rose-400">
                              {selections.CPU.component.specs.socket} ≠{' '}
                              {selections.Motherboard.component.specs.socket} ✗
                            </span>
                          )
                        ) : (
                          <span className="text-[#F2F1EE]/30">—</span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                      <span className="text-[#F2F1EE]/55">Memori RAM ↔ Mobo</span>
                      <span className="font-mono font-semibold">
                        {selections.RAM && selections.Motherboard ? (
                          compatibility.physicalChecks.ddrMatch &&
                          compatibility.physicalChecks.ramSlotFit ? (
                            <span className="text-emerald-400">
                              {selections.RAM.component.specs.ddr_type} (
                              {(selections.RAM.component.specs.modules || 2) *
                                selections.RAM.quantity}
                              /{selections.Motherboard.component.specs.ram_slots} slot) ✓
                            </span>
                          ) : (
                            <span className="text-rose-400">Konflik ✗</span>
                          )
                        ) : (
                          <span className="text-[#F2F1EE]/30">—</span>
                        )}
                      </span>
                    </div>

                    {gpuLen > 0 && maxGpuLen > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-[#F2F1EE]/55">Panjang GPU</span>
                          <span className={gpuLen <= maxGpuLen ? 'text-emerald-400' : 'text-rose-400'}>
                            {gpuLen} / {maxGpuLen}mm
                          </span>
                        </div>
                        <div className="h-1 bg-white/[0.08]">
                          <div
                            className={`h-full ${gpuLen <= maxGpuLen ? 'bg-emerald-400' : 'bg-rose-500'}`}
                            style={{ width: `${Math.min(100, Math.round((gpuLen / maxGpuLen) * 100))}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {coolerHeight > 0 && maxCoolerHeight > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-[#F2F1EE]/55">Tinggi Cooler</span>
                          <span className={coolerHeight <= maxCoolerHeight ? 'text-emerald-400' : 'text-rose-400'}>
                            {coolerHeight} / {maxCoolerHeight}mm
                          </span>
                        </div>
                        <div className="h-1 bg-white/[0.08]">
                          <div
                            className={`h-full ${coolerHeight <= maxCoolerHeight ? 'bg-[#2D81FF]' : 'bg-rose-500'}`}
                            style={{ width: `${Math.min(100, Math.round((coolerHeight / maxCoolerHeight) * 100))}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {compatibility.estimatedWattage > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-[#F2F1EE]/55 inline-flex items-center gap-1">
                            <Zap className="h-3 w-3 text-amber-400" /> Beban Daya
                          </span>
                          <span className="text-amber-400 font-semibold">
                            {compatibility.estimatedWattage}W
                            {compatibility.psuCapacityWattage > 0
                              ? ` / ${compatibility.psuCapacityWattage}W`
                              : ` (Rec. ${compatibility.recommendedPsuWattage}W)`}
                          </span>
                        </div>
                        {compatibility.psuCapacityWattage > 0 && (
                          <div className="h-1 bg-white/[0.08]">
                            <div
                              className={`h-full ${
                                compatibility.psuCapacityWattage >= compatibility.estimatedWattage * 1.2
                                  ? 'bg-emerald-400'
                                  : compatibility.psuCapacityWattage >= compatibility.estimatedWattage
                                  ? 'bg-amber-400'
                                  : 'bg-rose-500'
                              }`}
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.round(
                                    (compatibility.estimatedWattage / compatibility.psuCapacityWattage) * 100
                                  )
                                )}%`,
                              }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Issue Callouts */}
                  {compatibility.issues.length === 0 ? (
                    <div className="flex items-start gap-2.5 border border-emerald-500/25 bg-emerald-500/[0.07] p-3 text-xs text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                      <span>
                        {hasAnyComponent
                          ? 'Semua komponen lolos cek socket, memori, ukuran fisik (mm), dan margin daya.'
                          : 'Mulai pilih komponen di sebelah kiri untuk melihat hasil validasi.'}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {compatibility.issues.map((issue) => (
                        <div
                          key={issue.id}
                          className={`border p-3 text-xs ${
                            issue.severity === 'error'
                              ? 'border-rose-500/40 bg-rose-500/[0.08] text-rose-200'
                              : issue.severity === 'warning'
                              ? 'border-amber-500/40 bg-amber-500/[0.08] text-amber-200'
                              : 'border-[#2D81FF]/35 bg-[#2D81FF]/[0.08] text-[#CFE2FF]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 font-bold">
                            {issue.severity === 'error' ? (
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                            ) : issue.severity === 'warning' ? (
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                            ) : (
                              <Info className="h-3.5 w-3.5 shrink-0 text-[#74AAFF]" />
                            )}
                            <span>{issue.title}</span>
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed opacity-85">
                            {issue.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: FPS & BOTTLENECK */}
              {activeTab === 'performa' && (
                <div className="space-y-4">
                  {/* Resolution Switcher */}
                  <div className="grid grid-cols-2 gap-1.5">
                    {RESOLUTIONS.map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setTargetResolution(res)}
                        className={`border px-2 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                          targetResolution === res
                            ? 'border-[#2D81FF] bg-[#2D81FF] text-white'
                            : 'border-white/[0.1] text-[#F2F1EE]/55 hover:text-white'
                        }`}
                      >
                        {res === 'Produktivitas / Workstation'
                          ? 'Workstation'
                          : res.replace(' Gaming', '')}
                      </button>
                    ))}
                  </div>

                  {/* Compact Bottleneck Radial Readout */}
                  <div className="flex items-center gap-4 border border-white/[0.08] bg-[#070A10] p-3">
                    <div className="relative h-20 w-20 shrink-0">
                      <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                        <circle
                          cx="50"
                          cy="50"
                          r="42"
                          stroke="rgba(242,241,238,0.08)"
                          strokeWidth="6"
                          fill="none"
                        />
                        <circle
                          cx="50"
                          cy="50"
                          r="42"
                          stroke={ringColor}
                          strokeWidth="6"
                          fill="none"
                          strokeDasharray={circumference}
                          strokeDashoffset={
                            bottleneck.limiter === 'Incomplete' ? circumference : strokeDashoffset
                          }
                          className="transition-all duration-500"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-mono text-base font-bold text-[#F2F1EE]">
                          {bottleneck.limiter === 'Incomplete' ? '—' : `${bottleneck.percentage}%`}
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase" style={{ color: ringColor }}>
                        <Gauge className="h-3 w-3" />
                        <span>{bottleneck.severity}</span>
                      </div>
                      <div className="text-xs font-semibold text-[#F2F1EE] line-clamp-2">
                        {bottleneck.headline}
                      </div>
                      <div className="font-mono text-[10px] text-[#F2F1EE]/45">
                        CPU {bottleneck.cpuScore} • GPU {bottleneck.gpuScore}
                      </div>
                    </div>
                  </div>

                  {/* Game FPS Bars */}
                  {fpsEstimates.length === 0 ? (
                    <div className="border border-dashed border-white/[0.12] p-4 text-center text-xs text-[#F2F1EE]/45">
                      Pilih <strong>CPU</strong> &amp; <strong>GPU</strong> untuk melihat estimasi FPS game.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {fpsEstimates.map((game) => {
                        const pct = Math.min(100, Math.round((game.fps / game.maxBarFps) * 100));
                        return (
                          <div key={game.id} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-[#F2F1EE]/80 font-medium truncate">
                                {game.title}
                              </span>
                              <span className="font-mono font-bold text-[#F2F1EE]">
                                ~{game.fps} FPS
                              </span>
                            </div>
                            <div className="h-1 bg-white/[0.08]">
                              <div
                                className="h-full transition-all duration-500"
                                style={{
                                  width: `${pct}%`,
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
                  )}

                  {bottleneck.limiter !== 'Incomplete' && (
                    <p className="border-t border-white/[0.06] pt-2.5 text-[11px] leading-relaxed text-[#74AAFF]">
                      {bottleneck.recommendation}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/[0.1] bg-[#08090C]/95 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span
                className={`h-2 w-2 rounded-full ${
                  compatibility.status === 'Aman'
                    ? 'bg-emerald-400'
                    : hasWarnings
                    ? 'bg-amber-400'
                    : 'bg-rose-500'
                }`}
              />
              <span className="text-[#F2F1EE]/70">
                {compatibility.status} • {compatibility.estimatedWattage}W
              </span>
            </div>
            <div className="font-mono text-base font-bold text-[#F2F1EE]">
              {formatIDR(totalPrice)}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="bg-[#F2F1EE] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#08090C]"
          >
            Ekspor
          </button>
        </div>
      </div>

      {/* Modals */}
      <ComponentPickerModal
        isOpen={activeCategoryModal !== null}
        category={activeCategoryModal}
        catalog={catalog}
        selections={selections}
        smartFilterEnabled={smartFilterEnabled}
        onToggleSmartFilter={setSmartFilterEnabled}
        onSelect={(comp) => {
          selectComponent(comp, storageEditSlotIndex);
          setSharedSlug(null);
          showToast(`${comp.name} ditambahkan.`);
        }}
        onClose={() => {
          setActiveCategoryModal(null);
          setStorageEditSlotIndex(undefined);
        }}
      />

      <AutoBuildModal
        isOpen={autoBuildOpen}
        catalog={catalog}
        onApplyBuild={(newSelections, title, resolution) => {
          loadSelections(newSelections, title, resolution);
          setSharedSlug(null);
          showToast(`Rakitan "${title}" diterapkan!`);
        }}
        onClose={() => setAutoBuildOpen(false)}
      />

      <BuildCardExportModal
        isOpen={exportModalOpen}
        title={buildTitle}
        selections={selections}
        compatibility={compatibility}
        bottleneck={bottleneck}
        shareUrl={
          sharedSlug ? `${window.location.origin}/build/${sharedSlug}` : undefined
        }
        onClose={() => setExportModalOpen(false)}
      />
    </div>
  );
}
