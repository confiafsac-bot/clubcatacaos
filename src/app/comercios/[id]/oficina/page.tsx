import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { Suspense } from 'react';
import { OficinaComercioClient } from '@/components/OficinaComercioClient';

async function OficinaContenido({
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

  if (!url || !key) return notFound();

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: comercio, error } = await supabase
    .from('comercios')
    .select('id, nombre, estado_operativo, verificado')
    .eq('id', id)
    .maybeSingle();

  if (error || !comercio) return notFound();

  const inicioMes = new Date();
  inicioMes.setUTCDate(1);
  inicioMes.setUTCHours(0, 0, 0, 0);

  const { data: canjes } = await supabase
    .from('canjes')
    .select('descuento_aplicado')
    .eq('comercio_id', id)
    .gte('creado_en', inicioMes.toISOString());

  const { count: ofertasActivas } = await supabase
    .from('ofertas_comercio')
    .select('id', { count: 'exact', head: true })
    .eq('comercio_id', id)
    .eq('activa', true);

  const descuentoTotal = (canjes ?? []).reduce(
    (acc, row) => acc + (Number(row?.descuento_aplicado) || 0),
    0
  );

  const estadoOperativo =
    comercio.estado_operativo ||
    (comercio.verificado ? 'activo' : 'pendiente_conciliacion');

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center justify-between">
        <Link
          href={`/comercios/${encodeURIComponent(comercio.id)}`}
          className="text-xs font-semibold text-slate-300 hover:text-teal-300"
        >
          ← Volver a la ficha
        </Link>
      </div>

      <OficinaComercioClient
        comercioId={comercio.id}
        nombreComercio={comercio.nombre}
        estadoOperativo={estadoOperativo}
        metricasIniciales={{
          canjesMes: canjes?.length ?? 0,
          descuentoTotal,
          ofertasActivas: ofertasActivas ?? 0,
        }}
      />
    </div>
  );
}

export default function OficinaComercioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="min-h-screen bg-[#0b1318] px-4 py-8 text-white">
      <Suspense
        fallback={
          <div className="mx-auto max-w-4xl text-sm text-slate-400">
            Cargando oficina del comercio...
          </div>
        }
      >
        <OficinaContenido paramsPromise={params} />
      </Suspense>
    </main>
  );
}