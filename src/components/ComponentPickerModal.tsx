'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Search,
  Filter,
  CheckCircle2,
  AlertTriangle,
  SlidersHorizontal,
  Plus,
} from 'lucide-react';
import {
  BuildSelections,
  CATEGORY_METADATA,
  ComponentCategory,
  PCComponent,
} from '@/types/pc';
import { checkCandidateCompatibility } from '@/lib/compatibility';
import { formatIDR, getComponentSpecBadges } from '@/lib/format';

interface ComponentPickerModalProps {
  isOpen: boolean;
  category: ComponentCategory | null;
  catalog: PCComponent[];
  selections: BuildSelections;
  smartFilterEnabled: boolean;
  onToggleSmartFilter: (enabled: boolean) => void;
  onSelect: (component: PCComponent) => void;
  onClose: () => void;
}

type SortOption = 'price-asc' | 'price-desc' | 'score-desc' | 'watt-asc';

export function ComponentPickerModal({
  isOpen,
  category,
  catalog,
  selections,
  smartFilterEnabled,
  onToggleSmartFilter,
  onSelect,
  onClose,
}: ComponentPickerModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortOption>('price-asc');

  // Reset filters when opening a different category
  useEffect(() => {
    setSearchQuery('');
    setSelectedBrand('ALL');
  }, [category, isOpen]);

  // Escape key closes modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const categoryItems = useMemo(() => {
    if (!category) return [];
    return catalog.filter((c) => c.category === category);
  }, [catalog, category]);

  const brands = useMemo(() => {
    const set = new Set<string>();
    categoryItems.forEach((c) => set.add(c.brand));
    return ['ALL', ...Array.from(set).sort()];
  }, [categoryItems]);

  const annotatedItems = useMemo(() => {
    return categoryItems.map((comp) => {
      const check = checkCandidateCompatibility(comp, selections);
      return {
        component: comp,
        compatible: check.compatible,
        reasons: check.reasons,
      };
    });
  }, [categoryItems, selections]);

  const filteredItems = useMemo(() => {
    return annotatedItems
      .filter((entry) => {
        if (smartFilterEnabled && !entry.compatible) {
          return false;
        }
        if (selectedBrand !== 'ALL' && entry.component.brand !== selectedBrand) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const specBadges = getComponentSpecBadges(entry.component).join(' ').toLowerCase();
          const matchName = entry.component.name.toLowerCase().includes(q);
          const matchBrand = entry.component.brand.toLowerCase().includes(q);
          const matchSpec = specBadges.includes(q);
          if (!matchName && !matchBrand && !matchSpec) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.compatible !== b.compatible) {
          return a.compatible ? -1 : 1;
        }
        switch (sortBy) {
          case 'price-asc':
            return a.component.price - b.component.price;
          case 'price-desc':
            return b.component.price - a.component.price;
          case 'score-desc':
            return b.component.performance_score - a.component.performance_score;
          case 'watt-asc':
            return a.component.wattage - b.component.wattage;
          default:
            return 0;
        }
      });
  }, [annotatedItems, smartFilterEnabled, selectedBrand, searchQuery, sortBy]);

  const hiddenBySmartFilterCount = useMemo(() => {
    return annotatedItems.filter((i) => !i.compatible).length;
  }, [annotatedItems]);

  if (!isOpen || !category) return null;

  const meta = CATEGORY_METADATA[category];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden border border-white/[0.14] bg-[#0A0D13] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/[0.09] px-5 py-4 bg-[#07090E]">
          <div>
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#74AAFF]">
              Komponen • {meta.shortLabel}
            </div>
            <h2
              id="picker-modal-title"
              className="font-archivo text-lg font-bold tracking-tight text-[#F2F1EE] mt-0.5"
            >
              Pilih {meta.label}
            </h2>
          </div>
          <button
            type="button"
            id="picker-modal-close"
            onClick={onClose}
            className="border border-white/[0.12] p-2 text-[#F2F1EE]/65 hover:border-white/35 hover:text-white cursor-pointer"
            aria-label="Tutup modal pemilihan komponen"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean Single-Row Filter Bar */}
        <div className="space-y-3 border-b border-white/[0.08] bg-[#080B10] px-5 py-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#F2F1EE]/40" />
              <input
                type="text"
                id="picker-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Cari ${meta.shortLabel}, chipset, socket...`}
                className="w-full border border-white/[0.12] bg-[#05070B] py-2 pl-9 pr-3 text-xs text-[#F2F1EE] placeholder-[#F2F1EE]/35 focus:border-[#2D81FF] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                id="picker-smart-filter-toggle"
                onClick={() => onToggleSmartFilter(!smartFilterEnabled)}
                className={`inline-flex items-center gap-1.5 border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors whitespace-nowrap cursor-pointer ${
                  smartFilterEnabled
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                    : 'border-white/[0.14] bg-white/[0.02] text-[#F2F1EE]/65 hover:text-white'
                }`}
              >
                <Filter className="h-3 w-3" />
                <span>{smartFilterEnabled ? 'Kompatibel Saja' : 'Semua Part'}</span>
              </button>

              <div className="relative flex items-center">
                <SlidersHorizontal className="pointer-events-none absolute left-2.5 h-3 w-3 text-[#F2F1EE]/40" />
                <select
                  id="picker-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="border border-white/[0.12] bg-[#05070B] py-2 pl-7 pr-3 font-mono text-[11px] text-[#F2F1EE] focus:border-[#2D81FF] focus:outline-none cursor-pointer"
                >
                  <option value="price-asc">Harga Termurah</option>
                  <option value="price-desc">Harga Tertinggi</option>
                  <option value="score-desc">Skor Tertinggi</option>
                  <option value="watt-asc">TDP Terendah</option>
                </select>
              </div>
            </div>
          </div>

          {/* Brand Filter Chips + Hidden Count */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {brands.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setSelectedBrand(b)}
                  className={`px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                    selectedBrand === b
                      ? 'bg-[#2D81FF] text-white'
                      : 'border border-white/[0.1] text-[#F2F1EE]/55 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {b === 'ALL' ? 'Semua' : b}
                </button>
              ))}
            </div>

            {hiddenBySmartFilterCount > 0 && (
              <div className="font-mono text-[10px] text-[#F2F1EE]/45">
                {smartFilterEnabled ? (
                  <>
                    <span className="text-amber-400">{hiddenBySmartFilterCount}</span> tidak cocok disembunyikan •{' '}
                    <button
                      type="button"
                      onClick={() => onToggleSmartFilter(false)}
                      className="text-[#74AAFF] underline hover:text-white cursor-pointer"
                    >
                      Lihat semua
                    </button>
                  </>
                ) : (
                  <span>{hiddenBySmartFilterCount} tidak kompatibel</span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Clean Scannable Rows */}
        <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <p className="text-sm font-medium text-[#F2F1EE]/75">
                Tidak ada {meta.shortLabel} yang sesuai filter.
              </p>
              {smartFilterEnabled && hiddenBySmartFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => onToggleSmartFilter(false)}
                  className="mt-3 border border-white/[0.16] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#74AAFF] hover:border-[#2D81FF] cursor-pointer"
                >
                  Tampilkan Semua ({hiddenBySmartFilterCount} part)
                </button>
              )}
            </div>
          ) : (
            filteredItems.map(({ component, compatible, reasons }) => {
              const badges = getComponentSpecBadges(component);
              return (
                <div
                  key={component.id}
                  className={`flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between transition-colors hover:bg-white/[0.025] ${
                    !compatible ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <img
                      src={component.image_url || '/hardware/motherboard.svg'}
                      alt={component.name}
                      className="h-11 w-11 shrink-0 border border-white/[0.09] bg-[#06080D] p-1.5 object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#F2F1EE] truncate">
                          {component.name}
                        </h3>
                        {compatible ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            Cocok
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-rose-400">
                            <AlertTriangle className="h-3 w-3" />
                            {reasons[0] || 'Tidak Kompatibel'}
                          </span>
                        )}
                      </div>

                      {/* Clean dot-separated spec line (no cluttered pill soup!) */}
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-[#F2F1EE]/50">
                        <span className="text-[#F2F1EE]/75">{component.brand}</span>
                        {badges.slice(0, 4).map((b, i) => (
                          <React.Fragment key={i}>
                            <span className="text-white/15">•</span>
                            <span>{b}</span>
                          </React.Fragment>
                        ))}
                        <span className="text-white/15">•</span>
                        <span className="text-[#74AAFF]">Skor {component.performance_score}</span>
                      </div>
                    </div>
                  </div>

                  {/* Price & Action */}
                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-left sm:text-right">
                      <div className="font-mono text-sm font-bold text-[#F2F1EE]">
                        {formatIDR(component.price)}
                      </div>
                      <div className="font-mono text-[10px] text-[#F2F1EE]/45">
                        {component.category === 'PSU'
                          ? `Maks ${component.specs.wattage_capacity || 0}W`
                          : component.wattage > 0
                          ? `${component.wattage}W TDP`
                          : 'Pasif'}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onSelect(component);
                        onClose();
                      }}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                        compatible
                          ? 'bg-[#F2F1EE] text-[#08090C] hover:bg-[#2D81FF] hover:text-white'
                          : 'border border-amber-500/45 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{compatible ? 'Pilih' : 'Paksa'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
