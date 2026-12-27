'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense } from 'react';

function BottomNavInner() {
  const pathname = usePathname();

  const isHome = pathname === '/';
  const isPassport = pathname.startsWith('/pasaporte');
  const isValidate = pathname.startsWith('/validar');
  const isAffiliate = pathname.startsWith('/afiliar');

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-[#0b1318]/95 backdrop-blur">
      <div className="mx-auto grid max-w-2xl grid-cols-4 px-2 py-2 text-center text-xs font-semibold">
        <Link
          href="/"
          className={`rounded-xl py-1.5 ${
            isHome ? 'bg-teal-400/15 text-teal-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          Inicio
        </Link>
        <Link
          href="/pasaporte"
          className={`rounded-xl py-1.5 ${
            isPassport ? 'bg-teal-400/15 text-teal-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          Pasaporte
        </Link>
        <Link
          href="/oficina"
          className={`rounded-xl py-1.5 ${
            isValidate ? 'bg-teal-400/15 text-teal-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          Validar
        </Link>
        <Link
          href="/afiliar"
          className={`rounded-xl py-1.5 ${
            isAffiliate ? 'bg-teal-400/15 text-teal-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          Afiliar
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
