'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { BrandLogo } from '@/components/ComerciosClient';

type ModoNav = 'socio' | 'negocio';

const MODULOS_SOCIO = [
  { href: '/', label: 'Directorio' },
  { href: '/beneficios', label: 'Beneficios' },
  { href: '/experiencias', label: 'Experiencias y Turismo' },
  { href: '/oportunidades', label: 'Oportunidades' },
  { href: '/familiar', label: 'Familiar' },
  { href: '/social', label: 'Social' },
  { href: '/cultura', label: 'Cultura' },
  { href: '/deporte', label: 'Deporte' },
  { href: '/empresarial', label: 'Empresarial' },
  { href: '/comunidad', label: 'Comunidad' },
  { href: '/agenda', label: 'Agenda' },
  { href: '/pasaporte', label: 'Pasaporte' },
] as const;

const MODULOS_NEGOCIO = [
  { href: '/', label: 'Directorio' },
  { href: '/validar', label: 'Validar QR' },
  { href: '/oficina', label: 'Intranet / Oficina' },
  { href: '/afiliar', label: 'Afiliar Negocio' },
  { href: '/beneficios', label: 'Ver Beneficios' },
] as const;

function detectarModo(pathname: string): ModoNav {
  if (
    pathname.startsWith('/validar') ||
    pathname.startsWith('/oficina') ||
    pathname.startsWith('/afiliar') ||
    pathname.includes('/oficina')
  ) {
    return 'negocio';
  }
  return 'socio';
}

export default function ClubNav() {
  const pathname = usePathname();
  const modoDetectado = useMemo(() => detectarModo(pathname), [pathname]);
  const [modoManual, setModoManual] = useState<ModoNav | null>(null);
  const [menuAbierto, setMenuAbierto] = useState(false);

  const modo = modoManual ?? modoDetectado;
  const items = modo === 'negocio' ? MODULOS_NEGOCIO : MODULOS_SOCIO;

  useEffect(() => {
    setMenuAbierto(false);
    setModoManual(null);
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/90 bg-[#0b1318]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <BrandLogo className="h-9 w-9" />
          <div className="leading-tight">
            <span className="block text-sm font-extrabold text-white">Club Catacaos</span>
            <span className="block text-[10px] text-slate-400">
              {modo === 'negocio' ? 'Intranet Negocio' : 'Ecosistema Socio'}
            </span>
          </div>
        </Link>

        <nav
          aria-label="Módulos principales"
          className="hidden lg:flex flex-1 items-center gap-1 overflow-x-auto pb-0.5 text-xs"
        >
          {items.slice(0, 7).map((item) => {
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
                    ? 'bg-emerald-400 text-slate-950'
                    : 'border border-slate-800 bg-[#111c23] text-slate-300 hover:border-teal-400/50 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center rounded-xl border border-slate-800 bg-[#111c23] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setModoManual('socio')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                modo === 'socio'
                  ? 'bg-teal-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Socio
            </button>
            <button
              type="button"
              onClick={() => setModoManual('negocio')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                modo === 'negocio'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Negocio
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMenuAbierto((v) => !v)}
            aria-expanded={menuAbierto}
            className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-1.5 text-xs font-bold text-white hover:border-teal-400/60"
          >
            {menuAbierto ? 'Cerrar' : 'Módulos'}
          </button>
        </div>
      </div>

      {menuAbierto && (
        <div className="border-t border-slate-800 bg-[#0d171e] px-4 py-4">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                Módulos del Club / Socio
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {MODULOS_SOCIO.map((item) => {
                  const active =
                    item.href === '/'
                      ? pathname === '/'
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-400/15 text-emerald-200'
                          : 'border-slate-800 bg-[#111c23] text-slate-300 hover:border-teal-400/50 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Intranet de Negocios
              </p>
              <div className="grid grid-cols-2 gap-2">
                {MODULOS_NEGOCIO.map((item) => {
                  const active =
                    item.href === '/'
                      ? pathname === '/'
                      : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-amber-400 bg-amber-400/15 text-amber-200'
                          : 'border-slate-800 bg-[#111c23] text-slate-300 hover:border-amber-400/50 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}