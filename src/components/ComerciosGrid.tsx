'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
export type ComercioItem = {
  id: string;
  nombre: string;
  rubro?: string | null;
  whatsapp?: string | null;
  precio_referencia?: string | null;
  direccion?: string | null;
  descripcion?: string | null;
  logo_url?: string | null;
  fotos_urls?: string[] | null;
  verificado?: boolean | null;
  estado_pago?: string | null;
};
type Props = {
  comercios: ComercioItem[];
};
const FILTROS = [
  { key: 'todos', label: 'Todos' },
  { key: 'picanteria', label: 'Picanterías' },
  { key: 'artesania', label: 'Artesanía' },
  { key: 'hospedaje', label: 'Hoteles' },
  { key: 'tour', label: 'Tours' },
  { key: 'otro', label: 'Otros' },
];
const ETIQUETA_RUBRO: Record<string, string> = {
  picanteria: 'Picantería',
  artesania: 'Artesanía',
  hospedaje: 'Hospedaje',
  tour: 'Tour',
  otro: 'Comercio',
};
export function ComerciosGrid({ comercios }: Props) {
  const [rubroActivo, setRubroActivo] = useState('todos');
  const filtrados = useMemo(() => {
    if (rubroActivo === 'todos') return comercios;
    return comercios.filter(
      (c) => (c.rubro || 'otro').toLowerCase() === rubroActivo
    );
  }, [comercios, rubroActivo]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {FILTROS.map((f) => {
          const active = rubroActivo === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setRubroActivo(f.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-teal-400 text-slate-950'
                  : 'border border-slate-700 bg-[#111c23] text-slate-300 hover:border-slate-500'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      {filtrados.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-center text-sm text-slate-400">
          No hay comercios en este rubro todavía.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtrados.map((comercio) => {
            const portada =
              comercio.fotos_urls?.[0] || comercio.logo_url || null;
            const tieneLogoDistinto =
              Boolean(comercio.logo_url) && comercio.logo_url !== portada;
            const rubroKey = (comercio.rubro || 'otro').toLowerCase();
            const rubroTexto = ETIQUETA_RUBRO[rubroKey] || comercio.rubro || 'Comercio';
            return (
              <Link
                key={comercio.id}
                href={`/comercios/${encodeURIComponent(comercio.id)}`}
                className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#111c23] transition hover:border-teal-400/60"
              >
                <div className="relative h-40 w-full bg-[#070c12]">
                  {portada ? (
                    <img
                      src={portada}
                      alt={comercio.nombre}
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
                      Sin portada
                    </div>
                  )}
                  {comercio.logo_url && (
                    <div
                      className={`absolute bottom-2.5 left-3 flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border-2 border-[#111c23] bg-slate-950 shadow ${
                        tieneLogoDistinto ? 'ring-1 ring-teal-400/50' : ''
                      }`}
                    >
                      <img
                        src={comercio.logo_url}
                        alt={`Logo ${comercio.nombre}`}
                        onError={(e) => {
                          const parent = e.currentTarget.parentElement;
                          if (parent) parent.style.display = 'none';
                        }}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                </div>
                <div className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
                      {rubroTexto}
                    </span>
                    {comercio.verificado && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Verificado
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-white group-hover:text-teal-300">
                    {comercio.nombre}
                  </h3>
                  {comercio.direccion && (
                    <p className="line-clamp-1 text-xs text-slate-400">
                      {comercio.direccion}
                    </p>
                  )}
                  {comercio.descripcion && (
                    <p className="line-clamp-2 text-xs text-slate-300">
                      {comercio.descripcion}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
                    <span>{comercio.precio_referencia || 'Consultar'}</span>
                    <span className="font-semibold text-teal-300">
                      Ver ficha →
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
