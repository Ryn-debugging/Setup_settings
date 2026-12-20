'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  Check,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Filter,
  LayoutGrid,
  List,
  RotateCcw,
} from 'lucide-react';
import {
  CATEGORY_METADATA,
  COMPONENT_CATEGORIES,
  ComponentCategory,
  PCComponent,
} from '@/types/pc';
import {
  calculateTotalPrice,
  checkCandidateCompatibility,
} from '@/lib/compatibility';
import {
  formatCompactIDR,
  formatIDR,
  getComponentSpecBadges,
} from '@/lib/format';
import { useBuilderStore } from '@/store/builder-store';

interface CatalogExplorerProps {
  initialCatalog: PCComponent[];
}

export function CatalogExplorer({ initialCatalog }: CatalogExplorerProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    ComponentCategory | 'ALL'
  >('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBrand, setSelectedBrand] = useState<string>('ALL');
  const [selectedSocket, setSelectedSocket] = useState<string>('ALL');
  const [selectedDdr, setSelectedDdr] = useState<string>('ALL');
  const [compatibleOnly, setCompatibleOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number>(35000000);
  const [sortBy, setSortBy] = useState<
    'price-asc' | 'price-desc' | 'score-desc'
  >('price-asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const selections = useBuilderStore((s) => s.selections);
  const selectComponent = useBuilderStore((s) => s.selectComponent);

  useEffect(() => {
    setMounted(true);
  }, []);

  const filledCount = mounted
    ? [
        selections.CPU,
        selections.Motherboard,
        selections.RAM,
        selections.GPU,
        selections.PSU,
        selections.Case,
        selections.Cooler,
      ].filter(Boolean).length + (selections.Storage.length > 0 ? 1 : 0)
    : 0;
  const totalBuildPrice = mounted ? calculateTotalPrice(selections) : 0;

  const brands = useMemo(() => {
    const set = new Set<string>();
    initialCatalog.forEach((c) => {
      if (selectedCategory === 'ALL' || c.category === selectedCategory) {
        set.add(c.brand);
      }
    });
    return ['ALL', ...Array.from(set).sort()];
  }, [initialCatalog, selectedCategory]);

  const hasActiveFilters =
    selectedCategory !== 'ALL' ||
    selectedBrand !== 'ALL' ||
    selectedSocket !== 'ALL' ||
    selectedDdr !== 'ALL' ||
    compatibleOnly ||
    maxPrice < 35000000 ||
    searchQuery.trim().length > 0;

  const resetFilters = () => {
    setSelectedCategory('ALL');
    setSelectedBrand('ALL');
    setSelectedSocket('ALL');
    setSelectedDdr('ALL');
    setCompatibleOnly(false);
    setMaxPrice(35000000);
    setSearchQuery('');
  };

  const filteredComponents = useMemo(() => {
    return initialCatalog
      .map((comp) => ({
        comp,
        compat: mounted
          ? checkCandidateCompatibility(comp, selections)
          : { compatible: true, reasons: [] as string[] },
      }))
      .filter(({ comp, compat }) => {
        if (compatibleOnly && !compat.compatible) return false;
        if (selectedCategory !== 'ALL' && comp.category !== selectedCategory)
          return false;
        if (selectedBrand !== 'ALL' && comp.brand !== selectedBrand) return false;
        if (comp.price > maxPrice) return false;
        if (selectedSocket !== 'ALL') {
          const sock = String(comp.specs.socket || '');
          const supportedSocks = (comp.specs.supported_sockets || []).map(String);
          if (sock !== selectedSocket && !supportedSocks.includes(selectedSocket)) {
            return false;
          }
        }
        if (selectedDdr !== 'ALL') {
          const ddr = String(comp.specs.ddr_type || '');
          const supMem = (comp.specs.supported_memory || []).map(String);
          if (ddr !== selectedDdr && !supMem.includes(selectedDdr)) {
            return false;
          }
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const badges = getComponentSpecBadges(comp).join(' ').toLowerCase();
          if (
            !comp.name.toLowerCase().includes(q) &&
            !comp.brand.toLowerCase().includes(q) &&
            !badges.includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price-asc') return a.comp.price - b.comp.price;
        if (sortBy === 'price-desc') return b.comp.price - a.comp.price;
        return b.comp.performance_score - a.comp.performance_score;
      });
  }, [
    initialCatalog,
    mounted,
    selections,
    compatibleOnly,
    selectedCategory,
    selectedBrand,
    selectedSocket,
    selectedDdr,
    maxPrice,
    searchQuery,
    sortBy,
  ]);

  const handleAddToBuild = (comp: PCComponent) => {
    selectComponent(comp);
    setToastMsg(`${comp.name} ditambahkan ke simulasi.`);
    setTimeout(() => {
      setToastMsg((prev) =>
        prev === `${comp.name} ditambahkan ke simulasi.` ? null : prev
      );
    }, 3200);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 border border-[#2D81FF]/50 bg-[#0A0E17]/95 px-4 py-3 font-mono text-xs text-[#F2F1EE] shadow-2xl backdrop-blur-md">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
          <Link
            href="/builder"
            prefetch={false}
            className="ml-2 inline-flex items-center gap-1 bg-[#F2F1EE] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#08090C] hover:bg-[#2D81FF] hover:text-white transition-colors"
          >
            <span>Lihat</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      )}

      {/* Clean Architectural Header */}
      <header className="flex flex-col gap-5 border-b border-white/[0.1] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#74AAFF]">
            Database Komponen • {initialCatalog.length} Item
          </div>
          <h1 className="font-archivo mt-1.5 text-3xl font-bold tracking-tight text-[#F2F1EE] sm:text-4xl">
            Katalog Perangkat Keras
          </h1>
          <p className="mt-1.5 text-sm text-[#F2F1EE]/55 max-w-xl">
            Cari, bandingkan spesifikasi teknis, dan langsung masukkan ke rakitan aktif Anda.
          </p>
        </div>

        {/* Active Build Sync Strip */}
        <div className="flex items-center gap-4 border border-white/[0.1] bg-[#0B0E14] px-4 py-3 shrink-0">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#F2F1EE]/45">
              Rakitan Aktif
            </div>
            <div className="font-mono text-xs font-bold text-[#F2F1EE] mt-0.5">
              {filledCount}/8 Slot
              {totalBuildPrice > 0 && (
                <span className="text-[#74AAFF]"> • {formatCompactIDR(totalBuildPrice)}</span>
              )}
            </div>
          </div>
          <Link
            href="/builder"
            prefetch={false}
            className="inline-flex items-center gap-1.5 bg-[#F2F1EE] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#08090C] hover:bg-[#2D81FF] hover:text-white transition-colors"
          >
            <span>Simulasi</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      {/* Clean Underline Category Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-white/[0.09] pb-px">
        <button
          type="button"
          onClick={() => {
            setSelectedCategory('ALL');
            setSelectedBrand('ALL');
          }}
          className={`whitespace-nowrap shrink-0 border-b-2 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'border-[#2D81FF] text-[#F2F1EE]'
              : 'border-transparent text-[#F2F1EE]/45 hover:text-white'
          }`}
        >
          Semua ({initialCatalog.length})
        </button>

        {COMPONENT_CATEGORIES.map((cat) => {
          const count = initialCatalog.filter((c) => c.category === cat).length;
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSelectedCategory(cat);
                setSelectedBrand('ALL');
              }}
              className={`whitespace-nowrap shrink-0 border-b-2 px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                active
                  ? 'border-[#2D81FF] text-[#F2F1EE]'
                  : 'border-transparent text-[#F2F1EE]/45 hover:text-white'
              }`}
            >
              {CATEGORY_METADATA[cat].shortLabel} ({count})
            </button>
          );
        })}
      </div>

      {/* Balanced Filter Bar (Zero squished selects!) */}
      <div className="border border-white/[0.09] bg-[#0B0E14] p-4 space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search */}
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#F2F1EE]/40" />
            <input
              type="text"
              id="catalog-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama part, chipset, socket..."
              className="w-full border border-white/[0.12] bg-[#06080D] py-2 pl-9 pr-3 text-xs text-[#F2F1EE] placeholder-[#F2F1EE]/35 focus:border-[#2D81FF] focus:outline-none"
            />
          </div>

          {/* Brand */}
          <div className="lg:col-span-2">
            <select
              id="catalog-brand-select"
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              aria-label="Filter Brand"
              className="w-full border border-white/[0.12] bg-[#06080D] px-3 py-2 font-mono text-[11px] text-[#F2F1EE] focus:border-[#2D81FF] focus:outline-none cursor-pointer"
            >
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b === 'ALL' ? 'Semua Brand' : b}
                </option>
              ))}
            </select>
          </div>

          {/* Socket */}
          <div className="lg:col-span-2">
            <select
              id="catalog-socket-select"
              value={selectedSocket}
              onChange={(e) => setSelectedSocket(e.target.value)}
              aria-label="Filter Socket CPU"
              className="w-full border border-white/[0.12] bg-[#06080D] px-3 py-2 font-mono text-[11px] text-[#F2F1EE] focus:border-[#2D81FF] focus:outline-none cursor-pointer"
            >
              <option value="ALL">Semua Socket</option>
              <option value="AM5">Socket AM5</option>
              <option value="AM4">Socket AM4</option>
              <option value="LGA1700">Socket LGA1700</option>
            </select>
          </div>

          {/* DDR (Now properly 2 columns wide!) */}
          <div className="lg:col-span-2">
            <select
              id="catalog-ddr-select"
              value={selectedDdr}
              onChange={(e) => setSelectedDdr(e.target.value)}
              aria-label="Filter Tipe Memori DDR"
              className="w-full border border-white/[0.12] bg-[#06080D] px-3 py-2 font-mono text-[11px] text-[#F2F1EE] focus:border-[#2D81FF] focus:outline-none cursor-pointer"
            >
              <option value="ALL">DDR4 &amp; DDR5</option>
              <option value="DDR4">DDR4 Saja</option>
              <option value="DDR5">DDR5 Saja</option>
            </select>
          </div>

          {/* Sort */}
          <div className="lg:col-span-2">
            <select
              id="catalog-sort-select"
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'price-asc' | 'price-desc' | 'score-desc'
                )
              }
              aria-label="Urutkan Komponen"
              className="w-full border border-white/[0.12] bg-[#06080D] px-3 py-2 font-mono text-[11px] text-[#F2F1EE] focus:border-[#2D81FF] focus:outline-none cursor-pointer"
            >
              <option value="price-asc">Harga Termurah</option>
              <option value="price-desc">Harga Tertinggi</option>
              <option value="score-desc">Skor Tertinggi</option>
            </select>
          </div>
        </div>

        {/* Utility Row: Compatible Toggle + Max Price + Result Count + View Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-3.5">
          <div className="flex flex-wrap items-center gap-4 flex-1 min-w-[260px]">
            <button
              type="button"
              onClick={() => setCompatibleOnly(!compatibleOnly)}
              className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] transition-colors cursor-pointer ${
                compatibleOnly
                  ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                  : 'border-white/[0.14] text-[#F2F1EE]/60 hover:text-white'
              }`}
            >
              <Filter className="h-3 w-3" />
              <span>Hanya Cocok dgn Build</span>
            </button>

            <div className="flex items-center gap-3 flex-1 max-w-sm">
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#F2F1EE]/45 shrink-0">
                Maks
              </span>
              <input
                type="range"
                aria-label="Batas Harga Maksimal"
                min={500000}
                max={35000000}
                step={500000}
                value={maxPrice}
                onChange={(e) => setMaxPrice(Number(e.target.value))}
                className="h-1 flex-1 cursor-pointer appearance-none bg-white/[0.14] accent-[#2D81FF]"
              />
              <span className="font-mono text-xs font-bold text-[#74AAFF] shrink-0">
                {formatCompactIDR(maxPrice)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-[11px] text-[#F2F1EE]/50">
              <strong className="text-[#F2F1EE]">{filteredComponents.length}</strong> hasil
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#74AAFF] hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}

            {/* Grid vs Table List Toggle */}
            <div className="flex border border-white/[0.12] bg-[#06080D]">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Tampilan Grid"
                className={`p-1.5 cursor-pointer transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#2D81FF] text-white'
                    : 'text-[#F2F1EE]/45 hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                aria-label="Tampilan Tabel"
                className={`p-1.5 cursor-pointer transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#2D81FF] text-white'
                    : 'text-[#F2F1EE]/45 hover:text-white'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredComponents.length === 0 ? (
        <div className="border border-white/[0.09] bg-[#0B0E14] py-16 text-center px-4">
          <p className="text-sm text-[#F2F1EE]/75">
            Tidak ada komponen yang sesuai kombinasi filter saat ini.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 bg-[#F2F1EE] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#08090C] hover:bg-[#2D81FF] hover:text-white cursor-pointer"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : viewMode === 'list' ? (
        /* High-Density Comparison Table View */
        <div className="overflow-x-auto border border-white/[0.09] bg-[#0B0E14]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.09] bg-[#07090F] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F2F1EE]/45">
                <th className="px-4 py-3">Komponen</th>
                <th className="px-4 py-3">Spesifikasi Utama</th>
                <th className="px-4 py-3">Skor</th>
                <th className="px-4 py-3">Daya</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Harga</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {filteredComponents.map(({ comp, compat }) => {
                const badges = getComponentSpecBadges(comp).slice(0, 3);
                const isSelectedInBuild =
                  mounted &&
                  (comp.category === 'Storage'
                    ? selections.Storage.some((s) => s.component.id === comp.id)
                    : selections[comp.category]?.component.id === comp.id);
                return (
                  <tr
                    key={comp.id}
                    className="hover:bg-white/[0.025] transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[220px]">
                        <img
                          src={comp.image_url || '/hardware/motherboard.svg'}
                          alt={comp.name}
                          className="h-9 w-9 shrink-0 border border-white/[0.08] bg-[#06080D] p-1 object-contain"
                        />
                        <div>
                          <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#74AAFF]">
                            {comp.category} • {comp.brand}
                          </div>
                          <div className="font-semibold text-[#F2F1EE]">
                            {comp.name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#F2F1EE]/55 whitespace-nowrap">
                      {badges.join(' • ')}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#F2F1EE] whitespace-nowrap">
                      {comp.performance_score}/100
                    </td>
                    <td className="px-4 py-3 font-mono text-[#F2F1EE]/60 whitespace-nowrap">
                      {comp.category === 'PSU'
                        ? `${comp.specs.wattage_capacity || 0}W`
                        : `${comp.wattage}W`}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {compat.compatible ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" /> Cocok
                        </span>
                      ) : (
                        <span
                          title={compat.reasons.join(', ')}
                          className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-amber-400"
                        >
                          <AlertTriangle className="h-3 w-3" /> Cek
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#F2F1EE] whitespace-nowrap">
                      {formatIDR(comp.price)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleAddToBuild(comp)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                          isSelectedInBuild
                            ? 'border border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                            : 'bg-[#F2F1EE] text-[#08090C] hover:bg-[#2D81FF] hover:text-white'
                        }`}
                      >
                        {isSelectedInBuild ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Plus className="h-3 w-3" />
                        )}
                        <span>
                          {isSelectedInBuild && comp.category !== 'Storage'
                            ? 'Terpilih'
                            : 'Pakai'}
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Clean Architectural Card Grid */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredComponents.map(({ comp, compat }) => {
            const badges = getComponentSpecBadges(comp).slice(0, 4);
            const isSelectedInBuild =
              mounted &&
              (comp.category === 'Storage'
                ? selections.Storage.some((s) => s.component.id === comp.id)
                : selections[comp.category]?.component.id === comp.id);

            return (
              <div
                key={comp.id}
                className="flex flex-col justify-between border border-white/[0.09] bg-[#0B0E14] p-5 transition-colors hover:border-[#2D81FF]/45"
              >
                <div>
                  <div className="flex items-start gap-3.5">
                    <img
                      src={comp.image_url || '/hardware/motherboard.svg'}
                      alt={comp.name}
                      className="h-11 w-11 shrink-0 border border-white/[0.08] bg-[#06080D] p-1.5 object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#74AAFF]">
                          {CATEGORY_METADATA[comp.category].shortLabel} • {comp.brand}
                        </span>
                        {compat.compatible ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            Cocok
                          </span>
                        ) : (
                          <span
                            title={compat.reasons.join(', ')}
                            className="inline-flex items-center gap-1 font-mono text-[10px] text-amber-400"
                          >
                            <AlertTriangle className="h-3 w-3" />
                            Cek
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 text-sm font-semibold text-[#F2F1EE] line-clamp-2 leading-snug">
                        {comp.name}
                      </h2>
                    </div>
                  </div>

                  {/* Clean Dot-Separated Specs (Zero pill soup!) */}
                  <p className="mt-3.5 font-mono text-[11px] text-[#F2F1EE]/50 leading-relaxed">
                    {badges.join(' • ')}
                  </p>

                  {/* Slim Performance Score Bar */}
                  <div className="mt-3.5 space-y-1">
                    <div className="flex justify-between font-mono text-[10px] text-[#F2F1EE]/45">
                      <span>SKOR PERFORMA</span>
                      <span className="font-bold text-[#F2F1EE]">
                        {comp.performance_score}/100
                      </span>
                    </div>
                    <div className="h-1 w-full bg-white/[0.08]">
                      <div
                        className="h-full bg-[#2D81FF]"
                        style={{ width: `${comp.performance_score}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Footer: Price + Add Action */}
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.08] pt-3.5">
                  <div>
                    <div className="font-mono text-base font-bold text-[#F2F1EE]">
                      {formatIDR(comp.price)}
                    </div>
                    <div className="font-mono text-[10px] text-[#F2F1EE]/40">
                      {comp.category === 'PSU'
                        ? `Maks ${comp.specs.wattage_capacity || 0}W`
                        : comp.wattage > 0
                        ? `${comp.wattage}W TDP`
                        : '0W Pasif'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddToBuild(comp)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                      isSelectedInBuild
                        ? 'border border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                        : 'bg-[#F2F1EE] text-[#08090C] hover:bg-[#2D81FF] hover:text-white'
                    }`}
                  >
                    {isSelectedInBuild ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {isSelectedInBuild && comp.category !== 'Storage'
                        ? 'Terpilih'
                        : 'Pakai'}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
