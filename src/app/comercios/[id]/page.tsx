import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Suspense } from 'react';

type ComercioRecord = Record<string, unknown> & {
  id: string;
  nombre: string;
  rubro?: string | null;
  area_principal?: string | null;
  nivel_comercial?: string | null;
  descuento_pct?: number | null;
  descripcion?: string | null;
  telefono?: string | null;
  whatsapp?: string | null;
  direccion?: string | null;
  horarios?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
  logo_url?: string | null;
  banner_url?: string | null;
  fotos_urls?: unknown;
  precio_referencia?: string | null;
  delivery?: boolean | null;
  estacionamiento?: boolean | null;
  acepta_yape?: boolean | null;
  acepta_plin?: boolean | null;
  acepta_tarjeta?: boolean | null;
  acepta_efectivo?: boolean | null;
  verificado?: boolean | null;
  estado_pago?: string | null;
};

type BeneficioActivo = {
  id: string;
  comercio_id: string;
  titulo: string;
  descripcion?: string | null;
  descuento_pct: number;
  activo: boolean;
  creado_en?: string;
};

function textoLimpio(val: unknown): string | null {
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
}

function extraerFotos(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter(Boolean);
}

function resolverRedUrl(
  raw: string | null,
  base: 'instagram' | 'facebook' | 'tiktok'
): { href: string; label: string } | null {
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) {
    return { href: raw, label: raw };
  }
  const handle = raw.replace(/^@+/, '').trim();
  if (!handle) return null;
  if (base === 'instagram') return { href: `https://instagram.com/${handle}`, label: `@${handle}` };
  if (base === 'tiktok') return { href: `https://www.tiktok.com/@${handle}`, label: `@${handle}` };
  return { href: `https://facebook.com/${handle}`, label: raw };
}

function etiquetaNivel(nivel: string | null): string {
  const val = (nivel || 'basico').toLowerCase();
  if (val === 'patrocinador') return 'Negocio Patrocinador';
  if (val === 'destacado') return 'Negocio Destacado';
  return 'Negocio Aliado Básico';
}

async function ComercioDetalleContenido({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await paramsPromise;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();

  if (!url || !key) {
    return notFound();
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [{ data, error }, { data: beneficiosData }] = await Promise.all([
    supabase.from('comercios').select('*').eq('id', id).maybeSingle(),
    supabase
      .from('comercios_beneficios')
      .select('id, comercio_id, titulo, descripcion, descuento_pct, activo, creado_en')
      .eq('comercio_id', id)
      .eq('activo', true)
      .order('creado_en', { ascending: false }),
  ]);

  if (error || !data) {
    return notFound();
  }

  const comercio = data as ComercioRecord;
  const beneficios = Array.isArray(beneficiosData)
    ? (beneficiosData as BeneficioActivo[])
    : [];

  const fotos = extraerFotos(comercio.fotos_urls);
  const logoUrl = textoLimpio(comercio.logo_url);
  const bannerUrl = textoLimpio(comercio.banner_url);
  const portada = bannerUrl || fotos[0] || logoUrl || null;

  const telefono = textoLimpio(comercio.telefono);
  const whatsappRaw = textoLimpio(comercio.whatsapp) || '';
  const whatsappLimpio = whatsappRaw.replace(/\D/g, '');
  const horarios = textoLimpio(comercio.horarios);
  const descripcion = textoLimpio(comercio.descripcion);
  const direccion = textoLimpio(comercio.direccion) || 'Catacaos, Piura';
  const precioReferencia = textoLimpio(comercio.precio_referencia);
  const areaPrincipal = textoLimpio(comercio.area_principal);
  const nivelLabel = etiquetaNivel(textoLimpio(comercio.nivel_comercial));

  const pagosAceptados: string[] = [
    comercio.acepta_yape ? 'Yape' : '',
    comercio.acepta_plin ? 'Plin' : '',
    comercio.acepta_tarjeta ? 'Tarjeta (POS / Visa / Mastercard)' : '',
    comercio.acepta_efectivo ? 'Efectivo' : '',
  ].filter(Boolean);

  const servicios: string[] = [
    comercio.delivery ? 'Delivery disponible' : '',
    comercio.estacionamiento ? 'Estacionamiento / cochera' : '',
  ].filter(Boolean);

  const ig = resolverRedUrl(textoLimpio(comercio.instagram), 'instagram');
  const fb = resolverRedUrl(textoLimpio(comercio.facebook), 'facebook');
  const tt = resolverRedUrl(textoLimpio(comercio.tiktok), 'tiktok');

  const mensajeWa = encodeURIComponent(
    `Hola ${comercio.nombre}, los vi en Club Catacaos. ¿Me brindan información?`
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400"
        >
          ← Volver al directorio
        </Link>

        <div className="flex gap-2">
          <Link
            href="/pasaporte"
            className="rounded-xl border border-teal-400/40 bg-teal-500/10 px-3.5 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
          >
            Mi Carnet QR
          </Link>
          <Link
            href={`/comercios/${encodeURIComponent(comercio.id)}/oficina`}
            className="rounded-xl bg-teal-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-teal-300"
          >
            Oficina / Validar QR
          </Link>
        </div>
      </div>

      <section className="overflow-hidden rounded-3xl border border-slate-800 bg-[#111c23]">
        <div className="relative h-60 w-full bg-[#070c12]">
          {portada ? (
            <img
              src={portada}
              alt={comercio.nombre}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
              Sin banner de portada
            </div>
          )}
        </div>

        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-center gap-4">
            {logoUrl && (
              <img
                src={logoUrl}
                alt={`Logo ${comercio.nombre}`}
                className="h-20 w-20 rounded-2xl border-2 border-teal-400/70 bg-slate-950 object-cover"
              />
            )}

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                  {comercio.rubro || 'otro'}
                </span>
                {areaPrincipal && (
                  <span className="rounded-full border border-slate-700 bg-[#0b1318] px-2.5 py-0.5 text-[11px] text-slate-300">
                    Área: {areaPrincipal}
                  </span>
                )}
                <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-teal-200">
                  {nivelLabel}
                </span>
                {comercio.verificado && (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                    Verificado
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold text-white">
                {comercio.nombre}
              </h1>
              <p className="text-sm text-slate-400">{direccion}</p>
            </div>
          </div>

          {descripcion && (
            <p className="rounded-2xl border border-slate-800 bg-[#0b1318] p-4 text-sm leading-relaxed text-slate-200">
              {descripcion}
            </p>
          )}

          {/* Beneficios activos para Miembros */}
          <section className="space-y-3 rounded-2xl border border-teal-500/35 bg-[#0b1318] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
                  Beneficios activos para Miembros
                </h2>
                <p className="text-xs text-slate-400">
                  Presenta tu Carnet QR vigente al solicitar el canje en el local.
                </p>
              </div>
              <span className="rounded-full border border-teal-400/35 bg-teal-500/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
                {beneficios.length > 0
                  ? `${beneficios.length} beneficio(s)`
                  : 'Beneficio base'}
              </span>
            </div>

            {beneficios.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {beneficios.map((ben) => (
                  <article
                    key={ben.id}
                    className="flex flex-col justify-between space-y-2 rounded-xl border border-slate-800 bg-[#111c23] p-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-white">
                          {ben.titulo}
                        </h3>
                        <span className="shrink-0 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                          {ben.descuento_pct}% dto.
                        </span>
                      </div>
                      {ben.descripcion && (
                        <p className="leading-relaxed text-slate-300">
                          {ben.descripcion}
                        </p>
                      )}
                    </div>
                    <p className="text-[11px] text-teal-300">
                      Válido con Carnet QR activo
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-slate-800 bg-[#111c23] p-3.5 text-xs text-slate-300">
                Descuento base del comercio:{' '}
                <strong className="text-teal-300">
                  {typeof comercio.descuento_pct === 'number'
                    ? comercio.descuento_pct
                    : 10}
                  % de descuento
                </strong>{' '}
                para socios con pase vigente.
              </p>
            )}
          </section>

          <div className="grid gap-3 sm:grid-cols-2">
            {horarios && (
              <div className="rounded-2xl border border-slate-800 bg-[#0b1318] p-3.5 text-sm">
                <p className="text-xs text-slate-400">Horarios de atención</p>
                <p className="mt-0.5 font-semibold text-white">{horarios}</p>
              </div>
            )}

            {precioReferencia && (
              <div className="rounded-2xl border border-slate-800 bg-[#0b1318] p-3.5 text-sm">
                <p className="text-xs text-slate-400">Precio de referencia</p>
                <p className="mt-0.5 font-semibold text-white">{precioReferencia}</p>
              </div>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#0b1318] p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
                Métodos de pago
              </h2>
              {pagosAceptados.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {pagosAceptados.map((medio) => (
                    <span
                      key={medio}
                      className="rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-medium text-teal-200"
                    >
                      {medio}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Sin especificar</p>
              )}
            </div>

            <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-[#0b1318] p-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
                Servicios del local
              </h2>
              {servicios.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {servicios.map((srv) => (
                    <span
                      key={srv}
                      className="rounded-full border border-slate-700 bg-[#111c23] px-3 py-1 text-xs font-medium text-slate-200"
                    >
                      {srv}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Atención en local</p>
              )}
            </div>
          </div>

          {(telefono || whatsappLimpio || ig || fb || tt) && (
            <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0b1318] p-4 text-xs text-slate-300">
              <h2 className="font-bold uppercase tracking-wider text-teal-300">
                Contacto y redes sociales
              </h2>

              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {telefono && (
                  <span>
                    <strong className="text-white">Teléfono:</strong> {telefono}
                  </span>
                )}
                {whatsappRaw && (
                  <span>
                    <strong className="text-white">WhatsApp:</strong> {whatsappRaw}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {whatsappLimpio && (
                  <a
                    href={`https://wa.me/${whatsappLimpio}?text=${mensajeWa}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-teal-400/50 bg-teal-500/15 px-3.5 py-2 font-semibold text-teal-200 hover:bg-teal-500/25"
                  >
                    WhatsApp
                  </a>
                )}
                {ig && (
                  <a
                    href={ig.href}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-slate-700 bg-[#111c23] px-3.5 py-2 font-semibold text-slate-200 hover:border-teal-400"
                  >
                    Instagram ({ig.label})
                  </a>
                )}
                {fb && (
                  <a
                    href={fb.href}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-slate-700 bg-[#111c23] px-3.5 py-2 font-semibold text-slate-200 hover:border-teal-400"
                  >
                    Facebook
                  </a>
                )}
                {tt && (
                  <a
                    href={tt.href}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl border border-slate-700 bg-[#111c23] px-3.5 py-2 font-semibold text-slate-200 hover:border-teal-400"
                  >
                    TikTok ({tt.label})
                  </a>
                )}
              </div>
            </div>
          )}

          {fotos.length > 0 && (
            <div className="space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-teal-300">
                Galería
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {fotos.map((foto, idx) => (
                  <img
                    key={`${foto}-${idx}`}
                    src={foto}
                    alt={`${comercio.nombre} foto ${idx + 1}`}
                    className="h-32 w-full rounded-2xl border border-slate-800 bg-[#070c12] object-cover"
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function ComercioDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 text-white">
      <Suspense
        fallback={
          <div className="mx-auto max-w-3xl text-sm text-slate-400">
            Cargando ficha del comercio...
          </div>
        }
      >
        <ComercioDetalleContenido paramsPromise={params} />
      </Suspense>
    </main>
  );
}