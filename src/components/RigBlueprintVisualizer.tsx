'use client';

import React from 'react';
import {
  BuildSelections,
  CompatibilityReport,
  ComponentCategory,
} from '@/types/pc';
import { calculateBuildRating } from '@/lib/fps-estimator';
import { CheckCircle2, AlertTriangle, Plus } from 'lucide-react';

interface RigBlueprintVisualizerProps {
  selections: BuildSelections;
  compatibility: CompatibilityReport;
  onSelectCategory: (category: ComponentCategory) => void;
}

export function RigBlueprintVisualizer({
  selections,
  compatibility,
  onSelectCategory,
}: RigBlueprintVisualizerProps) {
  const rating = calculateBuildRating(selections);

  const hasConflict = (cat: ComponentCategory) =>
    compatibility.issues.some(
      (i) => i.severity === 'error' && i.affectedCategories.includes(cat)
    );

  const hasWarning = (cat: ComponentCategory) =>
    compatibility.issues.some(
      (i) => i.severity === 'warning' && i.affectedCategories.includes(cat)
    );

  const slotState = (cat: ComponentCategory) => {
    const filled =
      cat === 'Storage' ? selections.Storage.length > 0 : Boolean(selections[cat]);
    if (hasConflict(cat)) return 'error';
    if (hasWarning(cat)) return 'warning';
    return filled ? 'filled' : 'empty';
  };

  const getZoneClasses = (cat: ComponentCategory) => {
    const state = slotState(cat);
    if (state === 'error') {
      return 'border-rose-500/70 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25';
    }
    if (state === 'warning') {
      return 'border-amber-500/60 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20';
    }
    if (state === 'filled') {
      return 'border-sky-400/45 bg-sky-500/12 text-sky-100 hover:border-sky-400/80 hover:bg-sky-500/20';
    }
    return 'border-dashed border-slate-700/90 bg-slate-900/40 text-slate-400 hover:border-sky-500/50 hover:text-slate-200 hover:bg-slate-800/50';
  };

  const gpuLen = Number(selections.GPU?.component.specs.length_mm || 0);
  const maxGpuLen = Number(selections.Case?.component.specs.max_gpu_mm || 360);
  const gpuWidthPercent = gpuLen > 0 ? Math.min(100, Math.max(48, Math.round((gpuLen / maxGpuLen) * 100))) : 78;

  return (
    <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header: Rating & Completion */}
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] pb-3.5">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-400">
            Visualisasi Sasis Interaktif
          </span>
          <div className="mt-0.5 flex items-center gap-2">
            <h2 className="font-display text-sm font-bold text-slate-100">
              {rating.tierLabel}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {rating.overallScore > 0 && (
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Skor Rig
              </div>
              <div className="font-mono text-base font-bold text-sky-400">
                {rating.overallScore}
                <span className="text-xs font-normal text-slate-500">/100</span>
              </div>
            </div>
          )}
          <div className="rounded-lg border border-white/[0.08] bg-slate-950/70 px-2.5 py-1.5 text-center">
            <div className="font-mono text-xs font-bold text-slate-100">
              {rating.completedSlots}/{rating.totalSlots}
            </div>
            <div className="text-[9px] uppercase tracking-wider text-slate-400">
              Slot
            </div>
          </div>
        </div>
      </div>

      {/* Build Completion Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-slate-400">Kelengkapan Rakitan</span>
          <span className="font-mono font-semibold text-slate-200">
            {rating.completionPercent}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800/90">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-500"
            style={{ width: `${rating.completionPercent}%` }}
          />
        </div>
      </div>

      {/* Interactive PC Case Interior Schematic */}
      <div className="relative rounded-xl border border-white/[0.08] bg-[#070A11] p-3.5 shadow-inner">
        {/* Top Case Bar (Click to pick Case) */}
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectCategory('Case')}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-mono font-semibold transition-all cursor-pointer ${getZoneClasses(
              'Case'
            )}`}
            title="Klik untuk memilih atau mengganti Casing"
          >
            <span>CASING:</span>
            <span className="max-w-[165px] truncate">
              {selections.Case ? selections.Case.component.name : 'Pilih Casing'}
            </span>
          </button>
          <span className="font-mono text-[10px] text-slate-500">
            {selections.Case?.component.specs.max_gpu_mm
              ? `Max GPU ${selections.Case.component.specs.max_gpu_mm}mm`
              : 'ATX Mid-Tower'}
          </span>
        </div>

        {/* Interior Chassis Frame */}
        <div className="grid grid-cols-12 gap-2.5 rounded-lg border border-slate-800/90 bg-[#0A0F19] p-2.5">
          {/* Main Chamber (Motherboard + CPU/Cooler + RAM + GPU + M.2) */}
          <div className="col-span-10 space-y-2">
            {/* Motherboard Tray Container */}
            <div className="rounded-lg border border-white/[0.06] bg-slate-950/60 p-2 space-y-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onSelectCategory('Motherboard')}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-mono font-semibold transition-all cursor-pointer ${getZoneClasses(
                    'Motherboard'
                  )}`}
                >
                  <span>MOBO</span>
                  {selections.Motherboard && (
                    <span className="opacity-80">
                      • {selections.Motherboard.component.specs.chipset || selections.Motherboard.component.specs.socket}
                    </span>
                  )}
                </button>
                {selections.Motherboard ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Plus className="h-3 w-3 text-slate-500" />
                )}
              </div>

              {/* Upper Row: Cooler + CPU + RAM */}
              <div className="grid grid-cols-12 gap-1.5">
                {/* Cooler & CPU Stack */}
                <div className="col-span-8 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectCategory('CPU')}
                    className={`flex flex-col justify-between rounded-md border p-2 text-left transition-all cursor-pointer ${getZoneClasses(
                      'CPU'
                    )}`}
                  >
                    <span className="font-mono text-[9px] font-bold uppercase opacity-75">
                      CPU
                    </span>
                    <span className="mt-1 truncate text-[10px] font-semibold">
                      {selections.CPU
                        ? selections.CPU.component.name.replace(/^(AMD|Intel)\s+/i, '')
                        : '+ Pilih CPU'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectCategory('Cooler')}
                    className={`flex flex-col justify-between rounded-md border p-2 text-left transition-all cursor-pointer ${getZoneClasses(
                      'Cooler'
                    )}`}
                  >
                    <span className="font-mono text-[9px] font-bold uppercase opacity-75">
                      COOLER
                    </span>
                    <span className="mt-1 truncate text-[10px] font-semibold">
                      {selections.Cooler
                        ? selections.Cooler.component.specs.cooler_type === 'AIO Liquid Cooler'
                          ? `AIO ${selections.Cooler.component.specs.radiator_size_mm || 240}mm`
                          : `Air ${selections.Cooler.component.specs.height_mm || 155}mm`
                        : '+ Cooler'}
                    </span>
                  </button>
                </div>

                {/* RAM DIMM Slots */}
                <button
                  type="button"
                  onClick={() => onSelectCategory('RAM')}
                  className={`col-span-4 flex flex-col justify-between rounded-md border p-2 text-left transition-all cursor-pointer ${getZoneClasses(
                    'RAM'
                  )}`}
                >
                  <span className="font-mono text-[9px] font-bold uppercase opacity-75">
                    RAM
                  </span>
                  <span className="mt-1 truncate font-mono text-[10px] font-semibold">
                    {selections.RAM
                      ? `${Number(selections.RAM.component.specs.capacity_gb || 16) * selections.RAM.quantity}GB ${selections.RAM.component.specs.ddr_type || ''}`
                      : '+ RAM'}
                  </span>
                </button>
              </div>

              {/* Storage M.2 Strip */}
              <button
                type="button"
                onClick={() => onSelectCategory('Storage')}
                className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left transition-all cursor-pointer ${getZoneClasses(
                  'Storage'
                )}`}
              >
                <span className="font-mono text-[9px] font-bold uppercase opacity-80">
                  M.2 / STORAGE ({selections.Storage.length})
                </span>
                <span className="truncate font-mono text-[10px] font-semibold max-w-[150px]">
                  {selections.Storage.length > 0
                    ? selections.Storage[0].component.name
                    : '+ Tambah SSD / HDD'}
                </span>
              </button>

              {/* GPU PCIe Card Bar (Width dynamically mirrors length vs Case!) */}
              <div className="pt-0.5">
                <button
                  type="button"
                  onClick={() => onSelectCategory('GPU')}
                  style={{ width: `${gpuWidthPercent}%` }}
                  className={`flex items-center justify-between rounded-md border px-2.5 py-2 text-left transition-all duration-300 cursor-pointer ${getZoneClasses(
                    'GPU'
                  )}`}
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[9px] font-bold uppercase opacity-75">
                      GPU {gpuLen > 0 ? `• ${gpuLen}mm` : ''}
                    </div>
                    <div className="truncate text-[11px] font-bold">
                      {selections.GPU
                        ? selections.GPU.component.name
                        : '+ Pilih Graphics Card'}
                    </div>
                  </div>
                  {hasConflict('GPU') && (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400 ml-1" />
                  )}
                </button>
              </div>
            </div>

            {/* Bottom PSU Shroud */}
            <button
              type="button"
              onClick={() => onSelectCategory('PSU')}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-all cursor-pointer ${getZoneClasses(
                'PSU'
              )}`}
            >
              <div>
                <span className="font-mono text-[9px] font-bold uppercase opacity-75">
                  PSU SHROUD
                </span>
                <div className="text-[11px] font-semibold">
                  {selections.PSU
                    ? `${selections.PSU.component.specs.wattage_capacity || 0}W ${selections.PSU.component.specs.efficiency_rating || ''}`
                    : '+ Pilih Power Supply'}
                </div>
              </div>
              <div className="text-right font-mono text-[10px]">
                <span className="text-amber-400 font-bold">
                  {compatibility.estimatedWattage}W
                </span>
                <span className="text-slate-500"> beban</span>
              </div>
            </button>
          </div>

          {/* Right Front Intake Mesh Strip (decorative airflow cue) */}
          <div className="col-span-2 flex flex-col justify-between rounded-lg border border-white/[0.05] bg-slate-950/80 py-3 px-1.5 items-center">
            {[0, 1, 2].map((fan) => (
              <div
                key={fan}
                className={`h-8 w-8 rounded-full border flex items-center justify-center transition-colors ${
                  selections.Case
                    ? 'border-sky-500/35 bg-sky-500/10'
                    : 'border-slate-800 bg-slate-900/50'
                }`}
              >
                <div
                  className={`h-2.5 w-2.5 rounded-full ${
                    selections.Case ? 'bg-sky-400/70' : 'bg-slate-700'
                  }`}
                />
              </div>
            ))}
            <span className="font-mono text-[8px] uppercase tracking-widest text-slate-500 [writing-mode:vertical-rl] rotate-180">
              AIRFLOW
            </span>
          </div>
        </div>

        <p className="mt-2.5 text-center text-[11px] text-slate-500">
          Klik bagian mana saja di dalam sasis untuk memilih atau mengganti komponen.
        </p>
      </div>
    </div>
  );
}
