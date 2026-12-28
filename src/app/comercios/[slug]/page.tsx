import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

type ComercioDetalle = {
  id: string;
  slug?: string | null;
  nombre: string;
  categoria?: string | null;
  descripcion?: string | null;
  direccion?: string | null;
  telefono?: string | null;
  whatsapp?: string | null;
  imagen_url?: string | null;
  beneficio?: string | null;
};

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function obtenerComercio(slugOrId: string): Promise<ComercioDetalle | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;

  const limpio = decodeURIComponent(slugOrId).trim();

  const { data: porSlug } = await supabase
    .from('comercios')
    .select('*')
    .eq('slug', limpio)
    .maybeSingle();

  if (porSlug) return porSlug as ComercioDetalle;

  const { data: porId } = await supabase
    .from('comercios')
    .select('*')
    .eq('id', limpio)
    .maybeSingle();

  return (porId as ComercioDetalle | null) ?? null;
}

export default async function ComercioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const comercio = await obtenerComercio(slug);

  if (!comercio) {
    notFound();
  }

  const whatsappLimpio = (comercio.whatsapp || comercio.telefono || '').replace(
    /\D/g,
    ''
  );
  const waHref = whatsappLimpio
    ? `https://wa.me/${whatsappLimpio}?text=${encodeURIComponent(
        `Hola, vi ${comercio.nombre} en Club Catacaos.`
      )}`
    : null;

  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-24 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/"
          className="rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
        >
          ← Volver al directorio
        </Link>
        <Link
          href="/pasaporte"
          className="rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-300"
        >
          Ver mi Carnet QR
        </Link>
      </div>

      <article className="overflow-hidden rounded-3xl border border-slate-800 bg-[#0d1520] shadow-xl">
        {comercio.imagen_url && (
          <div className="aspect-[16/9] w-full overflow-hidden bg-slate-900">
            <img
              src={comercio.imagen_url}
              alt={comercio.nombre}
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="p-5 space-y-4">
          <div className="space-y-1">
            {comercio.categoria && (
              <span className="inline-block rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                {comercio.categoria}
              </span>
            )}
            <h1 className="text-2xl font-extrabold text-white">
              {comercio.nombre}
            </h1>
            {comercio.direccion && (
              <p className="text-xs text-slate-400">{comercio.direccion}</p>
            )}
          </div>

          {comercio.descripcion && (
            <p className="text-sm leading-relaxed text-slate-200">
              {comercio.descripcion}
            </p>
          )}

          {comercio.beneficio && (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 px-4 py-3 text-xs text-emerald-200">
              <strong className="font-bold">Atención con Carnet QR:</strong>{' '}
              {comercio.beneficio}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 pt-2">
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
              >
                Escribir por WhatsApp
              </a>
            )}
            <Link
              href="/validar"
              className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              Validación en caja
            </Link>
          </div>
        </div>
      </article>
    </main>
  );
}