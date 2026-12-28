'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';

const ITEMS = [
  { href: '/', label: 'Inicio' },
  { href: '/pasaporte', label: 'Carnet' },
  { href: '/validar', label: 'Negocio' },
];

function BottomNavInner() {
  const pathname = usePathname();
  return (
    <div className="mx-auto flex max-w-5xl items-center justify-around px-2 py-2">
      {ITEMS.map((item) => {
        const active =
          item.href === '/'
            ? pathname === '/'
            : pathname === item.href ||
              pathname.startsWith(`${item.href}/`) ||
              (item.href === '/validar' && pathname.startsWith('/afiliar'));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`rounded-xl px-5 py-2 text-xs font-semibold transition ${
              active
                ? 'bg-emerald-400/15 text-emerald-300 border border-emerald-400/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}

function BottomNavFallback() {
  return (
    <div className="mx-auto flex max-w-5xl items-center justify-around px-2 py-2">
      {ITEMS.map((item) => (
        <span
          key={item.href}
          className="rounded-xl px-5 py-2 text-xs font-semibold text-slate-400"
        >
          {item.label}
        </span>
      ))}
    </div>
  );
}

export function BottomNav() {
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-[#0b121c]/95 backdrop-blur"
    >
      <Suspense fallback={<BottomNavFallback />}>
        <BottomNavInner />
      </Suspense>
    </nav>
  );
}