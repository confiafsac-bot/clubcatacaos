'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/', label: 'Inicio' },
  { href: '/agenda', label: 'Agenda' },
  { href: '/comunidad', label: 'Fundadores' },
  { href: '/experiencias', label: 'Sellos' },
  { href: '/pasaporte', label: 'Carnet QR' },
  { href: '/afiliar', label: 'Afiliarme' },
  { href: '/validar', label: 'Validar' },
  { href: '/perfil', label: 'Perfil' },
];

export default function ClubNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegación principal Club Catacaos"
      className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#0b1318]/95 backdrop-blur"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 text-sm font-bold text-white"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
          <span>Club Catacaos</span>
        </Link>

        <div className="flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 font-semibold transition ${
                  active
                    ? 'bg-teal-400 text-slate-950'
                    : 'border border-slate-800 bg-[#111c23] text-slate-300 hover:border-teal-400/50 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <Link
          href="/admin/pagos"
          className="hidden shrink-0 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 sm:inline-flex"
        >
          Admin Pagos
        </Link>
      </div>
    </nav>
  );
}