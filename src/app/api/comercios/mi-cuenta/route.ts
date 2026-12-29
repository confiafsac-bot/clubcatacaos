import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const ALLOWED_FIELDS = [
  'nombre',
  'rubro',
  'descripcion',
  'telefono',
  'whatsapp',
  'direccion',
  'horarios',
  'instagram',
  'facebook',
  'tiktok',
  'logo_url',
  'banner_url',
  'delivery',
  'estacionamiento',
  'acepta_yape',
  'acepta_plin',
  'acepta_tarjeta',
  'acepta_efectivo',
] as const;

const BOOLEAN_FIELDS = new Set([
  'delivery',
  'estacionamiento',
  'acepta_yape',
  'acepta_plin',
  'acepta_tarjeta',
  'acepta_efectivo',
]);

function getSupabaseAdmin() {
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

function sanitizarPayload(raw: Record<string, unknown>) {
  const payload: Record<string, unknown> = {};

  for (const field of ALLOWED_FIELDS) {
    if (!(field in raw)) continue;
    const value = raw[field];

    if (BOOLEAN_FIELDS.has(field)) {
      payload[field] = Boolean(value);
      continue;
    }

    if (value === null || value === undefined) {
      payload[field] = null;
      continue;
    }

    const limpio = String(value).trim();
    if (field === 'nombre') {
      if (limpio) payload[field] = limpio;
    } else {
      payload[field] = limpio || null;
    }
  }

  return payload;
}

function extraerColumnaFaltante(message: string): string | null {
  const match =
    message.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+of\s+relation/i) ||
    message.match(/Could not find the ['"]?([a-zA-Z0-9_]+)['"]?\s+column/i);
  return match?.[1] ?? null;
}

export async function GET(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const id = new URL(req.url).searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json(
      { ok: false, error: 'Falta el parámetro id del comercio.' },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from('comercios')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { ok: false, error: 'Comercio no encontrado.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, comercio: data });
}

export async function PATCH(req: NextRequest) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: 'Supabase no configurado.' },
      { status: 500 }
    );
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object') {
    return NextResponse.json(
      { ok: false, error: 'JSON inválido en la petición.' },
      { status: 400 }
    );
  }

  const id = String(body.id ?? body.comercio_id ?? '').trim();
  if (!id) {
    return NextResponse.json(
      { ok: false, error: 'Falta el id del comercio para actualizar.' },
      { status: 400 }
    );
  }

  const payload = sanitizarPayload(body);
  if (Object.keys(payload).length === 0) {
    return NextResponse.json(
      { ok: false, error: 'No hay campos válidos para actualizar.' },
      { status: 400 }
    );
  }

  let currentPayload = { ...payload };
  let updated: Record<string, unknown> | null = null;
  let lastError: { message: string } | null = null;

  for (let intento = 0; intento < ALLOWED_FIELDS.length; intento++) {
    const { data, error } = await supabase
      .from('comercios')
      .update(currentPayload)
      .eq('id', id)
      .select('*')
      .maybeSingle();

    if (!error) {
      updated = (data as Record<string, unknown> | null) ?? null;
      lastError = null;
      break;
    }

    lastError = error;
    const faltante = extraerColumnaFaltante(error.message);
    if (faltante && faltante in currentPayload) {
      const nextPayload = { ...currentPayload };
      delete nextPayload[faltante];
      currentPayload = nextPayload;
      continue;
    }
    break;
  }

  if (lastError) {
    return NextResponse.json(
      { ok: false, error: lastError.message },
      { status: 500 }
    );
  }

  if (!updated) {
    return NextResponse.json(
      { ok: false, error: 'Comercio no encontrado.' },
      { status: 404 }
    );
  }

  return NextResponse.json({
    ok: true,
    comercio: updated,
    campos_guardados: Object.keys(currentPayload),
  });
}