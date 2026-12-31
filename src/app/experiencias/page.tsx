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

type SelloExperiencia = {
  id: string;
  pase_codigo: string;
  titulo: string;
  area: AreaClub;
  evento_id?: string | null;
  comercio_id?: string | null;
  creado_en: string;
};

const STORAGE_MI_CARNET_KEY = 'clubcatacaos_mi_carnet_codigo';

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

function normalizarCodigo(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '-');
}

function normalizarArea(raw: unknown): AreaClub {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val === 'experiencias' || val === 'familia') return 'turismo';
  if (val === 'comunidad') return 'social';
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
  return 'turismo';
}

export default function ExperienciasPage() {
  const [codigoPase, setCodigoPase] = useState('');
  const [areaActiva, setAreaActiva] = useState<'todas' | AreaClub>('todas');
  const [sellos, setSellos] = useState<SelloExperiencia[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Formulario rápido para registrar un sello de experiencia
  const [tituloSello, setTituloSello] = useState('');
  const [areaSello, setAreaSello] = useState<AreaClub>('cultura');
  const [guardandoSello, setGuardandoSello] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const cargarSellos = useCallback(async (codigoManual?: string) => {
    setCargando(true);
    setError(null);
    try {
      let cod = normalizarCodigo(codigoManual || '');
      if (!cod) {
        try {
          cod = normalizarCodigo(
            window.localStorage.getItem(STORAGE_MI_CARNET_KEY) || ''
          );
        } catch {}
      }

      if (!cod) {
        const resCarnet = await fetch('/api/pasaporte/mi-carnet', {
          cache: 'no-store',
        });
        const dataCarnet = await resCarnet.json().catch(() => null);
        if (dataCarnet?.pase?.codigo) {
          cod = normalizarCodigo(String(dataCarnet.pase.codigo));
          try {
            window.localStorage.setItem(STORAGE_MI_CARNET_KEY, cod);
          } catch {}
        }
      }

      setCodigoPase(cod);

      if (!cod) {
        setSellos([]);
        setCargando(false);
        return;
      }

      const res = await fetch(
        `/api/pasaporte/sellos?codigo=${encodeURIComponent(cod)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) {
        const localRaw = window.localStorage.getItem(
          `clubcatacaos_sellos_${cod}`
        );
        const locales = localRaw ? (JSON.parse(localRaw) as SelloExperiencia[]) : [];
        setSellos(Array.isArray(locales) ? locales : []);
        return;
      }

      const data = await res.json().catch(() => null);
      const lista = Array.isArray(data?.sellos) ? data.sellos : [];
      const normalizados: SelloExperiencia[] = lista.map(
        (item: Record<string, unknown>, idx: number) => ({
          id: String(item.id ?? `sello-${idx}`),
          pase_codigo: normalizarCodigo(String(item.pase_codigo ?? cod)),
          titulo: String(item.titulo ?? 'Experiencia del Club'),
          area: normalizarArea(item.area),
          evento_id: (item.evento_id as string | null) ?? null,
          comercio_id: (item.comercio_id as string | null) ?? null,
          creado_en: String(item.creado_en ?? new Date().toISOString()),
        })
      );
      setSellos(normalizados);
    } catch {
      setError('No se pudieron cargar los sellos de tu pasaporte.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarSellos();
  }, [cargarSellos]);

  const handleBuscar = (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(null);
    const limpio = normalizarCodigo(codigoPase);
    if (limpio) {
      try {
        window.localStorage.setItem(STORAGE_MI_CARNET_KEY, limpio);
      } catch {}
    }
    void cargarSellos(limpio);
  };

  const handleAgregarSello = async (e: React.FormEvent) => {
    e.preventDefault();
    setAviso(null);
    setError(null);

    const limpio = normalizarCodigo(codigoPase);
    const tituloLimpio = tituloSello.trim();
    if (!limpio) {
      setError('Ingresa primero un código de carnet (ej. CC-37901).');
      return;
    }
    if (!tituloLimpio) {
      setError('Escribe el nombre de la ruta, taller o visita.');
      return;
    }

    setGuardandoSello(true);
    try {
      const res = await fetch('/api/pasaporte/sellos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pase_codigo: limpio,
          titulo: tituloLimpio,
          area: areaSello,
        }),
      });

      if (res.ok) {
        setTituloSello('');
        setAviso('Sello registrado en tu Pasaporte de Experiencias.');
        await cargarSellos(limpio);
        return;
      }

      const nuevoLocal: SelloExperiencia = {
        id: `local-${Date.now()}`,
        pase_codigo: limpio,
        titulo: tituloLimpio,
        area: areaSello,
        creado_en: new Date().toISOString(),
      };
      const actualizada = [nuevoLocal, ...sellos];
      setSellos(actualizada);
      try {
        window.localStorage.setItem(
          `clubcatacaos_sellos_${limpio}`,
          JSON.stringify(actualizada)
        );
      } catch {}
      setTituloSello('');
      setAviso('Sello guardado en este dispositivo.');
    } catch {
      setError('Error de red al guardar el sello.');
    } finally {
      setGuardandoSello(false);
    }
  };

  const sellosFiltrados = useMemo(() => {
    if (areaActiva === 'todas') return sellos;
    return sellos.filter((s) => s.area === areaActiva);
  }, [sellos, areaActiva]);

  const areasCubiertas = useMemo(() => {
    return new Set(sellos.map((s) => s.area)).size;
  }, [sellos]);

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 pb-24 text-white">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center rounded-full border border-teal-400/40 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              Pasaporte de Experiencias · Club Catacaos
            </span>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
              Mis Sellos Digitales
            </h1>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Colecciona sellos por rutas, talleres, encuentros gastronómicos y visitas a Negocios Aliados.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href="/agenda"
              className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 font-semibold text-slate-200 hover:border-teal-400"
            >
              Agenda
            </Link>
            <Link
              href="/pasaporte"
              className="rounded-xl bg-teal-400 px-3 py-2 font-bold text-slate-950 hover:bg-teal-300"
            >
              Mi Carnet QR
            </Link>
          </div>
        </header>

        {/* Resumen y consulta por código */}
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              Sellos acumulados
            </p>
            <p className="mt-1 text-2xl font-extrabold text-teal-300">
              {sellos.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">
              Áreas exploradas
            </p>
            <p className="mt-1 text-2xl font-extrabold text-white">
              {areasCubiertas} / 6
            </p>
          </div>

          <form
            onSubmit={handleBuscar}
            className="flex items-center gap-2 rounded-2xl border border-slate-800 bg-[#111c23] p-3"
          >
            <input
              value={codigoPase}
              onChange={(e) => setCodigoPase(e.target.value.toUpperCase())}
              placeholder="Código CC-..."
              className="w-full rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs uppercase outline-none focus:border-teal-400"
            />
            <button
              type="submit"
              className="rounded-xl border border-teal-400/40 bg-teal-500/15 px-3 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/25"
            >
              Ver
            </button>
          </form>
        </section>

        {/* Filtro por las 6 áreas */}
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

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/70 px-4 py-3 text-xs text-rose-200"
          >
            {error}
          </div>
        )}

        {aviso && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/40 bg-emerald-950/70 px-4 py-3 text-xs text-emerald-200"
          >
            {aviso}
          </div>
        )}

        {/* Listado de sellos */}
        {cargando ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-400">
            Cargando sellos del pasaporte...
          </div>
        ) : sellosFiltrados.length === 0 ? (
          <section className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-300">
            <p className="font-bold text-white">
              Aún no hay sellos registrados con este filtro.
            </p>
            <p className="mt-1 text-slate-400">
              Participa en la agenda del club o registra tu primer sello abajo.
            </p>
          </section>
        ) : (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sellosFiltrados.map((sello) => (
              <article
                key={sello.id}
                className="flex flex-col justify-between space-y-3 rounded-2xl border border-teal-500/30 bg-[#111c23] p-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-2.5 py-0.5 font-semibold text-teal-200">
                      {AREA_LABELS[sello.area]}
                    </span>
                    <span className="font-mono text-slate-400">
                      {sello.pase_codigo}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-white">
                    {sello.titulo}
                  </h2>
                </div>

                <p className="border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
                  Sellado el{' '}
                  {new Date(sello.creado_en).toLocaleDateString('es-PE', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              </article>
            ))}
          </section>
        )}

        {/* Registro manual / validación de sello */}
        <form
          onSubmit={handleAgregarSello}
          className="space-y-3 rounded-2xl border border-slate-800 bg-[#111c23] p-5"
        >
          <h2 className="text-sm font-bold text-white">
            Registrar sello de experiencia
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              value={tituloSello}
              onChange={(e) => setTituloSello(e.target.value)}
              placeholder="Ej. Ruta alfarera de Simbilá"
              className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white outline-none focus:border-teal-400 sm:col-span-2"
            />
            <select
              value={areaSello}
              onChange={(e) => setAreaSello(e.target.value as AreaClub)}
              className="rounded-xl border border-slate-700 bg-[#0b1318] px-3 py-2 text-xs text-white outline-none focus:border-teal-400"
            >
              <option value="beneficios">Beneficios</option>
              <option value="social">Social</option>
              <option value="cultura">Cultura</option>
              <option value="deporte">Deporte y Bienestar</option>
              <option value="empresarial">Empresarial</option>
              <option value="turismo">Turismo y Experiencias</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={guardandoSello}
            className="rounded-xl bg-teal-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-teal-300 disabled:opacity-50"
          >
            {guardandoSello ? 'GUARDANDO SELLO...' : 'AÑADIR SELLO AL PASAPORTE'}
          </button>
        </form>
      </div>
    </main>
  );
}