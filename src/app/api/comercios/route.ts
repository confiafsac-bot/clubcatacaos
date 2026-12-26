import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const RUBROS_PERMITIDOS = new Set([
  'picanteria',
  'artesania',
  'hospedaje',
  'tour',
  'otro',
]);

type ComercioBody = {
  nombre?: string;
  rubro?: string;
  whatsapp?: string;
  precio_referencia?: string;
  referido_por?: string | null;
};

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function GET() {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ comercios: [] });
  }

  const { data, error } = await supabase
    .from('comercios')
    .select('id, nombre, rubro, whatsapp, precio_referencia, verificado, estado_pago')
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
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url || !serviceKey) {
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
  const rubro = (body.rubro || 'otro').trim().toLowerCase();
  const whatsapp = (body.whatsapp || '').trim() || null;
  const precioReferencia = (body.precio_referencia || '').trim() || null;
  const referidoPor = body.referido_por?.trim() || null;

  if (!nombre) {
    return NextResponse.json(
      { error: 'El nombre del comercio es obligatorio.' },
      { status: 400 }
    );
  }

  if (!RUBROS_PERMITIDOS.has(rubro)) {
    return NextResponse.json(
      { error: 'Rubro no válido. Usa: picanteria, artesania, hospedaje, tour u otro.' },
      { status: 400 }
    );
  }

  const supabaseAdmin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabaseAdmin
    .from('comercios')
    .insert({
      nombre,
      rubro,
      whatsapp,
      precio_referencia: precioReferencia,
      referido_por: referidoPor,
      verificado: false,
      estado_pago: 'pendiente_conciliacion',
    })
    .select('id, nombre, rubro, verificado, estado_pago, creado_en')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, comercio: data }, { status: 201 });
}