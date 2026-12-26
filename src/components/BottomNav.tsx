'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function BottomNavInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab');

  const isHome = pathname === '/';
  const isPassport = pathname.startsWith('/pasaporte');
  const isValidate = pathname.startsWith('/validar');
  const isScannerTab = isValidate && tab !== 'caja';
  const isCajaTab = isValidate && tab === 'caja';

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 inset-x-0 z-50 border-t border-slate-800/90 bg-[#0b121c]/95 backdrop-blur"
    >
      <div className="mx-auto grid max-w-xl grid-cols-5 items-end px-2 py-2 text-[11px]">
        <Link
          href="/"
          className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition ${
            isHome ? 'text-amber-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Explorar</span>
        </Link>

        <Link
          href="/#rutas"
          className="flex flex-col items-center gap-1 rounded-xl py-1.5 text-slate-400 hover:text-slate-200 transition"
        >
          <span>Rutas</span>
        </Link>

        <Link
          href="/validar?tab=scanner"
          className={`-mt-5 flex flex-col items-center justify-center rounded-2xl px-2 py-2.5 font-bold shadow-lg transition ${
            isScannerTab
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
          }`}
        >
          <span className="text-[10px] leading-tight text-center">ESCÁNER QR</span>
        </Link>

        <Link
          href="/pasaporte?codigo=CC-2026-8841"
          className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition ${
            isPassport ? 'text-emerald-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Pasaporte</span>
        </Link>

        <Link
          href="/validar?tab=caja"
          className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition ${
            isCajaTab ? 'text-emerald-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Caja</span>
        </Link>
      </div>
    </nav>
  );
}

export function BottomNav() {
  return (
    <Suspense fallback={null}>
      <BottomNavInner />
    </Suspense>
  );
}