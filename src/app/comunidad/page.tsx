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

type MiembroFundador = {
  codigo: string;
  titular?: string | null;
  numero_fundador?: number | null;
  categoria_miembro?: string | null;
};

type PublicacionComunidad = {
  id: string;
  titulo: string;
  resumen: string;
  area: AreaClub;
  autor?: string | null;
  destacado?: boolean;
  creado_en: string;
};

const AREAS: { id: 'todas' | AreaClub; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'social', label: 'Social' },
  { id: 'cultura', label: 'Cultura' },
  { id: 'deporte', label: 'Deporte y Bienestar' },
  { id: 'empresarial', label: 'Empresarial' },
  { id: 'turismo', label: 'Turismo y Experiencias' },
];

const AREA_LABELS: Record<AreaClub, string> = {
  beneficios: 'Beneficios',
  social: 'Social',
  cultura: 'Cultura',
  deporte: 'Deporte y Bienestar',
  empresarial: 'Empresarial',
  turismo: 'Turismo y Experiencias',
};

const PUBLICACIONES_BASE: PublicacionComunidad[] = [
  {
    id: 'muro-fundadores',
    titulo: 'Reconocimiento permanente a los 100 Miembros Fundadores',
    resumen:
      'Los primeros 100 integrantes de Club Catacaos conservan su número de fundador y distinción en la comunidad, sumándose a la agenda semanal, mensual, trimestral, semestral y anual.',
    area: 'social',
    autor: 'Dirección Club Catacaos',
    destacado: true,
    creado_en: '2026-12-15T10:00:00.000Z',
  },
  {
    id: 'muro-cultura',
    titulo: 'Rutas de artesanía, picanterías y saberes de Catacaos',
    resumen:
      'Comparte tus hallazgos en talleres de paja toquilla, cerámica de Simbilá y encuentros gastronómicos junto a los Negocios Aliados.',
    area: 'cultura',
    autor: 'Área de Cultura',
    creado_en: '2026-12-20T16:30:00.000Z',
  },
  {
    id: 'muro-empresarial',
    titulo: 'Red de Negocios Aliados: Básico gratis y upgrades opcionales',
    resumen:
      'Los comercios ingresan sin costo en su ficha básica y pueden activar campañas Destacadas (S/ 49/mes) o Patrocinadas (desde S/ 200) para conectar con miembros activos.',
    area: 'empresarial',
    autor: 'Club Empresarial',
    creado_en: '2026-12-27T09:00:00.000Z',
  },
];

function normalizarArea(raw: unknown): AreaClub {
  const val = String(raw ?? '').trim().toLowerCase();
  if (
    val === 'beneficios' ||
    val === 'social' ||
    val === 'cultura' ||
    val === 'deporte' ||
    val === 'empresarial' ||
    val === 'turismo'
  ) {
    return val;
  }
  return 'social';
}

export default function ComunidadPage() {
  const [areaActiva, setAreaActiva] = useState<'todas' | AreaClub>('todas');
  const [fundadores, setFundadores] = useState<MiembroFundador[]>([]);
  const [publicaciones, setPublicaciones] =
    useState<PublicacionComunidad[]>(PUBLICACIONES_BASE);
  const [cargando, setCargando] = useState(true);

  const cargarComunidad = useCallback(async () => {
    setCargando(true);
    try {
      const [resFundadores, resEventos] = await Promise.allSettled([
        fetch('/api/comunidad/fundadores', { cache: 'no-store' }),
        fetch('/api/eventos', { cache: 'no-store' }),
      ]);

      if (resFundadores.status === 'fulfilled' && resFundadores.value.ok) {
        const data = await resFundadores.value.json().catch(() => null);
        if (Array.isArray(data?.fundadores)) {
          setFundadores(data.fundadores as MiembroFundador[]);
        }
      }

      if (resEventos.status === 'fulfilled' && resEventos.value.ok) {
        const data = await resEventos.value.json().catch(() => null);
        const eventos = Array.isArray(data?.eventos) ? data.eventos : [];
        if (eventos.length > 0) {
          const desdeEventos: PublicacionComunidad[] = eventos
            .slice(0, 6)
            .map((ev: Record<string, unknown>, idx: number) => ({
              id: String(ev.id ?? `ev-${idx}`),
              titulo: String(ev.titulo ?? 'Actividad del Club'),
              resumen: String(
                ev.descripcion ??
                  `Encuentro ${String(ev.frecuencia ?? 'del club')}${
                    ev.lugar ? ` en ${String(ev.lugar)}` : ''
                  }.`
              ),
              area: normalizarArea(ev.area),
              autor: `Agenda ${String(ev.frecuencia ?? 'Club Catacaos')}`,
              creado_en: String(ev.fecha_inicio ?? new Date().toISOString()),
            }));
          setPublicaciones([...PUBLICACIONES_BASE, ...desdeEventos]);
        }
      }
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarComunidad();
  }, [cargarComunidad]);

  const publicacionesFiltradas = useMemo(() => {
    if (areaActiva === 'todas') return publicaciones;
    return publicaciones.filter((p) => p.area === areaActiva);
  }, [publicaciones, areaActiva]);

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Comunidad · Club Catacaos
            </span>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
              Muro del Club y Fundadores
            </h1>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Encuentros, novedades y reconocimiento permanente a quienes impulsaron el club desde el inicio.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href="/perfil"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
            >
              Mi perfil
            </Link>
            <Link
              href="/pasaporte"
              className="rounded-xl bg-teal-400 px-3 py-2 font-bold text-slate-950 hover:bg-teal-300"
            >
              Mi Carnet QR
            </Link>
          </div>
        </header>

        {/* Reconocimiento a Miembros Fundadores */}
        <section className="space-y-4 rounded-2xl border border-teal-500/35 bg-[#111c23] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-0.5 text-[11px] font-semibold text-amber-200">
                Primeros 100 integrantes
              </span>
              <h2 className="mt-2 text-lg font-bold text-white sm:text-xl">
                Miembros Fundadores
              </h2>
            </div>
            <span className="text-xs font-semibold text-teal-300">
              {fundadores.length > 0
                ? `${Math.min(fundadores.length, 100)} / 100 registrados`
                : 'Cupo fundacional abierto'}
            </span>
          </div>

          {cargando ? (
            <p className="text-xs text-slate-400">
              Cargando cuadro de fundadores...
            </p>
          ) : fundadores.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1318] p-4 text-xs text-slate-300">
              El cuadro oficial de Miembros Fundadores se actualiza conforme se
              aprueban las primeras 100 membresías fundacionales.{' '}
              <Link
                href="/pasaporte"
                className="font-semibold text-teal-300 underline hover:text-teal-200"
              >
                Solicita o revisa tu carnet aquí
              </Link>
              .
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {fundadores.slice(0, 100).map((f, idx) => (
                <div
                  key={`${f.codigo}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0b1318] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {f.titular || 'Miembro Fundador'}
                    </p>
                    <p className="font-mono text-[11px] text-slate-400">
                      {f.codigo}
                    </p>
                  </div>
                  <span className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200">
                    #{f.numero_fundador ?? idx + 1}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Filtro por áreas */}
        <section className="flex flex-wrap gap-2">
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
                    : 'border-slate-700 bg-[#111c23] text-slate-300 hover:border-teal-400/50'
                }`}
              >
                {area.label}
              </button>
            );
          })}
        </section>

        {/* Muro de publicaciones */}
        <section className="space-y-4">
          {publicacionesFiltradas.map((pub) => (
            <article
              key={pub.id}
              className={`space-y-2.5 rounded-2xl border p-5 ${
                pub.destacado
                  ? 'border-teal-400/45 bg-teal-950/20'
                  : 'border-slate-800 bg-[#111c23]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-2.5 py-0.5 font-semibold text-teal-200">
                  {AREA_LABELS[pub.area]}
                </span>
                <span className="text-slate-400">
                  {pub.autor || 'Club Catacaos'} ·{' '}
                  {new Date(pub.creado_en).toLocaleDateString('es-PE', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
              <h2 className="text-lg font-bold text-white">{pub.titulo}</h2>
              <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                {pub.resumen}
              </p>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}