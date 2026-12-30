'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ClubNav from '@/components/ClubNav';

type AreaClub =
  | 'beneficios'
  | 'social'
  | 'cultura'
  | 'deporte'
  | 'empresarial'
  | 'turismo';

type FrecuenciaAgenda =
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
  frecuencia: FrecuenciaAgenda;
  fecha_inicio: string;
  lugar?: string | null;
  precio_socio: number;
  precio_general: number;
  cupo?: number | null;
  imagen_url?: string | null;
};

const AREAS: { id: 'todas' | AreaClub; label: string; detalle: string }[] = [
  { id: 'todas', label: 'Todas las áreas', detalle: 'Vista general' },
  {
    id: 'beneficios',
    label: 'Beneficios',
    detalle: 'Descuentos, promociones, salud, educación y servicios',
  },
  {
    id: 'social',
    label: 'Social',
    detalle: 'Encuentros, celebraciones, familia y amistad',
  },
  {
    id: 'cultura',
    label: 'Cultura',
    detalle: 'Artesanía, gastronomía, historia, festivales y talleres',
  },
  {
    id: 'deporte',
    label: 'Deporte y Bienestar',
    detalle: 'Caminatas, ciclismo, deporte y salud preventiva',
  },
  {
    id: 'empresarial',
    label: 'Empresarial',
    detalle: 'Networking, capacitaciones, oportunidades y alianzas',
  },
  {
    id: 'turismo',
    label: 'Turismo y Experiencias',
    detalle: 'Rutas, excursiones, visitas especiales y experiencias',
  },
];

const FRECUENCIAS: { id: 'todas' | FrecuenciaAgenda; label: string; resumen: string }[] = [
  { id: 'todas', label: 'Todas', resumen: 'Cronograma completo' },
  { id: 'semanal', label: 'Semanal', resumen: 'Beneficio destacado y actividad comunitaria' },
  {
    id: 'mensual',
    label: 'Mensual',
    resumen: 'Encuentro con miembros y experiencia cultural/gastronómica',
  },
  { id: 'trimestral', label: 'Trimestral', resumen: 'Gran evento del club' },
  { id: 'semestral', label: 'Semestral', resumen: 'Encuentro empresarial' },
  { id: 'anual', label: 'Anual', resumen: 'Gran celebración de Club Catacaos' },
];

const AREA_LABELS: Record<AreaClub, string> = {
  beneficios: 'Beneficios',
  social: 'Social',
  cultura: 'Cultura',
  deporte: 'Deporte y Bienestar',
  empresarial: 'Empresarial',
  turismo: 'Turismo y Experiencias',
};

const FRECUENCIA_LABELS: Record<FrecuenciaAgenda, string> = {
  semanal: 'Semanal',
  mensual: 'Mensual',
  trimestral: 'Trimestral',
  semestral: 'Semestral',
  anual: 'Anual',
};

function formatearFecha(iso: string): string {
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return 'Por confirmar';
  return fecha.toLocaleDateString('es-PE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function AgendaPage() {
  const [areaActiva, setAreaActiva] = useState<'todas' | AreaClub>('todas');
  const [frecuenciaActiva, setFrecuenciaActiva] = useState<'todas' | FrecuenciaAgenda>('todas');
  const [eventos, setEventos] = useState<EventoClub[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargarEventos = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (areaActiva !== 'todas') params.set('area', areaActiva);
      if (frecuenciaActiva !== 'todas') params.set('frecuencia', frecuenciaActiva);

      const query = params.toString();
      const url = query ? `/api/eventos?${query}` : '/api/eventos';
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.ok) {
        setError(data?.error || 'No se pudo cargar la agenda del club.');
        setEventos([]);
        return;
      }

      setEventos(Array.isArray(data.eventos) ? (data.eventos as EventoClub[]) : []);
    } catch {
      setError('Error de red al consultar la agenda.');
      setEventos([]);
    } finally {
      setCargando(false);
    }
  }, [areaActiva, frecuenciaActiva]);

  useEffect(() => {
    void cargarEventos();
  }, [cargarEventos]);

  const areaSeleccionadaMeta = useMemo(
    () => AREAS.find((a) => a.id === areaActiva) ?? AREAS[0],
    [areaActiva]
  );

  return (
    <div className="min-h-screen bg-[#0b1318] text-white">
      <ClubNav />

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 pb-24">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Agenda Propia · Club Catacaos
            </span>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
              Agenda de Actividades
            </h1>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              {areaSeleccionadaMeta.detalle}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href="/experiencias"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
            >
              Pasaporte de Sellos
            </Link>
            <Link
              href="/pasaporte"
              className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-2 font-semibold text-teal-200 hover:bg-teal-500/20"
            >
              Mi Carnet QR
            </Link>
            <Link
              href="/comunidad"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
            >
              Fundadores
            </Link>
          </div>
        </header>

        {/* Filtro por las 6 áreas del club */}
        <section className="space-y-2 rounded-2xl border border-slate-800 bg-[#111c23] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
            Áreas del club
          </p>
          <div className="flex flex-wrap gap-2">
            {AREAS.map((area) => {
              const activa = areaActiva === area.id;
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setAreaActiva(area.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    activa
                      ? 'border-teal-400 bg-teal-400 text-slate-950'
                      : 'border-slate-700 bg-[#0b1318] text-slate-300 hover:border-teal-400/50'
                  }`}
                >
                  {area.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Filtro por frecuencia de agenda */}
        <section className="space-y-2 rounded-2xl border border-slate-800 bg-[#111c23] p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
            Frecuencia de agenda
          </p>
          <div className="flex flex-wrap gap-2">
            {FRECUENCIAS.map((freq) => {
              const activa = frecuenciaActiva === freq.id;
              return (
                <button
                  key={freq.id}
                  type="button"
                  onClick={() => setFrecuenciaActiva(freq.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    activa
                      ? 'border-teal-400 bg-teal-500/20 text-teal-200'
                      : 'border-slate-700 bg-[#0b1318] text-slate-300 hover:border-teal-400/50'
                  }`}
                >
                  {freq.label}
                </button>
              );
            })}
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Listado de eventos */}
        {cargando ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-400">
            Cargando actividades...
          </div>
        ) : eventos.length === 0 ? (
          <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#111c23] p-6">
            <div>
              <h2 className="text-base font-bold text-white">
                Aún no hay actividades programadas con este filtro
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Esta es la cadencia oficial de la agenda propia de Club Catacaos:
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FRECUENCIAS.filter((f) => f.id !== 'todas').map((f) => (
                <div
                  key={f.id}
                  className="rounded-xl border border-slate-800 bg-[#0b1318] p-3.5 text-xs"
                >
                  <p className="font-bold text-teal-300">{f.label}</p>
                  <p className="mt-1 text-slate-300">{f.resumen}</p>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="grid gap-4 sm:grid-cols-2">
            {eventos.map((ev) => (
              <article
                key={ev.id}
                className="flex flex-col justify-between space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-2.5 py-0.5 font-semibold text-teal-200">
                      {AREA_LABELS[ev.area] ?? ev.area}
                    </span>
                    <span className="rounded-full border border-slate-700 bg-[#0b1318] px-2.5 py-0.5 text-slate-300">
                      {FRECUENCIA_LABELS[ev.frecuencia] ?? ev.frecuencia}
                    </span>
                    {typeof ev.cupo === 'number' && ev.cupo > 0 && (
                      <span className="rounded-full border border-slate-700 bg-[#0b1318] px-2.5 py-0.5 text-slate-400">
                        Cupo: {ev.cupo}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-white">{ev.titulo}</h2>
                  {ev.descripcion && (
                    <p className="text-xs leading-relaxed text-slate-300">
                      {ev.descripcion}
                    </p>
                  )}
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-3 text-xs text-slate-400">
                  <p>
                    Fecha:{' '}
                    <strong className="text-slate-200">
                      {formatearFecha(ev.fecha_inicio)}
                    </strong>
                    {ev.lugar ? ` · ${ev.lugar}` : ''}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p>
                      Miembros:{' '}
                      <strong className="text-teal-300">
                        {Number(ev.precio_socio) === 0
                          ? 'Incluido / Gratis'
                          : `S/. ${Number(ev.precio_socio).toFixed(2)}`}
                      </strong>{' '}
                      · General: S/. {Number(ev.precio_general).toFixed(2)}
                    </p>
                    <Link
                      href={`/experiencias?evento=${encodeURIComponent(ev.id)}`}
                      className="font-semibold text-teal-300 hover:underline"
                    >
                      Registrar sello →
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}