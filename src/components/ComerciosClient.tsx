'use client';

import { useEffect, useState } from 'react';

type Comercio = {
  id: string;
  nombre: string;
  rubro: string;
  whatsapp?: string | null;
  precio_referencia?: string | null;
  direccion?: string | null;
  descripcion?: string | null;
  logo_url?: string | null;
  fotos_urls?: string[] | null;
  verificado?: boolean;
};

export function ComerciosClient() {
  const [comercios, setComercios] = useState<Comercio[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/comercios', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { comercios: [] }))
      .then((data: { comercios?: Comercio[] }) => {
        if (!active) return;
        const filtrados = (data.comercios ?? []).filter((c) => c.verificado !== false);
        setComercios(filtrados);
      })
      .catch(() => {
        if (active) setComercios([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((n) => (
          <div
            key={n}
            className="h-64 rounded-2xl border border-slate-800 bg-[#101926] animate-pulse"
          />
        ))}
      </section>
    );
  }

  if (comercios.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#101926] p-6 text-center text-sm text-slate-400">
        No hay comercios verificados para mostrar todavía.
      </div>
    );
  }

  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {comercios.map((c) => {
        const foto = c.fotos_urls?.[0] || c.logo_url || '/club-catacaos.png';
        return (
          <article
            key={c.id}
            className="overflow-hidden rounded-2xl border border-slate-800 bg-[#101926] flex flex-col"
          >
            <img
              src={foto}
              alt={c.nombre}
              className="h-40 w-full object-cover bg-slate-900"
            />
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                  {c.rubro}
                </span>
                <h2 className="text-base font-bold text-white mt-0.5">{c.nombre}</h2>
                {c.descripcion && (
                  <p className="text-xs text-slate-300 mt-1 line-clamp-2">{c.descripcion}</p>
                )}
                {c.direccion && (
                  <p className="text-[11px] text-slate-400 mt-1">{c.direccion}</p>
                )}
              </div>

              <div className="flex items-center justify-between text-xs border-t border-slate-800 pt-2.5">
                <span className="text-slate-300 font-medium">
                  {c.precio_referencia || 'Consultar'}
                </span>
                {c.whatsapp && (
                  <a
                    href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 hover:underline font-semibold"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}