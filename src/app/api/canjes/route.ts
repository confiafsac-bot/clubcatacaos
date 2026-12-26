import { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type CanjeRequestBody = {
  codigo_pasaporte?: string;
  dni?: string;
  comercio_id?: string;
  detalle?: string;
  validado_por?: string;
};

function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function buscarPase(supabase: SupabaseClient, consulta: string) {
  const limpio = consulta.trim();
  const esDni = /^\d{8}$/.test(limpio);

  const query = supabase
    .from('pases_qr')
    .select('id, codigo, dni, tipo_pase, activo, creado_en');

  const { data, error } = esDni
    ? await query.eq('dni', limpio).maybeSingle()
    : await query.eq('codigo', limpio.toUpperCase()).maybeSingle();

  return { data, error };
}

export async function GET(req: NextRequest) {
  const consulta = (
    req.nextUrl.searchParams.get('q') ||
    req.nextUrl.searchParams.get('codigo') ||
    ''
  ).trim();

  if (!consulta) {
    return NextResponse.json({ error: 'Falta q o codigo.' }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor.' },
      { status: 500 }
    );
  }

  const { data: pase, error: paseError } = await buscarPase(supabase, consulta);
  if (paseError) {
    return NextResponse.json({ error: paseError.message }, { status: 500 });
  }

  if (!pase) {
    return NextResponse.json(
      { encontrado: false, consulta, canjes: [] },
      { status: 404 }
    );
  }

  const { data: canjes, error: canjesError } = await supabase
    .from('canjes')
    .select('id, detalle, validado_por, creado_en')
    .eq('codigo_pasaporte', pase.codigo)
    .order('creado_en', { ascending: false })
    .limit(5);

  if (canjesError) {
    return NextResponse.json({ error: canjesError.message }, { status: 500 });
  }

  return NextResponse.json({
    encontrado: true,
    pase: {
      id: pase.id,
      codigo: pase.codigo,
      dni: pase.dni ?? null,
      tipo_pase: pase.tipo_pase,
      activo: Boolean(pase.activo),
      creado_en: pase.creado_en,
    },
    canjes: canjes ?? [],
  });
}

export async function POST(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: 'Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor.' },
      { status: 500 }
    );
  }

  let body: CanjeRequestBody;
  try {
    body = (await req.json()) as CanjeRequestBody;
  } catch {
    return NextResponse.json({ error: 'JSON inválido.' }, { status: 400 });
  }

  const referencia = (body.codigo_pasaporte || body.dni || '').trim();
  const comercioId = (body.comercio_id || '').trim();
  const detalle = (body.detalle || 'Redención en caja').trim();
  const validadoPor = (body.validado_por || 'caja_comercio').trim();

  if (!referencia || !comercioId) {
    return NextResponse.json(
      { error: 'DNI o código de pasaporte y comercio_id son obligatorios.' },
      { status: 400 }
    );
  }

  const { data: pase, error: paseError } = await buscarPase(supabase, referencia);
  if (paseError) {
    return NextResponse.json({ error: paseError.message }, { status: 500 });
  }

  if (!pase) {
    return NextResponse.json(
      { error: `No existe pasaporte asociado a "${referencia}".` },
      { status: 404 }
    );
  }

  if (!pase.activo) {
    return NextResponse.json(
      { error: `El pasaporte ${pase.codigo} está inactivo.` },
      { status: 409 }
    );
  }

  const { data: canje, error: insertError } = await supabase
    .from('canjes')
    .insert({
      codigo_pasaporte: pase.codigo,
      comercio_id: comercioId,
      detalle,
      validado_por: validadoPor,
    })
    .select('id, detalle, creado_en')
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    mensaje: `Redención registrada (${pase.codigo}).`,
    canje,
  });
}