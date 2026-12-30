'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  type AreaClub,
  type ComercioDirectorio,
  type NivelComercial,
  normalizarNivelComercial,
  ordenarComerciosDirectorio,
} from '@/lib/directorio-comercios';

const AREAS: { id: 'todas' | AreaClub; label: string }[] = [
  { id: 'todas', label: 'Todas las áreas' },
  { id: 'beneficios', label: 'Beneficios' },
  { id: 'social', label: 'Social' },
  { id: 'cultura', label: 'Cultura' },
  { id: 'deporte', label: 'Deporte y Bienestar' },
  { id: 'empresarial', label: 'Empresarial' },
  { id: 'turismo', label: 'Turismo y Experiencias' },
];

const NIVELES: { id: 'todas' | NivelComercial; label: string }[] = [
  { id: 'todas', label: 'Todos los planes' },
  { id: 'patrocinador', label: 'Patrocinadores' },
  { id: 'destacado', label: 'Destacados' },
  { id: 'basico', label: 'Básicos' },
];

function badgeNivel(nivel: NivelComercial): { texto: string; clases: string } {
  if (nivel === 'patrocinador') {
    return {
      texto: 'Patrocinador',
      clases: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
    };
  }
  if (nivel === 'destacado') {
    return {
      texto: 'Destacado',
      clases: 'border-teal-400/50 bg-teal-500/15 text-teal-200',
    };
  }
  return {
    texto: 'Aliado Básico',
    clases: 'border-slate-700 bg-slate-800/70 text-slate-300',
  };
}

export function DirectorioClub({
  comercios,
}: {
  comercios: ComercioDirectorio[];
}) {
  const [busqueda, setBusqueda] = useState('');
  const [areaActiva, setAreaActiva] = useState<'todas' | AreaClub>('todas');
  const [nivelActivo, setNivelActivo] = useState<'todas' | NivelComercial>(
    'todas'
  );

  const ordenados = useMemo(
    () => ordenarComerciosDirectorio(comercios),
    [comercios]
  );

  const destacadosTop = useMemo(
    () =>
      ordenados
        .filter((c) => normalizarNivelComercial(c) !== 'basico')
        .slice(0, 6),
    [ordenados]
  );

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return ordenados.filter((c) => {
      const nivel = normalizarNivelComercial(c);
      if (nivelActivo !== 'todas' && nivel !== nivelActivo) return false;

      const area = String(c.area_principal ?? 'beneficios').toLowerCase();
      if (areaActiva !== 'todas' && area !== areaActiva) return false;

      if (!q) return true;
      const texto = [c.nombre, c.rubro, c.direccion, area]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return texto.includes(q);
    });
  }, [ordenados, busqueda, areaActiva, nivelActivo]);

  return (
    <div className="space-y-8">
      {/* Franja superior: Patrocinadores y Destacados */}
      {destacadosTop.length > 0 && (
        <section className="space-y-3 rounded-3xl border border-teal-500/35 bg-[#111c23] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-300">
                Vitrina preferencial
              </span>
              <h2 className="text-lg font-bold text-white">
                Negocios Patrocinadores y Destacados
              </h2>
            </div>
            <Link
              href="/validar"
              className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
            >
              Destacar mi negocio
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {destacadosTop.map((com) => {
              const nivel = normalizarNivelComercial(com);
              const badge = badgeNivel(nivel);
              const esPatro = nivel === 'patrocinador';

              return (
                <Link
                  key={com.id}
                  href={`/comercios/${encodeURIComponent(com.id)}`}
                  className={`group rounded-2xl border p-4 transition ${
                    esPatro
                      ? 'border-amber-400/45 bg-amber-950/15 hover:border-amber-300'
                      : 'border-teal-400/35 bg-[#0b1318] hover:border-teal-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${badge.clases}`}
                    >
                      {badge.texto}
                    </span>
                    {typeof com.descuento_pct === 'number' &&
                      com.descuento_pct > 0 && (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          {com.descuento_pct}% dto.
                        </span>
                      )}
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-white group-hover:text-teal-200">
                    {com.nombre}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {com.rubro || 'Comercio aliado'} ·{' '}
                    {com.direccion || 'Catacaos, Piura'}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Filtros combinables: texto, nivel y 6 áreas */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar picantería, artesanía, hospedaje o rubro..."
            className="w-full rounded-xl border border-slate-700 bg-[#111c23] px-4 py-2.5 text-sm text-white outline-none focus:border-teal-400 sm:max-w-md"
          />

          <div className="flex flex-wrap gap-1.5">
            {NIVELES.map((nv) => (
              <button
                key={nv.id}
                type="button"
                onClick={() => setNivelActivo(nv.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  nivelActivo === nv.id
                    ? 'border-teal-400 bg-teal-400 text-slate-950'
                    : 'border-slate-700 bg-[#111c23] text-slate-300 hover:border-teal-400/50'
                }`}
              >
                {nv.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {AREAS.map((area) => (
            <button
              key={area.id}
              type="button"
              onClick={() => setAreaActiva(area.id)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                areaActiva === area.id
                  ? 'border-teal-400/70 bg-teal-500/20 text-teal-200'
                  : 'border-slate-800 bg-[#0b1318] text-slate-400 hover:border-slate-600 hover:text-slate-200'
              }`}
            >
              {area.label}
            </button>
          ))}
        </div>
      </section>

      {/* Directorio completo */}
      <section className="space-y-3">
        <p className="text-xs text-slate-400">
          Mostrando <strong className="text-white">{filtrados.length}</strong>{' '}
          negocio(s) en el directorio
        </p>

        {filtrados.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-[#111c23] p-6 text-xs text-slate-400">
            No hay negocios que coincidan con los filtros seleccionados.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtrados.map((com) => {
              const nivel = normalizarNivelComercial(com);
              const badge = badgeNivel(nivel);
              const portada = com.banner_url || com.logo_url || null;

              return (
                <Link
                  key={com.id}
                  href={`/comercios/${encodeURIComponent(com.id)}`}
                  className="group overflow-hidden rounded-2xl border border-slate-800 bg-[#111c23] transition hover:border-teal-400/60"
                >
                  <div className="h-36 w-full bg-[#070c12]">
                    {portada ? (
                      <img
                        src={portada}
                        alt={com.nombre}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-slate-500">
                        Club Catacaos
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badge.clases}`}
                      >
                        {badge.texto}
                      </span>
                      {com.verificado && (
                        <span className="text-[10px] font-semibold text-emerald-300">
                          Verificado
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-white group-hover:text-teal-200">
                      {com.nombre}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {com.rubro || 'otro'} ·{' '}
                      {com.direccion || 'Catacaos, Piura'}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}