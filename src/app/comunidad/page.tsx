'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import ClubNav from '@/components/ClubNav';

type Fundador = {
  codigo: string;
  titular: string;
  estado: string;
  categoria_miembro: string;
  numero_fundador: number;
  creado_en: string | null;
};

type RespuestaFundadores = {
  ok: boolean;
  cupo_maximo?: number;
  total?: number;
  fundadores?: Fundador[];
  error?: string;
};

const AREAS = [
  'todas',
  'beneficios',
  'social',
  'cultura',
  'deporte',
  'empresarial',
  'turismo',
] as const;

export default function ComunidadPage() {
  const [fundadores, setFundadores] = useState<Fundador[]>([]);
  const [cupoMaximo, setCupoMaximo] = useState(100);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [areaActiva, setAreaActiva] = useState<(typeof AREAS)[number]>('todas');
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    fetch('/api/comunidad/fundadores?limit=100', { cache: 'no-store' })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as RespuestaFundadores | null;
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || `Error HTTP ${res.status}`);
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        setFundadores(Array.isArray(data.fundadores) ? data.fundadores : []);
        setCupoMaximo(Number(data.cupo_maximo) || 100);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'No se pudo cargar Fundadores.');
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
    return fundadores.filter((f) => {
      if (!q) return true;
      return (
        f.codigo.toLowerCase().includes(q) ||
        f.titular.toLowerCase().includes(q) ||
        String(f.numero_fundador).includes(q)
      );
    });
  }, [fundadores, busqueda]);

  const cuposDisponibles = Math.max(0, cupoMaximo - fundadores.length);

  return (
    <div className="min-h-screen bg-[#0b1318] text-white">
      <ClubNav />

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 pb-24">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-300">
              Comunidad · Club Catacaos
            </p>
            <h1 className="text-2xl font-bold text-white">Miembros Fundadores</h1>
            <p className="text-xs text-slate-400">
              Cupo inicial 1–{cupoMaximo} · {fundadores.length} registrados · {cuposDisponibles}{' '}
              disponibles
            </p>
          </div>
          <Link
            href="/pasaporte"
            className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-300"
          >
            Solicitar pase fundador
          </Link>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-[#101926] p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por código (CC-...), nombre o número..."
              className="flex-1 min-w-[220px] rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {AREAS.map((area) => (
                <button
                  key={area}
                  type="button"
                  onClick={() => setAreaActiva(area)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                    areaActiva === area
                      ? 'bg-teal-400 text-slate-950'
                      : 'border border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {area}
                </button>
              ))}
            </div>
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-2xl border border-slate-800 bg-[#101926]"
              />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-5 text-sm text-rose-200">
            No se pudo cargar la comunidad: {error}
          </div>
        ) : filtrados.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#101926] p-6 text-center text-sm text-slate-400">
            Aún no hay fundadores registrados que coincidan con la búsqueda.
          </div>
        ) : (
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtrados.map((f) => (
              <article
                key={`${f.codigo}-${f.numero_fundador}`}
                className="rounded-2xl border border-slate-800 bg-[#101926] p-4 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-amber-400/15 border border-amber-400/40 px-2.5 py-1 text-xs font-extrabold text-amber-300">
                    Fundador #{f.numero_fundador}
                  </span>
                  <span className="text-[11px] font-semibold uppercase text-emerald-400">
                    {f.estado}
                  </span>
                </div>
                <div>
                  <h2 className="text-base font-bold text-white">{f.titular}</h2>
                  <p className="text-xs text-slate-400 font-mono">{f.codigo}</p>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}