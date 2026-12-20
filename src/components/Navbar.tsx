'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Cpu,
  Layers,
  Wrench,
  ShieldCheck,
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
    { href: '/', label: 'Beranda', icon: Layers },
    { href: '/builder', label: 'Simulasi Rakit', icon: Wrench },
    { href: '/catalog', label: 'Katalog Part', icon: Cpu },
    { href: '/admin/dashboard', label: 'Admin', icon: ShieldCheck },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#07090F]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link
          href="/"
          id="nav-brand-logo"
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/12 border border-sky-400/25 text-sky-400 shadow-inner transition-all duration-200 group-hover:bg-sky-500 group-hover:text-slate-950 group-hover:border-sky-400">
            <Cpu className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-display text-base font-bold tracking-tight text-slate-100 leading-none">
              RakitPC<span className="text-sky-400">.id</span>
            </span>
            <span className="text-[11px] font-medium text-slate-500 hidden sm:inline mt-0.5">
              PC Configurator & Validator
            </span>
          </div>
        </Link>

        {/* Desktop Nav Links */}
        <nav
          className="hidden md:flex items-center gap-1 rounded-xl border border-white/[0.06] bg-white/[0.02] p-1"
          aria-label="Navigasi Utama"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href.replace('/dashboard', ''));
            return (
              <Link
                key={item.href}
                href={item.href}
                id={`nav-link-${item.href.replace(/\//g, '') || 'home'}`}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-slate-800/95 text-sky-400 shadow-sm'
                    : 'text-slate-300 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.href === '/builder' && selectedCount > 0 && (
                  <span className="ml-0.5 rounded-full bg-sky-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-300">
                    {selectedCount}/8
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Live Build Status Pill on Desktop */}
        <div className="hidden lg:flex items-center gap-3">
          {selectedCount > 0 ? (
            <Link
              href="/builder"
              id="nav-live-build-summary"
              className="flex items-center gap-3 rounded-xl border border-white/[0.09] bg-slate-900/90 px-3.5 py-2 text-xs transition-all hover:border-sky-400/40 hover:bg-slate-900"
            >
              <div className="flex items-center gap-1.5 text-slate-300">
                <Zap className="h-3.5 w-3.5 text-amber-400" />
                <span className="font-mono font-medium">{totalWatt}W</span>
              </div>
              <span className="h-3.5 w-px bg-slate-800" />
              <div className="font-mono font-bold text-sky-400">
                {formatCompactIDR(totalPrice)}
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </Link>
          ) : (
            <Link
              href="/builder"
              id="nav-cta-builder"
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition-all hover:bg-sky-400 active:scale-[0.98]"
            >
              <span>Mulai Rakit PC</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          id="nav-mobile-toggle"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-300 hover:bg-slate-800 md:hidden"
          aria-label="Buka menu navigasi"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-white/[0.06] bg-[#07090F] px-4 pt-2 pb-4 md:hidden">
          <div className="flex flex-col space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href.replace('/dashboard', ''));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? 'bg-slate-800/90 text-sky-400'
                      : 'text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </div>
                  {item.href === '/builder' && selectedCount > 0 && (
                    <span className="font-mono text-xs text-sky-400">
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
