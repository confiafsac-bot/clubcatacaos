'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { HeaderInicio } from '@/components/HeaderInicio';

type BeneficioPublico = {
  id: string;
  comercio_id: string;
  comercio_nombre?: string | null;
  titulo: string;
  descripcion?: string | null;
  descuento_pct?: number | null;
  imagen_url?: string | null;
  activo?: boolean | null;
};

export default function BeneficiosPage() {
  const [beneficios, setBeneficios] = useState<BeneficioPublico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      setErrorMsg(null);
      try {
        let res = await fetch('/api/beneficios?activos=1', { cache: 'no-store' });
        if (res.status === 404) {
          res = await fetch('/api/comercios/beneficios?activos=1', { cache: 'no-store' });
        }
        const data = await res.json().catch(() => null);
        if (!cancelado) {
          if (!res.ok) {
            setErrorMsg(data?.error || 'No se pudieron cargar los beneficios.');
            setBeneficios([]);
          } else {
            const lista = Array.isArray(data?.beneficios)
              ? (data.beneficios as BeneficioPublico[])
              : [];
            setBeneficios(lista);
          }
        }
      } catch {
        if (!cancelado) {
          setErrorMsg('Error de red al consultar los beneficios.');
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    void cargar();
    return () => {
      cancelado = true;
    };
  }, []);

  const filtrados = beneficios.filter((b) => {
    if (b.activo === false) return false;
    const q = busqueda.trim().toLowerCase();
    if (!q) return true;
    return (
      String(b.titulo ?? '').toLowerCase().includes(q) ||
      String(b.descripcion ?? '').toLowerCase().includes(q) ||
      String(b.comercio_nombre ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-[#0b1318] text-white">
      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
        <HeaderInicio subtitulo="Beneficios activos para socios con Carnet QR vigente" />

        <section className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">Beneficios del Club</h2>
            <p className="text-xs text-slate-400">
              Presenta tu código QR en caja para hacer válida cada promoción.
            </p>
          </div>
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar beneficio o negocio..."
            className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-3.5 py-2 text-xs text-white outline-none focus:border-teal-400 sm:w-64"
          />
        </section>

        {cargando ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-400">
            Cargando beneficios activos...
          </div>
        ) : errorMsg ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/60 p-6 text-xs text-rose-200">
            {errorMsg}
          </div>
        ) : filtrados.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-400">
            No hay beneficios publicados que coincidan con tu búsqueda.
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtrados.map((b) => (
              <article
                key={b.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#111c23]"
              >
                <div>
                  {b.imagen_url ? (
                    <img
                      src={b.imagen_url}
                      alt={b.titulo}
                      className="h-44 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-44 w-full items-center justify-center bg-[#0b1318] text-xs text-slate-500">
                      Sin foto del beneficio
                    </div>
                  )}

                  <div className="space-y-2 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-teal-300">
                        {b.comercio_nombre || 'Negocio Aliado'}
                      </span>
                      {typeof b.descuento_pct === 'number' && b.descuento_pct > 0 && (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                          {b.descuento_pct}% dto.
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-white">{b.titulo}</h3>
                    {b.descripcion && (
                      <p className="text-xs text-slate-300">{b.descripcion}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs">
                  <Link
                    href={`/comercios/${encodeURIComponent(b.comercio_id)}`}
                    className="font-semibold text-teal-300 hover:underline"
                  >
                    Ver negocio
                  </Link>
                  <Link
                    href="/pasaporte"
                    className="rounded-lg bg-emerald-400 px-3 py-1.5 font-extrabold text-slate-950 hover:bg-emerald-300"
                  >
                    Ver mi QR
                  </Link>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}