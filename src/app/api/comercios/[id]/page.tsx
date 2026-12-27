import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

export default async function ComercioDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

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

  const { data: comercio, error } = await supabase
    .from('comercios')
    .select(
      'id, nombre, rubro, whatsapp, precio_referencia, direccion, descripcion, logo_url, fotos_urls, verificado, estado_pago'
    )
    .eq('id', id)
    .maybeSingle();

  if (error || !comercio) {
    return notFound();
  }

  const fotos: string[] = Array.isArray(comercio.fotos_urls)
    ? comercio.fotos_urls.filter(
        (u: unknown): u is string => typeof u === 'string' && u.trim().length > 0
      )
    : [];
  const portada = fotos[0] || comercio.logo_url || null;
  const whatsappLimpio = (comercio.whatsapp || '').replace(/\D/g, '');

  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 text-white">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="rounded-xl border border-slate-700 bg-[#111c23] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-400"
          >
            ← Volver al directorio
          </Link>

          <Link
            href={`/validar?comercio_id=${encodeURIComponent(comercio.id)}`}
            className="rounded-xl border border-teal-400/50 bg-teal-500/15 px-3 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/25"
          >
            Intranet / Validar QR
          </Link>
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
                Sin foto de portada
              </div>
            )}
          </div>

          <div className="space-y-4 p-6">
            <div className="flex flex-wrap items-center gap-4">
              {comercio.logo_url && (
                <img
                  src={comercio.logo_url}
                  alt={`Logo ${comercio.nombre}`}
                  className="h-20 w-20 rounded-2xl border border-slate-700 bg-slate-950 object-cover"
                />
              )}

              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                    {comercio.rubro || 'otro'}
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
                <p className="text-sm text-slate-400">
                  {comercio.direccion || 'Catacaos, Piura'}
                </p>
              </div>
            </div>

            {comercio.descripcion && (
              <p className="rounded-2xl border border-slate-800 bg-[#0b1318] p-4 text-sm leading-relaxed text-slate-200">
                {comercio.descripcion}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              {comercio.precio_referencia && (
                <span className="rounded-xl border border-slate-700 bg-[#0b1318] px-3.5 py-2 text-sm text-slate-200">
                  Referencia: <strong>{comercio.precio_referencia}</strong>
                </span>
              )}

              {whatsappLimpio && (
                <a
                  href={`https://wa.me/${whatsappLimpio}`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-teal-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-teal-300"
                >
                  Contactar por WhatsApp
                </a>
              )}
            </div>
          </div>
        </section>

        {fotos.length > 1 && (
          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Galería del local
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {fotos.map((urlFoto, idx) => (
                <img
                  key={`${urlFoto}-${idx}`}
                  src={urlFoto}
                  alt={`${comercio.nombre} foto ${idx + 1}`}
                  className="h-48 w-full rounded-2xl border border-slate-800 object-cover"
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}