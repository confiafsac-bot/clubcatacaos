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

type PublicacionComunidad = {
  id: string;
  comercio_id: string;
  comercio_nombre?: string;
  titulo: string;
  descripcion?: string | null;
  descuento_pct?: number;
  etiqueta_beneficio?: string | null;
  precio_normal?: number | null;
  precio_miembro?: number | null;
  imagen_url?: string | null;
  tipo?: string | null;
  areas?: string[] | null;
  en_agenda?: boolean | null;
  creado_en?: string | null;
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

function normalizarAreaMuro(raw: string): string {
  const v = raw.trim().toLowerCase();
  if (v === 'experiencias' || v === 'familia') return 'turismo';
  if (v === 'comunidad') return 'social';
  return v;
}

function etiquetaPublicacion(item: PublicacionComunidad): string {
  const texto = item.etiqueta_beneficio?.trim();
  if (texto) return texto;
  if (
    item.precio_normal != null &&
    item.precio_miembro != null &&
    Number(item.precio_normal) > 0
  ) {
    return `S/ ${Number(item.precio_normal).toFixed(2)} → S/ ${Number(item.precio_miembro).toFixed(2)}`;
  }
  if (Number(item.descuento_pct ?? 0) > 0) return `${item.descuento_pct}% dto.`;
  return item.tipo || 'Comunidad';
}

export default function ComunidadPage() {
  const [fundadores, setFundadores] = useState<Fundador[]>([]);
  const [publicaciones, setPublicaciones] = useState<PublicacionComunidad[]>([]);
  const [cupoMaximo, setCupoMaximo] = useState(100);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [areaActiva, setAreaActiva] = useState<(typeof AREAS)[number]>('todas');
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const cargarFundadores = fetch('/api/comunidad/fundadores?limit=100', {
      cache: 'no-store',
    }).then(async (res) => {
      const data = (await res.json().catch(() => null)) as RespuestaFundadores | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `Error HTTP ${res.status}`);
      }
      return data;
    });

    const cargarPublicaciones = fetch('/api/comercios/beneficios?activos=1', {
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) {
          return fetch('/api/beneficios?activos=1', { cache: 'no-store' });
        }
        return res;
      })
      .then(async (res) => {
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          beneficios?: PublicacionComunidad[];
        } | null;
        return data?.ok && Array.isArray(data.beneficios) ? data.beneficios : [];
      })
      .catch(() => [] as PublicacionComunidad[]);

    Promise.all([cargarFundadores, cargarPublicaciones])
      .then(([dataFundadores, listaPubs]) => {
        if (!active) return;
        setFundadores(
          Array.isArray(dataFundadores.fundadores) ? dataFundadores.fundadores : []
        );
        setCupoMaximo(Number(dataFundadores.cupo_maximo) || 100);
        setPublicaciones(listaPubs);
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

  const publicacionesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return publicaciones.filter((pub) => {
      const areasPub = Array.isArray(pub.areas)
        ? pub.areas.map((a) => normalizarAreaMuro(String(a)))
        : ['beneficios'];
      const coincideArea = areaActiva === 'todas' || areasPub.includes(areaActiva);
      if (!coincideArea) return false;
      if (!q) return true;
      return (
        pub.titulo.toLowerCase().includes(q) ||
        String(pub.descripcion ?? '').toLowerCase().includes(q) ||
        String(pub.comercio_nombre ?? '').toLowerCase().includes(q)
      );
    });
  }, [publicaciones, areaActiva, busqueda]);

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

        <section className="space-y-3 rounded-2xl border border-slate-800 bg-[#101926] p-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por código (CC-...), nombre, número o publicación..."
              className="min-w-[220px] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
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
            {filtrados.map((f) => {
              const estadoColor =
                f.estado === 'activo'
                  ? 'text-emerald-400'
                  : f.estado === 'vencido'
                    ? 'text-amber-300'
                    : 'text-slate-400';
              return (
                <article
                  key={`${f.codigo}-${f.numero_fundador}`}
                  className="flex flex-col justify-between gap-2 rounded-2xl border border-slate-800 bg-[#101926] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-xs font-extrabold text-amber-300">
                      Fundador #{f.numero_fundador}
                    </span>
                    <span className={`text-[11px] font-semibold uppercase ${estadoColor}`}>
                      {f.estado}
                    </span>
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">{f.titular}</h2>
                    <p className="font-mono text-xs text-slate-400">{f.codigo}</p>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        <section className="space-y-3 border-t border-slate-800 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white">
                Muro de publicaciones {areaActiva !== 'todas' ? `· ${areaActiva}` : ''}
              </h2>
              <p className="text-xs text-slate-400">
                Promociones, giras, talleres y convocatorias publicadas por negocios aliados.
              </p>
            </div>
            <Link
              href="/beneficios"
              className="text-xs font-semibold text-teal-300 hover:underline"
            >
              Ver todos los beneficios →
            </Link>
          </div>

          {publicacionesFiltradas.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#101926] p-5 text-xs text-slate-400">
              No hay publicaciones activas para este filtro todavía.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {publicacionesFiltradas.map((pub) => (
                <article
                  key={pub.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-800 bg-[#101926] p-4"
                >
                  <div className="space-y-2">
                    {pub.imagen_url && (
                      <img
                        src={pub.imagen_url}
                        alt={pub.titulo}
                        className="h-32 w-full rounded-xl border border-slate-800 object-cover"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-teal-300">
                        {pub.comercio_nombre || 'Negocio Aliado'}
                      </span>
                      <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-2 py-0.5 text-[10px] font-semibold text-teal-200">
                        {etiquetaPublicacion(pub)}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-white">{pub.titulo}</h3>
                    {pub.descripcion && (
                      <p className="text-xs text-slate-400">{pub.descripcion}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{pub.en_agenda ? 'En Agenda' : 'Publicación'}</span>
                    <Link
                      href={`/comercios/${encodeURIComponent(pub.comercio_id)}`}
                      className="font-semibold text-teal-300 hover:underline"
                    >
                      Ver comercio →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}