'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';

export type ComercioItem = {
  id: string;
  nombre: string;
  rubro: string;
  precio_ref: string;
  verificado: boolean;
  estado_pago?: string | null;
  whatsapp?: string | null;
  imagen_url?: string | null;
  descripcion?: string | null;
};

const RUBROS = [
  'Todos',
  'Picanterías',
  'Artesanía',
  'Hospedaje',
  'Rutas y tours',
] as const;

const FALLBACK_IMAGES: Record<string, string> = {
  picanteria:
    'https://images.unsplash.com/photo-1535400255456-98424144ea10?auto=format&fit=crop&w=900&q=80',
  artesania:
    'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=900&q=80',
  hospedaje:
    'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
  default:
    'https://images.unsplash.com/photo-1526392060635-9d6019884377?auto=format&fit=crop&w=900&q=80',
};

const RUTAS_RECOMENDADAS = [
  {
    titulo: 'Ruta del Ceviche & Chicha',
    meta: '6 locales verificados · Beneficios con QR',
    href: '/?rubro=Picanter%C3%ADas',
  },
  {
    titulo: 'Ruta de la Plata y Sombrero',
    meta: '5 talleres certificados · Directo de artesano',
    href: '/?rubro=Artesan%C3%ADa',
  },
];

function getImagenComercio(item: ComercioItem): string {
  if (item.imagen_url && item.imagen_url.startsWith('http')) {
    return item.imagen_url;
  }
  const key = item.rubro.toLowerCase();
  if (key.includes('pican') || key.includes('gastro')) return FALLBACK_IMAGES.picanteria;
  if (key.includes('arte') || key.includes('filig')) return FALLBACK_IMAGES.artesania;
  if (key.includes('hosp') || key.includes('hotel')) return FALLBACK_IMAGES.hospedaje;
  return FALLBACK_IMAGES.default;
}

export function DirectorioClient({ comercios }: { comercios: ComercioItem[] }) {
  const [busqueda, setBusqueda] = useState('');
  const [rubroActivo, setRubroActivo] = useState<string>('Todos');

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return comercios.filter((c) => {
      const matchRubro =
        rubroActivo === 'Todos' ||
        c.rubro.toLowerCase().includes(rubroActivo.toLowerCase().slice(0, 6));
      const matchTexto =
        !q ||
        c.nombre.toLowerCase().includes(q) ||
        c.rubro.toLowerCase().includes(q) ||
        (c.descripcion ?? '').toLowerCase().includes(q);
      return matchRubro && matchTexto;
    });
  }, [comercios, busqueda, rubroActivo]);

  return (
    <main className="mx-auto max-w-xl px-4 pt-5 space-y-5">
      {/* Header */}
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-400/40 text-amber-300 font-black text-lg">
            CC
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">
              Club Catacaos
            </h1>
            <p className="text-xs text-slate-400">ClubCatacaos.com · Catacaos, Piura</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Verificado
        </span>
      </header>

      {/* Buscador */}
      <div>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar picanterías, talleres, artesanías..."
          className="w-full rounded-2xl border border-slate-800 bg-[#101926] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
        />
      </div>

      {/* Chips de rubro */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {RUBROS.map((rubro) => {
          const active = rubroActivo === rubro;
          return (
            <button
              key={rubro}
              type="button"
              onClick={() => setRubroActivo(rubro)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-slate-100 text-slate-950'
                  : 'border border-slate-800 bg-[#101926] text-slate-300 hover:border-amber-400/50'
              }`}
            >
              {rubro}
            </button>
          );
        })}
      </div>

      {/* Hero Pasaporte Digital Identicard */}
      <section className="rounded-3xl border border-amber-500/40 bg-gradient-to-br from-[#2d1a0d] via-[#1b1411] to-[#101926] p-5 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
              Pasaporte Digital Identicard
            </p>
            <h2 className="text-xl font-extrabold text-white leading-snug">
              Tu acceso verificado a Catacaos sin intermediarios
            </h2>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href="/pasaporte?codigo=CC-2026-8841"
                className="inline-flex items-center rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition"
              >
                Mi Pasaporte QR · Activo
              </Link>
              <Link
                href="/validar"
                className="inline-flex items-center rounded-xl border border-amber-400/40 bg-slate-950/60 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-slate-900 transition"
              >
                Caja / Validar
              </Link>
            </div>
          </div>

          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-amber-400/50 bg-slate-950/80 text-center text-[10px] font-mono text-amber-300">
            QR
            <br />
            IDENTICARD
          </div>
        </div>
      </section>

      {/* Aviso al visitante */}
      <div className="rounded-2xl border border-amber-500/30 bg-amber-950/35 px-4 py-3 text-xs text-amber-100">
        <strong className="text-amber-300">Aviso al visitante:</strong> Si alguien en la calle te
        dice que un local cerró o cambió de dueño, confirma su estado aquí antes de desviar tu ruta.
      </div>

      {/* Recomendados & Verificados */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="text-base font-bold text-white">Recomendados &amp; Verificados</h2>
            <p className="text-xs text-slate-400">
              Locales con precios reales y estado verificado hoy
            </p>
          </div>
          <span className="text-xs text-slate-400">{filtrados.length} locales</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {filtrados.map((comercio) => {
            const waDigits = (comercio.whatsapp ?? '').replace(/\D/g, '');
            const waHref = waDigits
              ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
                  `Hola ${comercio.nombre}, vi su ficha verificada en ClubCatacaos.com.`
                )}`
              : null;

            return (
              <article
                key={comercio.id}
                className="overflow-hidden rounded-2xl border border-slate-800 bg-[#101926] flex flex-col"
              >
                <div className="relative h-36 w-full bg-slate-900">
                  <img
                    src={getImagenComercio(comercio)}
                    alt={comercio.nombre}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 rounded-full bg-emerald-950/90 border border-emerald-400/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                    {comercio.verificado ? 'Abierto · Verificado' : 'Pendiente'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 space-y-3">
                  <div className="space-y-1">
                    <h3 className="font-bold text-white text-sm">{comercio.nombre}</h3>
                    <p className="text-xs text-amber-300/90 uppercase tracking-wide">
                      {comercio.rubro}
                    </p>
                    <p className="text-xs text-slate-300">
                      Referencia: <strong className="text-white">{comercio.precio_ref}</strong>
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                    <Link
                      href={`/validar?comercio=${encodeURIComponent(comercio.id)}`}
                      className="text-xs font-semibold text-emerald-400 hover:underline"
                    >
                      Usar beneficio QR
                    </Link>

                    {waHref ? (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1 text-xs text-slate-200 hover:border-slate-500"
                      >
                        WhatsApp
                      </a>
                    ) : (
                      <span className="rounded-lg border border-slate-800 px-2.5 py-1 text-xs text-slate-500">
                        Sin WhatsApp
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Rutas recomendadas */}
      <section id="rutas" className="space-y-2.5 pt-1">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-300">
          Rutas recomendadas
        </h2>
        <div className="space-y-2.5">
          {RUTAS_RECOMENDADAS.map((ruta) => (
            <Link
              key={ruta.titulo}
              href={ruta.href}
              className="flex items-center justify-between rounded-2xl border border-slate-800 bg-[#101926] px-4 py-3.5 hover:border-amber-400/50 transition"
            >
              <div>
                <p className="text-sm font-semibold text-white">{ruta.titulo}</p>
                <p className="text-xs text-slate-400">{ruta.meta}</p>
              </div>
              <span className="text-slate-400 text-lg">›</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}