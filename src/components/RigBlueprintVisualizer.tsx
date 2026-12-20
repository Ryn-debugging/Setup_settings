'use client';

import React from 'react';
import {
  BuildSelections,
  CompatibilityReport,
  ComponentCategory,
} from '@/types/pc';
import { calculateBuildRating } from '@/lib/fps-estimator';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react';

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
      return 'border-rose-500/75 bg-rose-500/12 text-rose-200 hover:bg-rose-500/20';
    }
    if (state === 'warning') {
      return 'border-amber-500/65 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20';
    }
    if (state === 'filled') {
      return 'border-[#2D81FF]/55 bg-[#2D81FF]/[0.11] text-[#F2F1EE] hover:border-[#2D81FF] hover:bg-[#2D81FF]/20';
    }
    return 'border-dashed border-white/[0.16] bg-white/[0.02] text-[#F2F1EE]/45 hover:border-[#2D81FF]/60 hover:text-[#F2F1EE] hover:bg-white/[0.05]';
  };

  const gpuLen = Number(selections.GPU?.component.specs.length_mm || 0);
  const maxGpuLen = Number(selections.Case?.component.specs.max_gpu_mm || 360);
  const gpuWidthPercent =
    gpuLen > 0 ? Math.min(100, Math.max(52, Math.round((gpuLen / maxGpuLen) * 100))) : 82;

  return (
    <div className="space-y-4">
      {/* Compact Score & Completion Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#74AAFF]">
            Skor Performa Rig
          </div>
          <div className="font-archivo text-sm font-bold text-[#F2F1EE] truncate mt-0.5">
            {rating.tierLabel}
          </div>
        </div>
        <div className="flex items-baseline gap-1 shrink-0">
          <span className="font-mono text-2xl font-bold text-[#F2F1EE]">
            {rating.overallScore > 0 ? rating.overallScore : '—'}
          </span>
          <span className="font-mono text-xs text-[#F2F1EE]/40">/100</span>
        </div>
      </div>

      {/* Slim Completion Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[10px] text-[#F2F1EE]/50">
          <span>KELENGKAPAN</span>
          <span className="text-[#F2F1EE]/85 font-semibold">
            {rating.completedSlots}/{rating.totalSlots} SLOT ({rating.completionPercent}%)
          </span>
        </div>
        <div className="h-1 w-full bg-white/[0.08] overflow-hidden">
          <div
            className="h-full bg-[#2D81FF] transition-all duration-500"
            style={{
              width: `${rating.completionPercent}%`,
              backgroundColor: rating.completionPercent === 100 ? '#34d399' : '#2D81FF',
            }}
          />
        </div>
      </div>

      {/* Interactive PC Chassis Blueprint Frame */}
      <div className="border border-white/[0.1] bg-[#06080D] p-3">
        {/* Top Case Selector */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectCategory('Case')}
            className={`inline-flex items-center gap-1.5 border px-2 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${getZoneClasses(
              'Case'
            )}`}
            title="Klik untuk memilih atau mengganti Casing"
          >
            <span className="opacity-65">CASE</span>
            <span className="max-w-[160px] truncate">
              {selections.Case ? selections.Case.component.name : '+ Pilih Casing'}
            </span>
          </button>
          <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#F2F1EE]/40 shrink-0">
            {selections.Case?.component.specs.max_gpu_mm
              ? `MAX ${selections.Case.component.specs.max_gpu_mm}MM`
              : 'ATX TOWER'}
          </span>
        </div>

        {/* Interior Grid */}
        <div className="grid grid-cols-12 gap-2 border border-white/[0.07] bg-[#0A0D14] p-2">
          {/* Main Chamber */}
          <div className="col-span-10 space-y-2">
            {/* Motherboard Tray */}
            <div className="border border-white/[0.07] bg-[#070A10] p-2 space-y-2">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onSelectCategory('Motherboard')}
                  className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${getZoneClasses(
                    'Motherboard'
                  )}`}
                >
                  <span>MOBO</span>
                  {selections.Motherboard && (
                    <span className="text-[#74AAFF]">
                      {selections.Motherboard.component.specs.chipset ||
                        selections.Motherboard.component.specs.socket}
                    </span>
                  )}
                </button>
                {selections.Motherboard ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Plus className="h-3 w-3 text-[#F2F1EE]/35" />
                )}
              </div>

              {/* CPU + Cooler + RAM */}
              <div className="grid grid-cols-12 gap-1.5">
                <button
                  type="button"
                  onClick={() => onSelectCategory('CPU')}
                  className={`col-span-4 flex flex-col justify-between border p-1.5 text-left transition-colors cursor-pointer ${getZoneClasses(
                    'CPU'
                  )}`}
                >
                  <span className="font-mono text-[9px] font-bold opacity-65">CPU</span>
                  <span className="mt-1 truncate text-[10px] font-semibold">
                    {selections.CPU
                      ? selections.CPU.component.name.replace(/^(AMD|Intel)\s+/i, '')
                      : '+ Pilih'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectCategory('Cooler')}
                  className={`col-span-4 flex flex-col justify-between border p-1.5 text-left transition-colors cursor-pointer ${getZoneClasses(
                    'Cooler'
                  )}`}
                >
                  <span className="font-mono text-[9px] font-bold opacity-65">COOLER</span>
                  <span className="mt-1 truncate text-[10px] font-semibold">
                    {selections.Cooler
                      ? selections.Cooler.component.specs.cooler_type === 'AIO Liquid Cooler'
                        ? `AIO ${selections.Cooler.component.specs.radiator_size_mm || 240}mm`
                        : `${selections.Cooler.component.specs.height_mm || 155}mm`
                      : '+ Pilih'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectCategory('RAM')}
                  className={`col-span-4 flex flex-col justify-between border p-1.5 text-left transition-colors cursor-pointer ${getZoneClasses(
                    'RAM'
                  )}`}
                >
                  <span className="font-mono text-[9px] font-bold opacity-65">RAM</span>
                  <span className="mt-1 truncate font-mono text-[10px] font-semibold">
                    {selections.RAM
                      ? `${Number(selections.RAM.component.specs.capacity_gb || 16) * selections.RAM.quantity}GB`
                      : '+ Pilih'}
                  </span>
                </button>
              </div>

              {/* Storage Strip */}
              <button
                type="button"
                onClick={() => onSelectCategory('Storage')}
                className={`flex w-full items-center justify-between border px-2 py-1.5 text-left transition-colors cursor-pointer ${getZoneClasses(
                  'Storage'
                )}`}
              >
                <span className="font-mono text-[9px] font-bold opacity-70">
                  M.2 / DRIVE ({selections.Storage.length})
                </span>
                <span className="truncate font-mono text-[10px] font-semibold max-w-[140px]">
                  {selections.Storage.length > 0
                    ? selections.Storage[0].component.name
                    : '+ Tambah'}
                </span>
              </button>

              {/* Dynamic Width GPU Bar */}
              <button
                type="button"
                onClick={() => onSelectCategory('GPU')}
                style={{ width: `${gpuWidthPercent}%` }}
                className={`flex items-center justify-between border px-2 py-2 text-left transition-all duration-300 cursor-pointer ${getZoneClasses(
                  'GPU'
                )}`}
              >
                <div className="min-w-0">
                  <div className="font-mono text-[9px] font-bold opacity-70">
                    GPU {gpuLen > 0 ? `• ${gpuLen}mm` : ''}
                  </div>
                  <div className="truncate text-[10px] font-bold">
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

            {/* PSU Shroud */}
            <button
              type="button"
              onClick={() => onSelectCategory('PSU')}
              className={`flex w-full items-center justify-between border px-2.5 py-2 text-left transition-colors cursor-pointer ${getZoneClasses(
                'PSU'
              )}`}
            >
              <div className="min-w-0">
                <span className="font-mono text-[9px] font-bold opacity-65">PSU SHROUD</span>
                <div className="truncate text-[10px] font-semibold">
                  {selections.PSU
                    ? `${selections.PSU.component.specs.wattage_capacity || 0}W ${selections.PSU.component.specs.efficiency_rating || ''}`
                    : '+ Pilih Power Supply'}
                </div>
              </div>
              <div className="font-mono text-[10px] shrink-0 ml-2">
                <span className="font-bold text-amber-400">
                  {compatibility.estimatedWattage}W
                </span>
              </div>
            </button>
          </div>

          {/* Airflow Fans Indicator */}
          <div className="col-span-2 flex flex-col justify-between items-center border border-white/[0.06] bg-[#070A10] py-3 px-1">
            {[0, 1, 2].map((fan) => (
              <div
                key={fan}
                className={`h-7 w-7 rounded-full border flex items-center justify-center ${
                  selections.Case
                    ? 'border-[#2D81FF]/45 bg-[#2D81FF]/10'
                    : 'border-white/[0.09] bg-white/[0.02]'
                }`}
              >
                <div
                  className={`h-2 w-2 rounded-full ${
                    selections.Case ? 'bg-[#74AAFF]' : 'bg-white/20'
                  }`}
                />
              </div>
            ))}
            <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-[#F2F1EE]/30 [writing-mode:vertical-rl] rotate-180">
              AIR
            </span>
          </div>
        </div>

        <p className="mt-2.5 text-center font-mono text-[10px] text-[#F2F1EE]/40">
          Klik bagian sasis mana pun untuk memilih / mengganti part
        </p>
      </div>
    </div>
  );
}
