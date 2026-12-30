'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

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

const RUBROS = [
  { key: 'todos', label: 'Todos' },
  { key: 'picanteria', label: 'Picanterías' },
  { key: 'artesania', label: 'Artesanía' },
  { key: 'hospedaje', label: 'Hospedaje' },
  { key: 'tour', label: 'Tours' },
  { key: 'otro', label: 'Otros' },
] as const;

const FALLBACK_LOGO_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="24" fill="#0b8064"/><circle cx="64" cy="64" r="38" fill="none" stroke="#fbbf24" stroke-width="6"/><text x="64" y="75" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="700" fill="#ffffff">CC</text></svg>`
  );

export function BrandLogo({
  className = 'h-11 w-11',
  srcOverride,
}: {
  className?: string;
  srcOverride?: string | null;
}) {
  const candidatos = useMemo(() => {
    const lista: string[] = [];
    if (srcOverride && srcOverride.trim()) lista.push(srcOverride.trim());
    lista.push('/club-catacaos.png');
    lista.push(FALLBACK_LOGO_SVG);
    return Array.from(new Set(lista));
  }, [srcOverride]);

  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [candidatos]);

  const src = candidatos[idx] ?? FALLBACK_LOGO_SVG;

  return (
    <img
      src={src}
      alt="Club Catacaos"
      loading="eager"
      decoding="sync"
      onError={() => {
        setIdx((prev) => (prev + 1 < candidatos.length ? prev + 1 : candidatos.length - 1));
      }}
      className={`${className} rounded-xl object-cover border border-slate-700 bg-slate-900 shrink-0`}
    />
  );
}

export function ComerciosClient() {
  const [comercios, setComercios] = useState<Comercio[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [rubroActivo, setRubroActivo] = useState<string>('todos');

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

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return comercios.filter((c) => {
      const matchRubro =
        rubroActivo === 'todos' || (c.rubro || 'otro').toLowerCase() === rubroActivo;
      if (!matchRubro) return false;
      if (!q) return true;
      const texto = [c.nombre, c.rubro, c.descripcion, c.direccion, c.precio_referencia]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return texto.includes(q);
    });
  }, [comercios, busqueda, rubroActivo]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-[#101926] p-3.5 space-y-3">
        <div className="flex items-center gap-2">
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar picantería, filigrana, calle Comercio, precio..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda('')}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-xs text-slate-300 hover:text-white"
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {RUBROS.map((r) => {
            const active = rubroActivo === r.key;
            const count =
              r.key === 'todos'
                ? comercios.length
                : comercios.filter((c) => (c.rubro || 'otro').toLowerCase() === r.key).length;

            return (
              <button
                key={r.key}
                type="button"
                onClick={() => setRubroActivo(r.key)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-400 text-slate-950'
                    : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                }`}
              >
                {r.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((n) => (
            <div
              key={n}
              className="h-64 rounded-2xl border border-slate-800 bg-[#101926] animate-pulse"
            />
          ))}
        </section>
      ) : filtrados.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#101926] p-6 text-center text-sm text-slate-400">
          No hay comercios que coincidan con el filtro seleccionado.
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtrados.map((c) => {
            const foto = c.fotos_urls?.[0] || c.logo_url || FALLBACK_LOGO_SVG;
            const fichaHref = `/comercios/${encodeURIComponent(c.id)}`;
            return (
              <article
                key={c.id}
                className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#101926] flex flex-col transition hover:border-emerald-400/60"
              >
                <Link href={fichaHref} className="block overflow-hidden bg-slate-900">
                  <img
                    src={foto}
                    alt={c.nombre}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fallbackApplied) return;
                      img.dataset.fallbackApplied = '1';
                      img.src = FALLBACK_LOGO_SVG;
                    }}
                    className="h-40 w-full object-cover transition group-hover:scale-[1.02]"
                  />
                </Link>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <span className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                      {c.rubro}
                    </span>
                    <Link href={fichaHref} className="block">
                      <h2 className="text-base font-bold text-white mt-0.5 group-hover:text-emerald-300">
                        {c.nombre}
                      </h2>
                    </Link>
                    {c.descripcion && (
                      <p className="text-xs text-slate-300 mt-1 line-clamp-2">{c.descripcion}</p>
                    )}
                    {c.direccion && (
                      <p className="text-[11px] text-slate-400 mt-1">{c.direccion}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs border-t border-slate-800 pt-2.5">
                    <span className="text-slate-300 font-medium">
                      {c.precio_referencia || 'Consultar'}
                    </span>
                    <div className="flex items-center gap-3">
                      {c.whatsapp && (
                        <a
                          href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-slate-300 hover:text-emerald-300 font-medium"
                        >
                          WhatsApp
                        </a>
                      )}
                      <Link
                        href={fichaHref}
                        className="text-emerald-400 hover:underline font-semibold"
                      >
                        Ver ficha →
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}