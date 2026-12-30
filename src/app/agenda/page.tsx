'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

type AreaClub =
  | 'beneficios'
  | 'social'
  | 'cultura'
  | 'deporte'
  | 'empresarial'
  | 'turismo';

type FrecuenciaEvento =
  | 'semanal'
  | 'mensual'
  | 'trimestral'
  | 'semestral'
  | 'anual';

type EventoClub = {
  id: string;
  titulo: string;
  descripcion?: string | null;
  area: AreaClub;
  frecuencia: FrecuenciaEvento;
  lugar?: string | null;
  fecha_inicio: string;
  cupo_maximo?: number | null;
};

const AREAS: { id: 'todas' | AreaClub; label: string }[] = [
  { id: 'todas', label: 'Todas las áreas' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'social', label: 'Social' },
  { id: 'cultura', label: 'Cultura' },
  { id: 'deporte', label: 'Deporte y Bienestar' },
  { id: 'empresarial', label: 'Empresarial' },
  { id: 'turismo', label: 'Turismo y Experiencias' },
];

const FRECUENCIAS: { id: 'todas' | FrecuenciaEvento; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'semanal', label: 'Semanal' },
  { id: 'mensual', label: 'Mensual' },
  { id: 'trimestral', label: 'Trimestral' },
  { id: 'semestral', label: 'Semestral' },
  { id: 'anual', label: 'Anual' },
];

const AREA_LABELS: Record<AreaClub, string> = {
  beneficios: 'Beneficios',
  social: 'Social',
  cultura: 'Cultura',
  deporte: 'Deporte y Bienestar',
  empresarial: 'Empresarial',
  turismo: 'Turismo y Experiencias',
};

function normalizarArea(raw: unknown): AreaClub {
  const v = String(raw ?? '').trim().toLowerCase();
  if (
    v === 'beneficios' ||
    v === 'social' ||
    v === 'cultura' ||
    v === 'deporte' ||
    v === 'empresarial' ||
    v === 'turismo'
  ) {
    return v;
  }
  return 'social';
}

function normalizarFrecuencia(raw: unknown): FrecuenciaEvento {
  const v = String(raw ?? '').trim().toLowerCase();
  if (
    v === 'semanal' ||
    v === 'mensual' ||
    v === 'trimestral' ||
    v === 'semestral' ||
    v === 'anual'
  ) {
    return v;
  }
  return 'mensual';
}

function formatearFecha(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Por confirmar';
  return d.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AgendaPage() {
  const [eventos, setEventos] = useState<EventoClub[]>([]);
  const [area, setArea] = useState<'todas' | AreaClub>('todas');
  const [frecuencia, setFrecuencia] = useState<'todas' | FrecuenciaEvento>('todas');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarEventos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch('/api/eventos', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'No se pudo cargar la agenda del club.');
        setEventos([]);
        return;
      }

      const lista = Array.isArray(data?.eventos) ? data.eventos : [];
      const normalizados: EventoClub[] = lista.map(
        (ev: Record<string, unknown>, idx: number) => ({
          id: String(ev.id ?? `ev-${idx}`),
          titulo: String(ev.titulo ?? 'Actividad del Club'),
          descripcion:
            typeof ev.descripcion === 'string' && ev.descripcion.trim()
              ? ev.descripcion.trim()
              : null,
          area: normalizarArea(ev.area),
          frecuencia: normalizarFrecuencia(ev.frecuencia),
          lugar:
            typeof ev.lugar === 'string' && ev.lugar.trim()
              ? ev.lugar.trim()
              : null,
          fecha_inicio: String(ev.fecha_inicio ?? ev.creado_en ?? ''),
          cupo_maximo:
            typeof ev.cupo_maximo === 'number' ? ev.cupo_maximo : null,
        })
      );
      setEventos(normalizados);
    } catch {
      setError('Error de red al consultar /api/eventos.');
      setEventos([]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarEventos();
  }, [cargarEventos]);

  const filtrados = useMemo(() => {
    return eventos.filter((ev) => {
      if (area !== 'todas' && ev.area !== area) return false;
      if (frecuencia !== 'todas' && ev.frecuencia !== frecuencia) return false;
      return true;
    });
  }, [eventos, area, frecuencia]);

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Agenda del Club · Club Catacaos
            </span>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
              Actividades y Encuentros
            </h1>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Programación semanal, mensual, trimestral, semestral y anual en las 6 áreas.
            </p>
          </div>
          <div className="flex gap-2 text-xs">
            <Link
              href="/experiencias"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
            >
              Mis Sellos
            </Link>
            <Link
              href="/pasaporte"
              className="rounded-xl bg-teal-400 px-3 py-2 font-bold text-slate-950 hover:bg-teal-300"
            >
              Mi Carnet QR
            </Link>
          </div>
        </header>

        <div className="flex flex-wrap gap-2">
          {FRECUENCIAS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFrecuencia(f.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                frecuencia === f.id
                  ? 'border-teal-400 bg-teal-400 text-slate-950'
                  : 'border-slate-700 bg-[#111c23] text-slate-300 hover:border-teal-400/50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {AREAS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setArea(a.id)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                area === a.id
                  ? 'border-teal-400/70 bg-teal-500/20 text-teal-200'
                  : 'border-slate-800 bg-[#0b1318] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-xs text-rose-200"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void cargarEventos()}
              className="rounded-lg border border-rose-300/40 px-3 py-1 font-semibold text-rose-100 hover:bg-rose-900/60"
            >
              Reintentar
            </button>
          </div>
        )}

        {cargando ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((n) => (
              <div
                key={n}
                className="h-36 animate-pulse rounded-2xl border border-slate-800 bg-[#111c23]"
              />
            ))}
          </div>
        ) : filtrados.length === 0 ? (
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-300">
            <p className="font-semibold text-white">
              No hay actividades registradas con esos filtros todavía.
            </p>
            {(area !== 'todas' || frecuencia !== 'todas') && (
              <button
                type="button"
                onClick={() => {
                  setArea('todas');
                  setFrecuencia('todas');
                }}
                className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-1.5 font-semibold text-teal-200 hover:bg-teal-500/20"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {filtrados.map((ev) => (
              <article
                key={ev.id}
                className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-2.5 py-0.5 font-semibold text-teal-200">
                      {AREA_LABELS[ev.area]} · {ev.frecuencia}
                    </span>
                    <span className="text-slate-400">
                      {formatearFecha(ev.fecha_inicio)}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-white">{ev.titulo}</h2>
                  {ev.descripcion && (
                    <p className="text-xs leading-relaxed text-slate-300">
                      {ev.descripcion}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-2.5 text-[11px] text-teal-300">
                  <span>{ev.lugar ? `Lugar: ${ev.lugar}` : 'Por confirmar'}</span>
                  {typeof ev.cupo_maximo === 'number' && ev.cupo_maximo > 0 && (
                    <span className="text-slate-400">
                      Cupo: {ev.cupo_maximo}
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}