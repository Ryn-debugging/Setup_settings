'use client';

import React, { useEffect, useRef, useState } from 'react';

export function CinematicCursor() {
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const isFinePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!isFinePointer || reduced) return;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      setActive(true);

      const target = e.target as HTMLElement | null;
      const customEl = target?.closest?.('[data-cursor]') as HTMLElement | null;
      if (customEl) {
        setLabel(customEl.dataset.cursor || null);
      } else if (target?.closest?.('a, button')) {
        setLabel('OPEN');
      } else {
        setLabel(null);
      }
    };

    const onLeave = () => setActive(false);

    const tick = () => {
      ringX += (mouseX - ringX) * 0.14;
      ringY += (mouseY - ringY) * 0.14;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[60] hidden lg:block">
      {/* Precision center dot */}
      <div
        ref={dotRef}
        className="fixed left-0 top-0 h-1.5 w-1.5 rounded-full bg-[#2D81FF] mix-blend-screen"
      />
      {/* Trailing orbital reticle ring */}
      <div
        ref={ringRef}
        className={`fixed left-0 top-0 flex items-center justify-center rounded-full border transition-[width,height,background-color,border-color] duration-200 ${
          label
            ? 'h-16 w-16 border-[#2D81FF]/85 bg-[#2D81FF]/12 backdrop-blur-[2px]'
            : 'h-8 w-8 border-white/30 bg-transparent'
        }`}
      >
        {label && (
          <span className="font-mono text-[8px] font-bold tracking-[0.16em] text-white">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
