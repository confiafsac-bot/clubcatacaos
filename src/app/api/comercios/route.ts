import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { sendTelegramMessage } from '@/lib/telegram';

const RUBROS_PERMITIDOS = new Set([
  'picanteria',
  'artesania',
  'hospedaje',
  'tour',
  'otro',
]);

const ALIAS_RUBRO: Record<string, string> = {
  otros: 'otro',
  otro: 'otro',
  hoteles: 'hospedaje',
  hotel: 'hospedaje',
  hospedaje: 'hospedaje',
  picanterias: 'picanteria',
  picanteria: 'picanteria',
  artesanias: 'artesania',
  artesania: 'artesania',
  tours: 'tour',
  tour: 'tour',
};

type ComercioBody = {
  nombre?: string;
  rubro?: string;
  categoria?: string;
  whatsapp?: string;
  telefono?: string;
  precio_referencia?: string;
  rango_precios?: string;
  direccion?: string | null;
  descripcion?: string | null;
  logo_url?: string | null;
  portada_url?: string | null;
  fotos_urls?: string[] | null;
  referido_por?: string | null;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ comercios: [] });
  }

  const { data, error } = await supabase
    .from('comercios')
    .select(
      'id, nombre, rubro, whatsapp, precio_referencia, direccion, descripcion, logo_url, fotos_urls, verificado, estado_pago, creado_en'
    )
    .order('nombre', { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: error.message, comercios: [] },
      { status: 500 }
    );
  }

  return NextResponse.json({ comercios: data ?? [] });
}

export async function POST(req: NextRequest) {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    return NextResponse.json(
      { error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor.' },
      { status: 500 }
    );
  }

  let body: ComercioBody;
  try {
    body = (await req.json()) as ComercioBody;
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const nombre = (body.nombre || '').trim();
  const rubroRaw = (body.rubro || body.categoria || 'otro')
    .trim()
    .toLowerCase();
  const rubro = ALIAS_RUBRO[rubroRaw] ?? rubroRaw;
  const whatsapp = (body.whatsapp || body.telefono || '').trim() || null;
  const precioReferencia =
    (body.precio_referencia || body.rango_precios || '').trim() || null;
  const direccion = (body.direccion || '').trim() || null;
  const descripcion = (body.descripcion || '').trim() || null;
  const logoUrl = (body.logo_url || '').trim() || null;
  const portadaUrl = (body.portada_url || '').trim() || null;

  const fotosBase = Array.isArray(body.fotos_urls)
    ? body.fotos_urls
        .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        .map((u) => u.trim())
    : [];

  const fotosUrls =
    portadaUrl && !fotosBase.includes(portadaUrl)
      ? [portadaUrl, ...fotosBase]
      : fotosBase;

  const referidoPor = body.referido_por?.trim() || null;

  if (!nombre) {
    return NextResponse.json(
      { error: 'El nombre del comercio es obligatorio.' },
      { status: 400 }
    );
  }

  if (!RUBROS_PERMITIDOS.has(rubro)) {
    return NextResponse.json(
      {
        error:
          'Rubro no válido. Usa: picanteria, artesania, hospedaje, tour u otro.',
      },
      { status: 400 }
    );
  }

  const { data, error } = await supabaseAdmin
    .from('comercios')
    .insert({
      nombre,
      rubro,
      whatsapp,
      precio_referencia: precioReferencia,
      direccion,
      descripcion,
      logo_url: logoUrl,
      fotos_urls: fotosUrls,
      referido_por: referidoPor,
      verificado: false,
      estado_pago: 'pendiente_conciliacion',
    })
    .select(
      'id, nombre, rubro, whatsapp, precio_referencia, direccion, descripcion, logo_url, fotos_urls, verificado, estado_pago, creado_en'
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await sendTelegramMessage(
    `🏪 <b>Nuevo comercio pendiente</b>\n<b>Nombre:</b> ${escapeHtml(nombre)}\n<b>Rubro:</b> ${escapeHtml(rubro)}\n<b>Ref:</b> ${escapeHtml(precioReferencia || '-')}\n<b>ID:</b> <code>${data.id}</code>`,
    [
      [
        { text: '✅ Activar', callback_data: `com_ok:${data.id}` },
        { text: '🗑️ Eliminar', callback_data: `com_del:${data.id}` },
      ],
    ]
  ).catch(() => {});

  return NextResponse.json({ ok: true, comercio: data }, { status: 201 });
}