'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function BottomNav() {
  const pathname = usePathname();

  const isHome = pathname === '/';
  const isPassport = pathname.startsWith('/pasaporte');
  const isAffiliate = pathname.startsWith('/afiliar');
  const isStaff = pathname.startsWith('/validar');

  if (isStaff) {
    return (
      <nav
        aria-label="Navegación comercio"
        className="fixed bottom-0 inset-x-0 z-50 border-t border-slate-800/90 bg-[#0b121c]/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-md items-center justify-between px-4 py-2.5 text-xs">
          <Link href="/" className="text-slate-300 hover:text-white">
            ← Directorio
          </Link>
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
            Modo Comercio
          </span>
          <Link href="/afiliar" className="text-amber-400 hover:underline">
            Afiliar local
          </Link>
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 inset-x-0 z-50 border-t border-slate-800/90 bg-[#0b121c]/95 backdrop-blur"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 items-center px-2 py-2 text-[11px]">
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
          href="/pasaporte?codigo=CC-2026-8841"
          className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition ${
            isPassport ? 'text-emerald-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Mi Pase QR</span>
        </Link>

        <Link
          href="/afiliar"
          className={`flex flex-col items-center gap-1 rounded-xl py-1.5 transition ${
            isAffiliate ? 'text-amber-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>Afiliar</span>
        </Link>
      </div>
    </nav>
  );
}