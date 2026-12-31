'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/ComerciosClient';

type HeaderInicioProps = {
  subtitulo?: string;
  mostrarAcciones?: boolean;
};

export function HeaderInicio({
  subtitulo = 'Directorio verificado · Artesanías, restaurantes, hoteles y más',
  mostrarAcciones = true,
}: HeaderInicioProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
      <Link href="/" className="flex items-center gap-3">
        <BrandLogo />
        <div>
          <h1 className="text-xl font-bold text-white">Club Catacaos</h1>
          <p className="text-xs text-slate-400">{subtitulo}</p>
        </div>
      </Link>

      {mostrarAcciones && (
        <div className="flex items-center gap-2">
          <Link
            href="/pasaporte"
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
          >
            Mi Carnet
          </Link>
          <Link
            href="/validar"
            className="rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
          >
            Afiliar Negocio
          </Link>
        </div>
      )}
    </header>
  );
}