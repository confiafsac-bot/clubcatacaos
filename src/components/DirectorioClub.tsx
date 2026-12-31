'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { ComercioDirectorio } from '@/lib/directorio-comercios';

const RUBROS_FILTRO = [
  { key: 'todos', label: 'Todos los rubros' },
  { key: 'artesania', label: 'Artesanías' },
  { key: 'restaurante', label: 'Restaurantes' },
  { key: 'hotel', label: 'Hoteles' },
  { key: 'tour', label: 'Tours' },
  { key: 'otro', label: 'Otros' },
] as const;

function normalizarRubro(rubro?: string | null): string {
  const r = (rubro || '').toLowerCase().trim();
  if (r.includes('artesan') || r.includes('filigrana') || r.includes('paja')) return 'artesania';
  if (r.includes('picanter') || r.includes('restaur') || r.includes('cevicher') || r.includes('comida')) {
    return 'restaurante';
  }
  if (r.includes('hotel') || r.includes('hosped') || r.includes('hostal')) return 'hotel';
  if (r.includes('tour') || r.includes('turis') || r.includes('ruta')) return 'tour';
  return 'otro';
}

export function DirectorioClub({ comercios }: { comercios: ComercioDirectorio[] }) {
  const [busqueda, setBusqueda] = useState('');
  const [rubroActivo, setRubroActivo] = useState<string>('todos');

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return comercios.filter((c) => {
      if (c.verificado === false) return false;
      const rubroNorm = normalizarRubro(c.rubro);
      if (rubroActivo !== 'todos' && rubroNorm !== rubroActivo) return false;
      if (!q) return true;
      const texto = [c.nombre, c.rubro, c.direccion]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return texto.includes(q);
    });
  }, [comercios, busqueda, rubroActivo]);

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#101926] p-3.5">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar picantería, artesanía, hospedaje o rubro..."
          className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
        />

        <div className="flex flex-wrap gap-2">
          {RUBROS_FILTRO.map((r) => {
            const active = rubroActivo === r.key;
            return (
              <button
                key={r.key}
                type="button"
                onClick={() => setRubroActivo(r.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-400 text-slate-950'
                    : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-slate-400">
        Mostrando <strong className="text-white">{filtrados.length}</strong> negocio(s) en el directorio
      </p>

      {filtrados.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#101926] p-6 text-center text-sm text-slate-400">
          No hay negocios afiliados que coincidan con este rubro.
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtrados.map((c) => {
            const banner = c.banner_url || c.logo_url || '';
            return (
              <Link
                key={c.id}
                href={`/comercios/${encodeURIComponent(c.id)}`}
                className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#101926] transition hover:border-emerald-400/60"
              >
                <div className="flex h-44 w-full items-center justify-center bg-slate-900">
                  {banner ? (
                    <img
                      src={banner}
                      alt={c.nombre}
                      className="h-full w-full object-cover transition group-hover:scale-[1.02]"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">Club Catacaos</span>
                  )}
                </div>
                <div className="space-y-1.5 p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-200">
                      {c.nivel_comercial === 'patrocinador'
                        ? 'Patrocinador'
                        : c.nivel_comercial === 'destacado'
                          ? 'Destacado'
                          : 'Aliado Básico'}
                    </span>
                    {c.verificado !== false && (
                      <span className="font-semibold text-emerald-400">Verificado</span>
                    )}
                  </div>
                  <h2 className="text-base font-extrabold text-white group-hover:text-emerald-300">
                    {c.nombre}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {c.rubro}
                    {c.direccion ? ` · ${c.direccion}` : ''}
                  </p>
                </div>
              </Link>
            );
          })}
        </section>
      )}
    </div>
  );
}