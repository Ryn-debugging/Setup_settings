'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Cpu,
  Menu,
  X,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { useBuilderStore } from '@/store/builder-store';
import { calculateTotalPrice, calculateEstimatedWattage } from '@/lib/compatibility';
import { formatCompactIDR } from '@/lib/format';

export function Navbar() {
  const pathname = usePathname();
  const selections = useBuilderStore((s) => s.selections);
  const [mounted, setMounted] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const totalPrice = mounted ? calculateTotalPrice(selections) : 0;
  const totalWatt = mounted ? calculateEstimatedWattage(selections) : 0;

  const selectedCount = mounted
    ? [
        selections.CPU,
        selections.Motherboard,
        selections.RAM,
        selections.GPU,
        selections.PSU,
        selections.Case,
        selections.Cooler,
      ].filter(Boolean).length + (selections.Storage?.length > 0 ? 1 : 0)
    : 0;

  const navItems = [
    { href: '/', label: 'BERANDA' },
    { href: '/builder', label: 'SIMULASI' },
    { href: '/catalog', label: 'KATALOG' },
    { href: '/admin/dashboard', label: 'ADMIN' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.09] bg-[#08090C]/90 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Sharp Architectural Brand Mark */}
        <Link
          href="/"
          id="nav-brand-logo"
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="flex h-8 w-8 items-center justify-center border border-white/[0.16] bg-white/[0.03] text-[#F2F1EE] transition-colors group-hover:border-[#2D81FF] group-hover:bg-[#2D81FF] group-hover:text-white">
            <Cpu className="h-4 w-4" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-archivo text-sm font-bold tracking-tight text-[#F2F1EE]">
              RAKITPC<span className="text-[#2D81FF]">.ID</span>
            </span>
            <span className="hidden lg:inline font-mono text-[10px] uppercase tracking-[0.16em] text-[#F2F1EE]/40">
              • CONFIGURATOR
            </span>
          </div>
        </Link>

        {/* Architectural Hairline Nav Cells */}
        <nav
          className="hidden md:flex h-full items-center divide-x divide-white/[0.08] border-x border-white/[0.08]"
          aria-label="Navigasi Utama"
        >
          {navItems.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href.replace('/dashboard', ''));
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                id={`nav-link-${item.href.replace(/\//g, '') || 'home'}`}
                className={`flex h-full items-center gap-2 px-5 font-mono text-[11px] font-semibold tracking-[0.14em] transition-colors ${
                  active
                    ? 'bg-[#F2F1EE] text-[#08090C]'
                    : 'text-[#F2F1EE]/65 hover:bg-white/[0.04] hover:text-[#F2F1EE]'
                }`}
              >
                <span>{item.label}</span>
                {item.href === '/builder' && selectedCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      active
                        ? 'bg-[#08090C]/15 text-[#08090C]'
                        : 'bg-[#2D81FF]/20 text-[#74AAFF]'
                    }`}
                  >
                    {selectedCount}/8
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Side: Live Build Telemetry or CTA */}
        <div className="hidden lg:flex items-center gap-3">
          {selectedCount > 0 ? (
            <Link
              href="/builder"
              prefetch={false}
              id="nav-live-build-summary"
              className="flex items-center gap-3 border border-white/[0.14] bg-white/[0.02] px-3.5 py-1.5 font-mono text-[11px] transition-colors hover:border-[#2D81FF]"
            >
              <span className="inline-flex items-center gap-1 text-[#F2F1EE]/75">
                <Zap className="h-3 w-3 text-[#74AAFF]" />
                {totalWatt}W
              </span>
              <span className="h-3 w-px bg-white/[0.14]" />
              <span className="font-bold text-[#F2F1EE]">
                {formatCompactIDR(totalPrice)}
              </span>
              <ArrowRight className="h-3 w-3 text-[#74AAFF]" />
            </Link>
          ) : (
            <Link
              href="/builder"
              prefetch={false}
              id="nav-cta-builder"
              className="inline-flex items-center gap-2 bg-[#F2F1EE] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#08090C] transition-colors hover:bg-[#2D81FF] hover:text-white"
            >
              <span>Mulai Rakit</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          id="nav-mobile-toggle"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="inline-flex items-center justify-center border border-white/[0.12] p-2 text-[#F2F1EE] hover:bg-white/[0.06] md:hidden"
          aria-label="Buka menu navigasi"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#08090C] md:hidden">
          <div className="flex flex-col divide-y divide-white/[0.06]">
            {navItems.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href.replace('/dashboard', ''));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between px-5 py-3.5 font-mono text-xs font-semibold tracking-[0.14em] ${
                    active
                      ? 'bg-[#F2F1EE] text-[#08090C]'
                      : 'text-[#F2F1EE]/80 hover:bg-white/[0.04]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.href === '/builder' && selectedCount > 0 && (
                    <span className="font-mono text-[11px] text-[#74AAFF]">
                      {selectedCount}/8 • {formatCompactIDR(totalPrice)}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
