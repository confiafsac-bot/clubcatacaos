'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';

type PerfilNav = 'publico' | 'afiliado' | 'negocio';

const ITEMS_POR_PERFIL: Record<PerfilNav, { href: string; label: string }[]> = {
  publico: [
    { href: '/', label: 'Directorio' },
    { href: '/agenda', label: 'Agenda' },
    { href: '/afiliar', label: 'Afiliarme' },
    { href: '/pasaporte', label: 'Activar Pase' },
  ],
  afiliado: [
    { href: '/', label: 'Directorio' },
    { href: '/pasaporte', label: 'Carnet QR' },
    { href: '/perfil', label: 'Mi Perfil' },
    { href: '/experiencias', label: 'Sellos' },
    { href: '/comunidad', label: 'Fundadores' },
    { href: '/agenda', label: 'Agenda' },
  ],
  negocio: [
    { href: '/', label: 'Directorio' },
    { href: '/validar', label: 'Validar QR' },
    { href: '/oficina', label: 'Oficina' },
    { href: '/afiliar', label: 'Planes' },
  ],
};

function detectarPerfilInicial(pathname: string): PerfilNav {
  if (
    pathname.startsWith('/validar') ||
    pathname.startsWith('/oficina') ||
    pathname.includes('/oficina')
  ) {
    return 'negocio';
  }
  if (
    pathname.startsWith('/pasaporte') ||
    pathname.startsWith('/perfil') ||
    pathname.startsWith('/experiencias') ||
    pathname.startsWith('/comunidad')
  ) {
    return 'afiliado';
  }
  return 'publico';
}

export default function ClubNav() {
  const pathname = usePathname();
  const perfilDetectado = useMemo(() => detectarPerfilInicial(pathname), [pathname]);
  const [perfilManual, setPerfilManual] = useState<PerfilNav | null>(null);
  const perfil = perfilManual ?? perfilDetectado;
  const items = ITEMS_POR_PERFIL[perfil];

  return (
    <nav
      aria-label="Navegación Club Catacaos"
      className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#0b1318]/95 backdrop-blur"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-3 overflow-x-auto">
          <Link href="/" className="flex shrink-0 items-center gap-2 text-sm font-bold text-white">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-400" />
            <span>Club Catacaos</span>
          </Link>

          <div className="flex items-center gap-1.5 text-xs">
            {items.map((item) => {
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
        </div>

        <div className="flex shrink-0 items-center rounded-xl border border-slate-800 bg-[#111c23] p-0.5 text-[11px]">
          {(['publico', 'afiliado', 'negocio'] as PerfilNav[]).map((modo) => (
            <button
              key={modo}
              type="button"
              onClick={() => setPerfilManual(modo)}
              className={`rounded-lg px-2.5 py-1 font-semibold capitalize transition ${
                perfil === modo
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {modo === 'publico' ? 'Directorio' : modo}
            </button>
          ))}
        </div>
      </div>
    </nav>
  );
}